import {
  CompanyModel,
  ExtractionResultModel,
  FeedbackExampleModel,
  ProcessingRunModel
} from "../../models";
import { redactText } from "../../utils/redaction";

const MAX_COMPANY_NAMES = 12;
const MAX_FEEDBACK_EXAMPLES = 2;
const MAX_RECENT_RUN_EXAMPLES = 2;
const MAX_TEXT_LENGTH = 140;

type PromptExample = {
  source: "feedback" | "prior_run";
  requestType: string;
  finalDecision: "allowed" | "blocked";
  requestedAction: string | null;
  companyName: string | null;
  department: string | null;
  targetRole: string | null;
  managerApprovalMentioned: boolean | null;
  policyFlags: string[];
  reason: string | null;
};

const sanitizeSnippet = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = redactText(value).replace(/\s+/g, " ").trim();

  return normalized ? normalized.slice(0, MAX_TEXT_LENGTH) : null;
};

const sanitizeStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => sanitizeSnippet(item))
    .filter((item): item is string => Boolean(item))
    .slice(0, 5);
};

const pickPromptExampleFields = (structuredExtraction: Record<string, unknown> | null | undefined) => ({
  requestedAction: sanitizeSnippet(structuredExtraction?.requestedAction),
  companyName: sanitizeSnippet(structuredExtraction?.companyName),
  department: sanitizeSnippet(structuredExtraction?.department),
  targetRole: sanitizeSnippet(structuredExtraction?.targetRole),
  managerApprovalMentioned:
    typeof structuredExtraction?.managerApprovalMentioned === "boolean"
      ? structuredExtraction.managerApprovalMentioned
      : null,
  policyFlags: sanitizeStringArray(structuredExtraction?.policyFlags)
});

const formatPromptExample = (example: PromptExample) =>
  JSON.stringify({
    source: example.source,
    requestType: example.requestType,
    finalDecision: example.finalDecision,
    reason: example.reason,
    cues: {
      requestedAction: example.requestedAction,
      companyName: example.companyName,
      department: example.department,
      targetRole: example.targetRole,
      managerApprovalMentioned: example.managerApprovalMentioned,
      policyFlags: example.policyFlags
    }
  });

const getKnownCompanyNames = async (): Promise<string[]> => {
  const companies = await CompanyModel.find({}, { _id: 0, companyName: 1 })
    .sort({ companyName: 1 })
    .limit(MAX_COMPANY_NAMES)
    .lean<Array<{ companyName?: string | null }>>();

  return companies
    .map((company) => sanitizeSnippet(company.companyName))
    .filter((companyName): companyName is string => Boolean(companyName));
};

const getFeedbackExamples = async (): Promise<PromptExample[]> => {
  const feedbackExamples = await FeedbackExampleModel.find(
    {},
    {
      _id: 0,
      requestType: 1,
      correctedExtraction: 1,
      correctedDecision: 1,
      createdAt: 1
    }
  )
    .sort({ createdAt: -1 })
    .limit(MAX_FEEDBACK_EXAMPLES)
    .lean<
      Array<{
        requestType: string;
        correctedExtraction?: Record<string, unknown> | null;
        correctedDecision: "allowed" | "blocked";
      }>
    >();

  return feedbackExamples.map((example) => {
    const fields = pickPromptExampleFields(example.correctedExtraction);

    return {
      source: "feedback",
      requestType: example.requestType,
      finalDecision: example.correctedDecision,
      requestedAction: fields.requestedAction,
      companyName: fields.companyName,
      department: fields.department,
      targetRole: fields.targetRole,
      managerApprovalMentioned: fields.managerApprovalMentioned,
      policyFlags: fields.policyFlags,
      reason: "Stored operator-corrected example."
    };
  });
};

const getRecentRunExamples = async (): Promise<PromptExample[]> => {
  const recentRuns = await ProcessingRunModel.find(
    {
      finalDecision: { $in: ["allowed", "blocked"] },
      requestType: { $ne: "unknown" }
    },
    {
      _id: 0,
      runId: 1,
      requestType: 1,
      finalDecision: 1,
      decisionReason: 1,
      createdAt: 1
    }
  )
    .sort({ createdAt: -1 })
    .limit(8)
    .lean<
      Array<{
        runId: string;
        requestType: string;
        finalDecision: "allowed" | "blocked";
        decisionReason?: string | null;
      }>
    >();

  if (recentRuns.length === 0) {
    return [];
  }

  const extractionResults = await ExtractionResultModel.find(
    {
      runId: {
        $in: recentRuns.map((run) => run.runId)
      }
    },
    {
      _id: 0,
      runId: 1,
      summary: 1,
      structuredExtraction: 1
    }
  ).lean<
    Array<{
      runId: string;
      summary?: string | null;
      structuredExtraction?: Record<string, unknown> | null;
    }>
  >();

  const extractionByRunId = new Map(extractionResults.map((result) => [result.runId, result]));
  const seenRequestTypes = new Set<string>();
  const examples: PromptExample[] = [];

  for (const run of recentRuns) {
    if (seenRequestTypes.has(run.requestType)) {
      continue;
    }

    const extractionResult = extractionByRunId.get(run.runId);

    if (!extractionResult?.structuredExtraction) {
      continue;
    }

    const fields = pickPromptExampleFields(extractionResult.structuredExtraction);

    examples.push({
      source: "prior_run",
      requestType: run.requestType,
      finalDecision: run.finalDecision,
      requestedAction: fields.requestedAction,
      companyName: fields.companyName,
      department: fields.department,
      targetRole: fields.targetRole,
      managerApprovalMentioned: fields.managerApprovalMentioned,
      policyFlags: fields.policyFlags,
      reason: sanitizeSnippet(run.decisionReason)
    });

    seenRequestTypes.add(run.requestType);

    if (examples.length >= MAX_RECENT_RUN_EXAMPLES) {
      break;
    }
  }

  return examples;
};

export const buildAdaptiveKnowledgeContext = async (): Promise<string> => {
  const [knownCompanyNames, feedbackExamples, recentRunExamples] = await Promise.all([
    getKnownCompanyNames(),
    getFeedbackExamples(),
    getRecentRunExamples()
  ]);

  const sections: string[] = [];

  if (knownCompanyNames.length > 0) {
    sections.push(`Known company names from the imported workbook: ${knownCompanyNames.join(", ")}.`);
  }

  if (feedbackExamples.length > 0) {
    sections.push(
      ["Recent operator-corrected examples (de-identified):", ...feedbackExamples.map(formatPromptExample)].join("\n")
    );
  }

  if (recentRunExamples.length > 0) {
    sections.push(
      ["Recent prior runs retained as project context (de-identified):", ...recentRunExamples.map(formatPromptExample)].join(
        "\n"
      )
    );
  }

  if (sections.length === 0) {
    return "No retained project context is available yet.";
  }

  return sections.join("\n\n");
};
