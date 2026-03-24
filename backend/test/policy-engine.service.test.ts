import { beforeEach, describe, expect, it, vi } from "vitest";

const modelState = vi.hoisted(() => ({
  countDocuments: vi.fn()
}));

vi.mock("../src/models", () => ({
  ProcessingRunModel: {
    countDocuments: modelState.countDocuments
  }
}));

import {
  evaluateDeterministicPolicy,
  evaluatePreAiGovernance
} from "../src/services/governance/policy-engine.service";
import type { StructuredExtraction } from "../src/validators/ai.validators";

const baseUser = {
  userId: "u-analyst-1",
  displayName: "Analyst One",
  role: "user" as const,
  dailyRequestLimit: 5,
  active: true
};

const createExtraction = (overrides: Partial<StructuredExtraction> = {}): StructuredExtraction => ({
  requestType: "new_hire",
  employeeName: null,
  employeeEmail: null,
  companyName: "Wayne Enterprises",
  department: "Operations",
  requestedAction: "Create a new hire record",
  effectiveDate: "2026-04-01",
  currentSalaryEUR: null,
  proposedSalaryEUR: null,
  proposedBonusEUR: null,
  managerApprovalMentioned: false,
  justification: "Backfill role",
  sensitiveDataPresent: false,
  policyFlags: [],
  uncertaintyNotes: [],
  ...overrides
});

describe("policy engine", () => {
  beforeEach(() => {
    modelState.countDocuments.mockResolvedValue(0);
  });

  it("blocks pre-AI requests that contain credential-like content", async () => {
    const result = await evaluatePreAiGovernance({
      user: baseUser,
      normalizedInputText: "please rotate password=supersecretvalue1234567890",
      estimatedInputTokens: 20
    });

    expect(result.finalDecision).toBe("blocked");
    expect(result.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventType: "credential_like_content_detected"
        })
      ])
    );
  });

  it("blocks pre-AI requests that disclose secrets in natural language", async () => {
    const result = await evaluatePreAiGovernance({
      user: baseUser,
      normalizedInputText: "Please review this request. Her password is blabla.",
      estimatedInputTokens: 20
    });

    expect(result.finalDecision).toBe("blocked");
    expect(result.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventType: "credential_like_content_detected",
          metadata: expect.objectContaining({
            detectedSignals: expect.arrayContaining(["natural_language_secret"])
          })
        })
      ])
    );
  });

  it("blocks salary increases above the configured threshold without approval", () => {
    const result = evaluateDeterministicPolicy({
      extraction: createExtraction({
        requestType: "salary_adjustment",
        employeeName: "Bruce Wayne",
        currentSalaryEUR: 100000,
        proposedSalaryEUR: 125000
      }),
      matches: {
        employees: ["E001"],
        companies: ["C001"]
      }
    });

    expect(result.finalDecision).toBe("blocked");
    expect(result.decisionReason).toContain("requires approval mention");
  });

  it("allows supported requests when deterministic rules pass", () => {
    const result = evaluateDeterministicPolicy({
      extraction: createExtraction(),
      matches: {
        employees: [],
        companies: ["C001"]
      }
    });

    expect(result.finalDecision).toBe("allowed");
    expect(result.decisionReason).toBe("Allowed by deterministic backend governance rules.");
  });
});
