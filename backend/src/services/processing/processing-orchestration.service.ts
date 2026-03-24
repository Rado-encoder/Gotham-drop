import { env } from "../../config/env";
import { ExtractionResultModel, ProcessingRunModel, type User } from "../../models";
import { generateExtractionWithOllama } from "../ai/ollama.service";
import {
  buildExecutionPreview,
  type ExecutionPreview,
  ExecutionPlanningError
} from "../execution/execution-plan.service";
import {
  createAiFailureGovernanceEvent,
  createEmployeeMatchAmbiguousEvent,
  createFinalDecisionEvent,
  evaluateDeterministicPolicy,
  evaluatePreAiGovernance
} from "../governance/policy-engine.service";
import { getBlockedEventReasons, type GovernanceEventInput, recordGovernanceEvents } from "../governance/governance-events.service";
import { sendSlackNotification } from "../integrations/slack.service";
import { redactText } from "../../utils/redaction";
import {
  sanitizeClientText,
  sanitizeClientTextList,
  sanitizeClientValue,
  sanitizeExecutionOperations
} from "../../utils/response-sanitization";
import type { ProcessRunBody, ProcessRunResponse } from "../../validators/runs.validators";
import { resolveEntitiesFromExtraction } from "./entity-matching.service";
import { createRunId, hashRawInput } from "./hashing.service";
import { normalizeInputText } from "./input-normalization.service";
import {
  createInitialWorkflowSteps,
  markWorkflowStepAwaitingConfirmation,
  markWorkflowStepBlocked,
  markWorkflowStepFailed,
  markWorkflowStepInProgress,
  markWorkflowStepSucceeded,
  type WorkflowStepRecord
} from "./workflow-steps.service";
import {
  estimateEquivalentCostEUR,
  estimateInputTokens,
  estimateOutputTokensTarget
} from "./token-estimation.service";

const PROCESSING_RUNTIME_PATH = "ingest->transform->ai_call->resolve->governance->confirm->apply";

type ProcessRunContext = {
  user: User;
  requestBody: ProcessRunBody;
};

type EntityMatches = {
  employees: string[];
  companies: string[];
  warnings?: string[];
  ambiguity?: {
    employeeName: string;
    employeeIds: string[];
    companyIds: string[];
    warning: string;
  } | null;
};

const serializeWorkflowSteps = (workflowSteps: WorkflowStepRecord[]) =>
  workflowSteps.map((step) => ({
    ...step,
    startedAt: step.startedAt ? step.startedAt.toISOString() : null,
    completedAt: step.completedAt ? step.completedAt.toISOString() : null
  }));

const updateRun = async (
  runId: string,
  update: Partial<{
    status: string;
    requestType: string;
    estimatedOutputTokens: number;
    estimatedCostEUR: number;
    processingMs: number;
    finalDecision: "allowed" | "blocked";
    decisionReason: string | null;
    errorCode: string | null;
    errorMessageRedacted: string | null;
    workflowSteps: WorkflowStepRecord[];
    confirmationRequired: boolean;
    executionStatus: "not_started" | "awaiting_confirmation" | "applied" | "failed";
    executionPreview: Record<string, unknown> | null;
  }>
) => {
  await ProcessingRunModel.updateOne({ runId }, { $set: update });
};

const persistWorkflowSteps = async (runId: string, workflowSteps: WorkflowStepRecord[]) => {
  await updateRun(runId, {
    workflowSteps
  });
};

const persistExtractionResult = async ({
  runId,
  summary,
  structuredExtraction,
  matches,
  confidence = null,
  policyDraftDecision = null,
  policyDraftReason = null
}: {
  runId: string;
  summary: string;
  structuredExtraction: Record<string, unknown>;
  matches: {
    employees: string[];
    companies: string[];
  };
  confidence?: number | null;
  policyDraftDecision?: "allowed" | "blocked" | null;
  policyDraftReason?: string | null;
}) => {
  await ExtractionResultModel.findOneAndUpdate(
    { runId },
    {
      $set: {
        runId,
        summary,
        structuredExtraction,
        employeeMatchIds: matches.employees,
        companyMatchIds: matches.companies,
        confidence,
        policyDraftDecision,
        policyDraftReason
      }
    },
    {
      upsert: true,
      new: true
    }
  );
};

const buildResponse = ({
  runId,
  status,
  summary,
  structuredExtraction,
  decision,
  matches,
  governance,
  execution,
  workflowSteps,
  warnings,
  message
}: {
  runId: string;
  status: "awaiting_confirmation" | "completed";
  summary: string;
  structuredExtraction: Record<string, unknown>;
  decision: {
    finalDecision: "allowed" | "blocked";
    reason: string;
  };
  matches: {
    employees: string[];
    companies: string[];
  };
  governance: {
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    estimatedCostEUR: number;
    blockedEvents: string[];
  };
  execution: {
    status: "not_started" | "awaiting_confirmation" | "applied" | "failed";
    confirmationRequired: boolean;
    summary: string | null;
    operations: ExecutionPreview["operations"];
  };
  workflowSteps: WorkflowStepRecord[];
  warnings: string[];
  message: string;
}): ProcessRunResponse => ({
  runId,
  status,
  summary: sanitizeClientText(summary) ?? "",
  structuredExtraction: sanitizeClientValue(structuredExtraction),
  decision: {
    finalDecision: decision.finalDecision,
    reason: sanitizeClientText(decision.reason) ?? "Decision reason unavailable."
  },
  matches,
  governance: {
    ...governance,
    blockedEvents: sanitizeClientTextList(governance.blockedEvents)
  },
  execution: {
    status: execution.status,
    confirmationRequired: execution.confirmationRequired,
    summary: sanitizeClientText(execution.summary),
    operations: sanitizeExecutionOperations(execution.operations)
  },
  workflow: {
    steps: serializeWorkflowSteps(workflowSteps)
  },
  warnings: sanitizeClientTextList(warnings),
  message: sanitizeClientText(message) ?? "Processing completed."
});

const completeBlockedRun = async ({
  runId,
  user,
  requestType,
  summary,
  structuredExtraction,
  decisionReason,
  matches,
  estimatedInputTokens,
  estimatedOutputTokens,
  estimatedCostEUR,
  governanceEvents,
  processingMs,
  message,
  workflowSteps,
  warnings = [],
  errorCode = null,
  errorMessageRedacted = null
}: {
  runId: string;
  user: User;
  requestType: string;
  summary: string;
  structuredExtraction: Record<string, unknown>;
  decisionReason: string;
  matches: {
    employees: string[];
    companies: string[];
  };
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostEUR: number;
  governanceEvents: GovernanceEventInput[];
  processingMs: number;
  message: string;
  workflowSteps: WorkflowStepRecord[];
  warnings?: string[];
  errorCode?: string | null;
  errorMessageRedacted?: string | null;
}) => {
  await updateRun(runId, {
    status: "completed",
    requestType,
    estimatedOutputTokens,
    estimatedCostEUR,
    processingMs,
    finalDecision: "blocked",
    decisionReason,
    errorCode,
    errorMessageRedacted,
    workflowSteps,
    confirmationRequired: false,
    executionStatus: "not_started",
    executionPreview: null
  });

  await recordGovernanceEvents(runId, governanceEvents);
  await sendSlackNotification({
    runId,
    user,
    summary,
    finalDecision: "blocked",
    reason: decisionReason,
    timestamp: new Date().toISOString()
  });

  return buildResponse({
    runId,
    status: "completed",
    summary,
    structuredExtraction,
    decision: {
      finalDecision: "blocked",
      reason: decisionReason
    },
    matches,
    governance: {
      estimatedInputTokens,
      estimatedOutputTokens,
      estimatedCostEUR,
      blockedEvents: getBlockedEventReasons(governanceEvents)
    },
    execution: {
      status: "not_started",
      confirmationRequired: false,
      summary: null,
      operations: []
    },
    workflowSteps,
    warnings,
    message
  });
};

export const orchestrateProcessingRun = async ({
  user,
  requestBody
}: ProcessRunContext): Promise<ProcessRunResponse> => {
  const startedAt = Date.now();
  const { normalizedText, redactedPreview } = normalizeInputText(requestBody.inputText);
  const rawInputHash = hashRawInput(normalizedText);
  const estimatedInputTokens = estimateInputTokens(normalizedText);
  const estimatedOutputTokens = estimateOutputTokensTarget(estimatedInputTokens);
  const estimatedCostEUR = estimateEquivalentCostEUR(estimatedInputTokens, estimatedOutputTokens);
  const runId = createRunId();
  let workflowSteps = markWorkflowStepSucceeded(createInitialWorkflowSteps(), "request_received", "Request accepted.");

  await ProcessingRunModel.create({
    runId,
    triggeredByUserId: user.userId,
    inputType: requestBody.inputType,
    rawInputHash,
    redactedInputPreview: redactedPreview,
    requestType: "unknown",
    status: "received",
    modelName: env.OLLAMA_MODEL,
    modelProvider: "ollama",
    runtimePath: PROCESSING_RUNTIME_PATH,
    estimatedInputTokens,
    estimatedOutputTokens,
    estimatedCostEUR,
    workflowSteps,
    confirmationRequired: false,
    executionStatus: "not_started",
    executionPreview: null
  });

  try {
    workflowSteps = markWorkflowStepInProgress(
      workflowSteps,
      "pre_ai_governance",
      "Evaluating payload limits, budget rules, and credential leakage safeguards."
    );
    await persistWorkflowSteps(runId, workflowSteps);

    const preAiEvaluation = await evaluatePreAiGovernance({
      user,
      normalizedInputText: normalizedText,
      estimatedInputTokens,
      currentRunId: runId
    });

    if (preAiEvaluation.events.length > 0) {
      workflowSteps = markWorkflowStepBlocked(workflowSteps, "pre_ai_governance", preAiEvaluation.decisionReason);
      await persistWorkflowSteps(runId, workflowSteps);

      const governanceEvents = [
        ...preAiEvaluation.events,
        createFinalDecisionEvent("blocked", preAiEvaluation.decisionReason)
      ];
      const summary = "Processing request was blocked before AI execution.";
      const matches = {
        employees: [],
        companies: []
      };

      await persistExtractionResult({
        runId,
        summary,
        structuredExtraction: {},
        matches
      });

      return completeBlockedRun({
        runId,
        user,
        requestType: "unknown",
        summary,
        structuredExtraction: {},
        decisionReason: preAiEvaluation.decisionReason,
        matches,
        estimatedInputTokens,
        estimatedOutputTokens,
        estimatedCostEUR,
        governanceEvents,
        processingMs: Date.now() - startedAt,
        workflowSteps,
        warnings: [],
        message: "Processing completed with a blocked decision before AI execution."
      });
    }

    workflowSteps = markWorkflowStepSucceeded(workflowSteps, "pre_ai_governance", "Pre-AI governance checks passed.");
    workflowSteps = markWorkflowStepInProgress(
      workflowSteps,
      "ai_extraction",
      `Extracting structured request data with ${env.OLLAMA_MODEL}.`
    );
    await updateRun(runId, {
      status: "ai_processing",
      workflowSteps
    });

    const aiResult = await generateExtractionWithOllama(normalizedText);
    const actualEstimatedOutputTokens = estimateInputTokens(aiResult.rawText);
    const actualEstimatedCostEUR = estimateEquivalentCostEUR(estimatedInputTokens, actualEstimatedOutputTokens);

    workflowSteps = markWorkflowStepSucceeded(
      workflowSteps,
      "ai_extraction",
      aiResult.repaired
        ? "AI extraction succeeded after one repair pass."
        : "AI extraction succeeded."
    );
    workflowSteps = markWorkflowStepInProgress(
      workflowSteps,
      "entity_resolution",
      "Resolving extracted entities against imported company and employee records."
    );
    await updateRun(runId, {
      status: "matching",
      workflowSteps
    });

    const matches = (await resolveEntitiesFromExtraction({
      employeeName: aiResult.output.structuredExtraction.employeeName,
      employeeEmail: aiResult.output.structuredExtraction.employeeEmail,
      companyName: aiResult.output.structuredExtraction.companyName
    })) as EntityMatches;

    if (matches.ambiguity) {
      const ambiguityEvent = createEmployeeMatchAmbiguousEvent(matches.ambiguity);
      const governanceEvents = [ambiguityEvent, createFinalDecisionEvent("blocked", ambiguityEvent.reason)];
      workflowSteps = markWorkflowStepBlocked(workflowSteps, "entity_resolution", ambiguityEvent.reason);

      await persistExtractionResult({
        runId,
        summary: aiResult.output.summary,
        structuredExtraction: aiResult.output.structuredExtraction,
        matches
      });

      return completeBlockedRun({
        runId,
        user,
        requestType: aiResult.output.structuredExtraction.requestType,
        summary: aiResult.output.summary,
        structuredExtraction: aiResult.output.structuredExtraction,
        decisionReason: ambiguityEvent.reason,
        matches,
        estimatedInputTokens,
        estimatedOutputTokens: actualEstimatedOutputTokens,
        estimatedCostEUR: actualEstimatedCostEUR,
        governanceEvents,
        processingMs: Date.now() - startedAt,
        workflowSteps,
        warnings: matches.warnings ?? [],
        message: "Processing blocked because the extracted employee name matches multiple records."
      });
    }

    workflowSteps = markWorkflowStepSucceeded(
      workflowSteps,
      "entity_resolution",
      "Entity resolution completed successfully."
    );
    workflowSteps = markWorkflowStepInProgress(
      workflowSteps,
      "policy_evaluation",
      "Applying deterministic governance and execution planning rules."
    );
    await updateRun(runId, {
      status: "governance",
      workflowSteps
    });

    const policyEvaluation = evaluateDeterministicPolicy({
      extraction: aiResult.output.structuredExtraction,
      matches
    });

    await persistExtractionResult({
      runId,
      summary: aiResult.output.summary,
      structuredExtraction: aiResult.output.structuredExtraction,
      matches,
      confidence: aiResult.output.confidence,
      policyDraftDecision: aiResult.output.draftPolicyDecision,
      policyDraftReason: aiResult.output.draftPolicyReason
    });

    if (policyEvaluation.finalDecision === "blocked") {
      const governanceEvents = [
        ...policyEvaluation.events,
        createFinalDecisionEvent("blocked", policyEvaluation.decisionReason)
      ];
      workflowSteps = markWorkflowStepBlocked(workflowSteps, "policy_evaluation", policyEvaluation.decisionReason);

      return completeBlockedRun({
        runId,
        user,
        requestType: aiResult.output.structuredExtraction.requestType,
        summary: aiResult.output.summary,
        structuredExtraction: aiResult.output.structuredExtraction,
        decisionReason: policyEvaluation.decisionReason,
        matches,
        estimatedInputTokens,
        estimatedOutputTokens: actualEstimatedOutputTokens,
        estimatedCostEUR: actualEstimatedCostEUR,
        governanceEvents,
        processingMs: Date.now() - startedAt,
        workflowSteps,
        warnings: matches.warnings ?? [],
        message: "Processing completed with a blocked deterministic decision."
      });
    }

    let executionPreview;

    try {
      executionPreview = await buildExecutionPreview(aiResult.output.structuredExtraction, matches);
    } catch (error) {
      if (!(error instanceof ExecutionPlanningError)) {
        throw error;
      }

      const blockedReason = error.message;
      const governanceEvents = [
        {
          controlType: "policy" as const,
          eventType: "execution_plan_invalid",
          action: "block" as const,
          reason: blockedReason
        },
        createFinalDecisionEvent("blocked", blockedReason)
      ];

      workflowSteps = markWorkflowStepBlocked(workflowSteps, "policy_evaluation", blockedReason);

      return completeBlockedRun({
        runId,
        user,
        requestType: aiResult.output.structuredExtraction.requestType,
        summary: aiResult.output.summary,
        structuredExtraction: aiResult.output.structuredExtraction,
        decisionReason: blockedReason,
        matches,
        estimatedInputTokens,
        estimatedOutputTokens: actualEstimatedOutputTokens,
        estimatedCostEUR: actualEstimatedCostEUR,
        governanceEvents,
        processingMs: Date.now() - startedAt,
        workflowSteps,
        warnings: matches.warnings ?? [],
        message: "Processing completed with a blocked decision because the request could not be translated into a safe execution plan."
      });
    }

    const allowEvents = [
      ...policyEvaluation.events,
      {
        controlType: "audit" as const,
        eventType: "awaiting_confirmation",
        action: "record" as const,
        reason: "Processing completed and is awaiting explicit user confirmation before applying changes."
      },
      createFinalDecisionEvent("allowed", policyEvaluation.decisionReason)
    ];

    workflowSteps = markWorkflowStepSucceeded(
      workflowSteps,
      "policy_evaluation",
      "Deterministic governance approved this request for manual confirmation."
    );
    workflowSteps = markWorkflowStepAwaitingConfirmation(
      workflowSteps,
      "Review the proposed changes and confirm before they are applied to live data."
    );

    await recordGovernanceEvents(runId, allowEvents);
    await updateRun(runId, {
      status: "awaiting_confirmation",
      requestType: aiResult.output.structuredExtraction.requestType,
      estimatedOutputTokens: actualEstimatedOutputTokens,
      estimatedCostEUR: actualEstimatedCostEUR,
      processingMs: Date.now() - startedAt,
      finalDecision: "allowed",
      decisionReason: policyEvaluation.decisionReason,
      workflowSteps,
      confirmationRequired: true,
      executionStatus: "awaiting_confirmation",
      executionPreview
    });

    return buildResponse({
      runId,
      status: "awaiting_confirmation",
      summary: aiResult.output.summary,
      structuredExtraction: aiResult.output.structuredExtraction,
      decision: {
        finalDecision: "allowed",
        reason: policyEvaluation.decisionReason
      },
      matches,
      governance: {
        estimatedInputTokens,
        estimatedOutputTokens: actualEstimatedOutputTokens,
        estimatedCostEUR: actualEstimatedCostEUR,
        blockedEvents: getBlockedEventReasons(allowEvents)
      },
      execution: {
        status: "awaiting_confirmation",
        confirmationRequired: true,
        summary: executionPreview.summary,
        operations: executionPreview.operations
      },
      workflowSteps,
      warnings: matches.warnings ?? [],
      message: "Processing completed successfully. Review the plan and confirm to apply changes."
    });
  } catch (error) {
    const processingMs = Date.now() - startedAt;
    const errorMessage = error instanceof Error ? error.message : "Unknown processing error";
    const errorCode =
      typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
        ? error.code
        : "PROCESSING_PIPELINE_ERROR";

    if (errorCode.startsWith("OLLAMA_")) {
      const aiFailureEvent = createAiFailureGovernanceEvent(errorCode, redactText(errorMessage));
      const governanceEvents = [aiFailureEvent, createFinalDecisionEvent("blocked", aiFailureEvent.reason)];
      const summary = "Processing request was blocked because the AI step failed safely.";
      const matches = {
        employees: [],
        companies: []
      };

      workflowSteps = markWorkflowStepFailed(workflowSteps, "ai_extraction", aiFailureEvent.reason);

      await persistExtractionResult({
        runId,
        summary,
        structuredExtraction: {},
        matches
      });

      return completeBlockedRun({
        runId,
        user,
        requestType: "unknown",
        summary,
        structuredExtraction: {},
        decisionReason: aiFailureEvent.reason,
        matches,
        estimatedInputTokens,
        estimatedOutputTokens,
        estimatedCostEUR,
        governanceEvents,
        processingMs,
        workflowSteps,
        warnings: [],
        message: "Processing completed with a blocked decision after AI failure.",
        errorCode,
        errorMessageRedacted: redactText(errorMessage)
      });
    }

    workflowSteps = markWorkflowStepFailed(
      workflowSteps,
      "policy_evaluation",
      redactText(errorMessage)
    );

    await updateRun(runId, {
      status: "failed",
      processingMs,
      errorCode,
      errorMessageRedacted: redactText(errorMessage),
      workflowSteps,
      executionStatus: "failed"
    });

    throw error;
  }
};
