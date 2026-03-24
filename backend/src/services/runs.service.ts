import {
  ExtractionResultModel,
  IntegrationEventModel,
  PolicyEventModel,
  ProcessingRunModel,
  type FinalDecision,
  type User,
  type WorkflowStepStatus
} from "../models";
import type { ConfirmRunBody, ProcessRunBody, ProcessRunResponse } from "../validators/runs.validators";
import { orchestrateProcessingRun } from "./processing/processing-orchestration.service";
import { AppError } from "../utils/http-errors";
import {
  sanitizeClientText,
  sanitizeClientTextList,
  sanitizeClientValue,
  sanitizeExecutionOperations
} from "../utils/response-sanitization";
import { applyExecutionPreview, ExecutionApplyError } from "./execution/execution-apply.service";
import type { ExecutionPreview } from "./execution/execution-plan.service";
import { sendSlackNotification } from "./integrations/slack.service";
import { recordGovernanceEvents } from "./governance/governance-events.service";
import {
  markWorkflowStepFailed,
  markWorkflowStepInProgress,
  markWorkflowStepSucceeded,
  type WorkflowStepRecord
} from "./processing/workflow-steps.service";

export const processRun = async (user: User, input: ProcessRunBody): Promise<ProcessRunResponse> =>
  orchestrateProcessingRun({
    user,
    requestBody: input
  });

const serializeWorkflowSteps = (
  workflowSteps: Array<{
    key: string;
    label: string;
    status: WorkflowStepStatus;
    message?: string | null;
    startedAt?: Date | null;
    completedAt?: Date | null;
  }>
) =>
  workflowSteps.map((step) => ({
    key: step.key,
    label: step.label,
    status: step.status,
    message: step.message ?? null,
    startedAt: step.startedAt ? step.startedAt.toISOString() : null,
    completedAt: step.completedAt ? step.completedAt.toISOString() : null
  }));

const mapRunPayload = ({
  run,
  extractionResult,
  blockedEvents,
  slackIntegration
}: {
  run: {
    runId: string;
    status: string;
    inputType: string;
    triggeredByUserId: string;
    requestType: string;
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    estimatedCostEUR: number;
    processingMs: number | null;
    finalDecision: FinalDecision | null;
    decisionReason: string | null;
    executionStatus: "not_started" | "awaiting_confirmation" | "applied" | "failed";
    confirmationRequired: boolean;
    executionPreview: ExecutionPreview | null;
    workflowSteps: WorkflowStepRecord[];
    createdAt: Date;
    updatedAt: Date;
  };
  extractionResult: {
    summary?: string | null;
    structuredExtraction?: Record<string, unknown> | null;
    employeeMatchIds?: string[];
    companyMatchIds?: string[];
  } | null;
  blockedEvents: Array<{ reason: string }>;
  slackIntegration:
    | {
        status: "pending" | "sent" | "failed" | "skipped";
        responseCode?: number | null;
        errorMessageRedacted?: string | null;
      }
    | null;
}) => ({
  runId: run.runId,
  status: run.status,
  inputType: run.inputType,
  triggeredByUserId: run.triggeredByUserId,
  requestType: run.requestType,
  summary: sanitizeClientText(extractionResult?.summary ?? null),
  structuredExtraction: extractionResult?.structuredExtraction
    ? sanitizeClientValue(extractionResult.structuredExtraction)
    : null,
  decision: {
    finalDecision: run.finalDecision ?? null,
    reason: sanitizeClientText(run.decisionReason ?? null)
  },
  matches: {
    employees: extractionResult?.employeeMatchIds ?? [],
    companies: extractionResult?.companyMatchIds ?? []
  },
  governance: {
    estimatedInputTokens: run.estimatedInputTokens,
    estimatedOutputTokens: run.estimatedOutputTokens,
    estimatedCostEUR: run.estimatedCostEUR,
    processingMs: run.processingMs ?? null,
    blockedEvents: sanitizeClientTextList(Array.from(new Set(blockedEvents.map((event) => event.reason))))
  },
  execution: {
    status: run.executionStatus,
    confirmationRequired: run.confirmationRequired,
    summary: sanitizeClientText(run.executionPreview?.summary ?? null),
    operations: sanitizeExecutionOperations(run.executionPreview?.operations ?? [])
  },
  workflow: {
    steps: serializeWorkflowSteps(run.workflowSteps)
  },
  integration: {
    slack: slackIntegration
      ? {
          status: slackIntegration.status,
          responseCode: slackIntegration.responseCode ?? null,
          errorMessageRedacted: sanitizeClientText(slackIntegration.errorMessageRedacted ?? null)
        }
      : null
  },
  createdAt: run.createdAt.toISOString(),
  updatedAt: run.updatedAt.toISOString()
});

const buildProcessResponseFromRun = ({
  run,
  extractionResult,
  blockedEvents
}: {
  run: {
    runId: string;
    status: string;
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    estimatedCostEUR: number;
    finalDecision: FinalDecision | null;
    decisionReason: string | null;
    executionStatus: "not_started" | "awaiting_confirmation" | "applied" | "failed";
    confirmationRequired: boolean;
    executionPreview: ExecutionPreview | null;
    workflowSteps: WorkflowStepRecord[];
  };
  extractionResult: {
    summary?: string | null;
    structuredExtraction?: Record<string, unknown> | null;
    employeeMatchIds?: string[];
    companyMatchIds?: string[];
  } | null;
  blockedEvents: Array<{ reason: string }>;
}): ProcessRunResponse => ({
  runId: run.runId,
  status: run.status === "awaiting_confirmation" ? "awaiting_confirmation" : "completed",
  summary: sanitizeClientText(extractionResult?.summary ?? null) ?? "",
  structuredExtraction: sanitizeClientValue(extractionResult?.structuredExtraction ?? {}),
  decision: {
    finalDecision: (run.finalDecision ?? "blocked") as "allowed" | "blocked",
    reason: sanitizeClientText(run.decisionReason ?? null) ?? "Decision reason unavailable."
  },
  matches: {
    employees: extractionResult?.employeeMatchIds ?? [],
    companies: extractionResult?.companyMatchIds ?? []
  },
  governance: {
    estimatedInputTokens: run.estimatedInputTokens,
    estimatedOutputTokens: run.estimatedOutputTokens,
    estimatedCostEUR: run.estimatedCostEUR,
    blockedEvents: sanitizeClientTextList(Array.from(new Set(blockedEvents.map((event) => event.reason))))
  },
  execution: {
    status: run.executionStatus,
    confirmationRequired: run.confirmationRequired,
    summary: sanitizeClientText(run.executionPreview?.summary ?? null),
    operations: sanitizeExecutionOperations(run.executionPreview?.operations ?? [])
  },
  workflow: {
    steps: serializeWorkflowSteps(run.workflowSteps)
  },
  warnings: [],
  message:
    run.status === "awaiting_confirmation"
      ? "Processing completed successfully. Confirm to apply changes."
      : run.executionStatus === "applied"
        ? "Changes were applied successfully."
        : "Processing completed."
});

export const confirmRun = async (
  actor: User,
  runId: string,
  _input: ConfirmRunBody
): Promise<ProcessRunResponse> => {
  const run = await ProcessingRunModel.findOne({ runId });

  if (!run) {
    throw new AppError({
      statusCode: 404,
      code: "RUN_NOT_FOUND",
      message: "Run was not found"
    });
  }

  if (run.triggeredByUserId !== actor.userId && actor.role !== "admin") {
    throw new AppError({
      statusCode: 403,
      code: "RUN_CONFIRMATION_FORBIDDEN",
      message: "Only the triggering user or an admin can confirm this run."
    });
  }

  if (run.status === "completed" && run.executionStatus === "applied") {
    const [extractionResult, blockedEvents] = await Promise.all([
      ExtractionResultModel.findOne({ runId }, { _id: 0, __v: 0 }).lean(),
      PolicyEventModel.find({ runId, action: "block" }, { _id: 0, reason: 1 }).sort({ createdAt: 1 }).lean()
    ]);

    return buildProcessResponseFromRun({
      run: {
        runId: run.runId,
        status: "completed",
        estimatedInputTokens: run.estimatedInputTokens,
        estimatedOutputTokens: run.estimatedOutputTokens,
        estimatedCostEUR: run.estimatedCostEUR,
        finalDecision: run.finalDecision ?? null,
        decisionReason: run.decisionReason ?? null,
        executionStatus: run.executionStatus,
        confirmationRequired: run.confirmationRequired,
        executionPreview: (run.executionPreview as ExecutionPreview | null) ?? null,
        workflowSteps: (run.workflowSteps as WorkflowStepRecord[] | undefined) ?? []
      },
      extractionResult,
      blockedEvents
    });
  }

  if (run.status !== "awaiting_confirmation" || run.finalDecision !== "allowed") {
    throw new AppError({
      statusCode: 409,
      code: "RUN_NOT_CONFIRMABLE",
      message: "This run is not in a confirmable state."
    });
  }

  const executionPreview = (run.executionPreview as ExecutionPreview | null) ?? null;

  if (!executionPreview) {
    throw new AppError({
      statusCode: 409,
      code: "RUN_EXECUTION_PREVIEW_MISSING",
      message: "The execution preview is missing for this run."
    });
  }

  let workflowSteps = ((run.workflowSteps as WorkflowStepRecord[] | undefined) ?? []).map((step) => ({
    key: String(step.key) as WorkflowStepRecord["key"],
    label: String(step.label),
    status: step.status,
    message: step.message ?? null,
    startedAt: step.startedAt ? new Date(step.startedAt) : null,
    completedAt: step.completedAt ? new Date(step.completedAt) : null
  }));

  workflowSteps = markWorkflowStepSucceeded(
    workflowSteps,
    "confirmation",
    `Confirmed by ${actor.displayName ?? actor.userId}.`
  );
  workflowSteps = markWorkflowStepInProgress(workflowSteps, "apply_changes", "Applying confirmed changes to live data.");

  run.set({
    status: "applying",
    confirmedByUserId: actor.userId,
    confirmedAt: new Date(),
    workflowSteps
  });
  run.markModified("workflowSteps");
  await run.save();

  try {
    await applyExecutionPreview(executionPreview);

    workflowSteps = markWorkflowStepSucceeded(workflowSteps, "apply_changes", "Confirmed changes were applied.");

    run.set({
      status: "completed",
      executionStatus: "applied",
      appliedOperations: executionPreview.operations,
      executedAt: new Date(),
      workflowSteps
    });
    run.markModified("workflowSteps");
    await run.save();

    await recordGovernanceEvents(runId, [
      {
        controlType: "audit",
        eventType: "run_confirmed",
        action: "record",
        reason: `Run confirmed by ${actor.userId}.`
      },
      {
        controlType: "audit",
        eventType: "changes_applied",
        action: "record",
        reason: "Confirmed changes were applied to live data."
      }
    ]);

    const [updatedRun, extractionResult, blockedEvents] = await Promise.all([
      ProcessingRunModel.findOne({ runId }, { _id: 0, __v: 0 }).lean(),
      ExtractionResultModel.findOne({ runId }, { _id: 0, __v: 0 }).lean(),
      PolicyEventModel.find({ runId, action: "block" }, { _id: 0, reason: 1 }).sort({ createdAt: 1 }).lean()
    ]);

    if (!updatedRun) {
      throw new AppError({
        statusCode: 404,
        code: "RUN_NOT_FOUND",
        message: "Run was not found after execution."
      });
    }

    await sendSlackNotification({
      runId,
      user: actor,
      summary: extractionResult?.summary ?? "Confirmed request execution completed.",
      finalDecision: "allowed",
      reason: updatedRun.decisionReason ?? "Allowed by deterministic backend governance rules.",
      timestamp: new Date().toISOString()
    });

    return buildProcessResponseFromRun({
      run: {
        runId: updatedRun.runId,
        status: "completed",
        estimatedInputTokens: updatedRun.estimatedInputTokens,
        estimatedOutputTokens: updatedRun.estimatedOutputTokens,
        estimatedCostEUR: updatedRun.estimatedCostEUR,
        finalDecision: updatedRun.finalDecision ?? null,
        decisionReason: updatedRun.decisionReason ?? null,
        executionStatus: updatedRun.executionStatus,
        confirmationRequired: updatedRun.confirmationRequired,
        executionPreview: (updatedRun.executionPreview as ExecutionPreview | null) ?? null,
        workflowSteps: (updatedRun.workflowSteps as WorkflowStepRecord[] | undefined) ?? []
      },
      extractionResult,
      blockedEvents
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unable to apply changes.";
    workflowSteps = markWorkflowStepFailed(workflowSteps, "apply_changes", errorMessage);

    run.set({
      status: "awaiting_confirmation",
      executionStatus: "failed",
      errorCode:
        error instanceof ExecutionApplyError
          ? error.code
          : "RUN_CONFIRMATION_FAILED",
      errorMessageRedacted: sanitizeClientText(errorMessage) ?? "Execution failed.",
      workflowSteps
    });
    run.markModified("workflowSteps");
    await run.save();

    throw new AppError({
      statusCode: 409,
      code: error instanceof ExecutionApplyError ? error.code : "RUN_CONFIRMATION_FAILED",
      message: errorMessage
    });
  }
};

export const getRun = async (actor: User, runId: string) => {
  const [run, extractionResult, blockedEvents, slackIntegration] = await Promise.all([
    ProcessingRunModel.findOne({ runId }, { _id: 0, __v: 0 }).lean(),
    ExtractionResultModel.findOne({ runId }, { _id: 0, __v: 0 }).lean(),
    PolicyEventModel.find(
      { runId, action: "block" },
      { _id: 0, reason: 1 }
    )
      .sort({ createdAt: 1 })
      .lean(),
    IntegrationEventModel.findOne(
      { runId, integrationType: "slack" },
      { _id: 0, status: 1, responseCode: 1, errorMessageRedacted: 1 }
    ).lean()
  ]);

  if (!run) {
    throw new AppError({
      statusCode: 404,
      code: "RUN_NOT_FOUND",
      message: "Run was not found"
    });
  }

  if (run.triggeredByUserId !== actor.userId && actor.role !== "admin") {
    throw new AppError({
      statusCode: 403,
      code: "RUN_ACCESS_FORBIDDEN",
      message: "Only the triggering user or an admin can view this run."
    });
  }

  return mapRunPayload({
    run: {
      runId: run.runId,
      status: run.status,
      inputType: run.inputType,
      triggeredByUserId: run.triggeredByUserId,
      requestType: run.requestType,
      estimatedInputTokens: run.estimatedInputTokens,
      estimatedOutputTokens: run.estimatedOutputTokens,
      estimatedCostEUR: run.estimatedCostEUR,
      processingMs: run.processingMs ?? null,
      finalDecision: run.finalDecision ?? null,
      decisionReason: run.decisionReason ?? null,
      executionStatus: run.executionStatus,
      confirmationRequired: run.confirmationRequired,
      executionPreview: (run.executionPreview as ExecutionPreview | null) ?? null,
      workflowSteps: (run.workflowSteps as WorkflowStepRecord[] | undefined) ?? [],
      createdAt: run.createdAt,
      updatedAt: run.updatedAt
    },
    extractionResult,
    blockedEvents,
    slackIntegration
  });
};
