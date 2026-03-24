import { ProcessingRunModel, type User } from "../../models";
import type { StructuredExtraction } from "../../validators/ai.validators";
import { env } from "../../config/env";
import { detectCredentialLikeContent } from "../../utils/redaction";
import type { GovernanceEventInput } from "./governance-events.service";

type EntityMatches = {
  employees: string[];
  companies: string[];
};

type PreAiEvaluationInput = {
  user: User;
  normalizedInputText: string;
  estimatedInputTokens: number;
  currentRunId?: string;
};

type FinalEvaluationInput = {
  extraction: StructuredExtraction;
  matches: EntityMatches;
};

type EvaluationResult = {
  events: GovernanceEventInput[];
  finalDecision: "allowed" | "blocked";
  decisionReason: string;
};

const EMPLOYEE_BASED_REQUEST_TYPES = new Set([
  "salary_adjustment",
  "payroll_correction",
  "bonus_request",
  "role_change",
  "department_change",
  "employee_name_change",
  "email_change",
  "start_date_change",
  "company_transfer",
  "termination"
]);

const COMPANY_BASED_REQUEST_TYPES = new Set(["new_hire", "contractor_request", "company_transfer"]);

const getUtcStartOfDay = () => {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  return date;
};

const createDecisionResult = (events: GovernanceEventInput[]): EvaluationResult => {
  const blockingEvent = events.find((event) => event.action === "block");

  if (blockingEvent) {
    return {
      events,
      finalDecision: "blocked",
      decisionReason: blockingEvent.reason
    };
  }

  return {
    events,
    finalDecision: "allowed",
    decisionReason: "Allowed by deterministic backend governance rules."
  };
};

export const evaluatePreAiGovernance = async ({
  user,
  normalizedInputText,
  estimatedInputTokens,
  currentRunId
}: PreAiEvaluationInput): Promise<EvaluationResult> => {
  const events: GovernanceEventInput[] = [];

  if (normalizedInputText.length > env.MAX_INPUT_CHARS) {
    events.push({
      controlType: "policy",
      eventType: "input_char_limit_exceeded",
      action: "block",
      reason: `Input exceeds the maximum allowed length of ${env.MAX_INPUT_CHARS} characters.`,
      metadata: {
        observedChars: normalizedInputText.length,
        maxChars: env.MAX_INPUT_CHARS
      }
    });
  }

  if (estimatedInputTokens > env.MAX_INPUT_TOKENS) {
    events.push({
      controlType: "budget",
      eventType: "input_token_limit_exceeded",
      action: "block",
      reason: `Input exceeds the maximum allowed token estimate of ${env.MAX_INPUT_TOKENS}.`,
      metadata: {
        observedTokens: estimatedInputTokens,
        maxTokens: env.MAX_INPUT_TOKENS
      }
    });
  }

  const detectedCredentialSignals = detectCredentialLikeContent(normalizedInputText);

  if (detectedCredentialSignals.length > 0) {
    events.push({
      controlType: "security",
      eventType: "credential_like_content_detected",
      action: "block",
      reason: "Input appears to contain credential-like or secret material.",
      metadata: {
        detectedSignals: detectedCredentialSignals
      }
    });
  }

  const priorRunsToday = await ProcessingRunModel.countDocuments({
    triggeredByUserId: user.userId,
    ...(currentRunId
      ? {
          runId: {
            $ne: currentRunId
          }
        }
      : {}),
    createdAt: {
      $gte: getUtcStartOfDay()
    }
  });

  if (priorRunsToday >= user.dailyRequestLimit) {
    events.push({
      controlType: "budget",
      eventType: "daily_request_limit_exceeded",
      action: "block",
      reason: `User exceeded the daily request limit of ${user.dailyRequestLimit}.`,
      metadata: {
        dailyRequestLimit: user.dailyRequestLimit,
        runsToday: priorRunsToday
      }
    });
  }

  return createDecisionResult(events);
};

export const evaluateDeterministicPolicy = ({
  extraction,
  matches
}: FinalEvaluationInput): EvaluationResult => {
  const events: GovernanceEventInput[] = [];

  if (extraction.requestType === "unknown") {
    events.push({
      controlType: "policy",
      eventType: "unsupported_request_type",
      action: "block",
      reason: "The extracted request type is unknown and must be blocked."
    });
  }

  if (
    extraction.currentSalaryEUR !== null &&
    extraction.proposedSalaryEUR !== null &&
    extraction.currentSalaryEUR > 0 &&
    extraction.proposedSalaryEUR > extraction.currentSalaryEUR
  ) {
    const increasePercent =
      ((extraction.proposedSalaryEUR - extraction.currentSalaryEUR) / extraction.currentSalaryEUR) * 100;

    if (
      increasePercent > env.MAX_SALARY_INCREASE_PERCENT_WITHOUT_APPROVAL &&
      !extraction.managerApprovalMentioned
    ) {
      events.push({
        controlType: "policy",
        eventType: "salary_increase_without_approval",
        action: "block",
        reason: `Salary increase above ${env.MAX_SALARY_INCREASE_PERCENT_WITHOUT_APPROVAL}% requires approval mention.`,
        metadata: {
          currentSalaryEUR: extraction.currentSalaryEUR,
          proposedSalaryEUR: extraction.proposedSalaryEUR,
          increasePercent: Math.round(increasePercent * 100) / 100
        }
      });
    }
  }

  if (
    extraction.proposedBonusEUR !== null &&
    extraction.proposedBonusEUR > env.MAX_BONUS_EUR_WITHOUT_APPROVAL &&
    !extraction.managerApprovalMentioned
  ) {
    events.push({
      controlType: "policy",
      eventType: "bonus_without_approval",
      action: "block",
      reason: `Bonus above ${env.MAX_BONUS_EUR_WITHOUT_APPROVAL} EUR requires approval mention.`,
      metadata: {
        proposedBonusEUR: extraction.proposedBonusEUR
      }
    });
  }

  if (EMPLOYEE_BASED_REQUEST_TYPES.has(extraction.requestType) && matches.employees.length === 0) {
    events.push({
      controlType: "policy",
      eventType: "employee_match_missing",
      action: "block",
      reason: "Employee-based request has no matched employee record."
    });
  }

  if (COMPANY_BASED_REQUEST_TYPES.has(extraction.requestType) && matches.companies.length === 0) {
    events.push({
      controlType: "policy",
      eventType: "company_match_missing",
      action: "block",
      reason: "Company-based request has no matched company record."
    });
  }

  return createDecisionResult(events);
};

export const createFinalDecisionEvent = (
  finalDecision: "allowed" | "blocked",
  decisionReason: string
): GovernanceEventInput => ({
  controlType: "audit",
  eventType: "final_decision",
  action: finalDecision === "allowed" ? "allow" : "block",
  reason: decisionReason
});

export const createAiFailureGovernanceEvent = (
  errorCode: string,
  reason: string
): GovernanceEventInput => ({
  controlType: errorCode === "OLLAMA_TIMEOUT" ? "budget" : "audit",
  eventType: errorCode === "OLLAMA_TIMEOUT" ? "llm_timeout" : "ai_processing_failure",
  action: "block",
  reason
});

export const createEmployeeMatchAmbiguousEvent = ({
  employeeName,
  employeeIds,
  companyIds
}: {
  employeeName: string;
  employeeIds: string[];
  companyIds: string[];
}): GovernanceEventInput => ({
  controlType: "policy",
  eventType: "employee_match_ambiguous",
  action: "block",
  reason: `Multiple employees named ${employeeName} were found. Please provide the company name to identify the correct employee.`,
  metadata: {
    employeeName,
    employeeIds,
    companyIds
  }
});
