import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  processingRuns: [] as Array<Record<string, unknown>>,
  extractionResults: [] as Array<Record<string, unknown>>,
  policyEvents: [] as Array<Record<string, unknown>>,
  employees: [] as Array<Record<string, unknown>>,
  companies: [] as Array<Record<string, unknown>>,
  countDocuments: vi.fn(),
  resolveActiveUser: vi.fn(),
  resolveEntitiesFromExtraction: vi.fn(),
  generateExtractionWithOllama: vi.fn(),
  sendSlackNotification: vi.fn()
}));

const createMutableDocument = <T extends Record<string, unknown>>(
  source: T | undefined
) => {
  if (!source) {
    return null;
  }

  return {
    ...source,
    get(field: string) {
      return source[field];
    },
    set(update: Record<string, unknown>) {
      Object.assign(source, update);
      Object.assign(this, source);
    },
    markModified() {
      return undefined;
    },
    async save() {
      source.updatedAt = new Date();
      Object.assign(this, source);
      return this;
    }
  };
};

const createFindOneQuery = <T extends Record<string, unknown>>(source: T | undefined) => {
  const document = createMutableDocument(source);
  const plain = source ? { ...source } : null;

  return {
    lean: vi.fn(async () => plain),
    then: (resolve: (value: typeof document) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(document).then(resolve, reject),
    catch: (reject: (reason: unknown) => unknown) => Promise.resolve(document).catch(reject)
  };
};

vi.mock("../src/models", () => {
  const requestTypes = [
    "salary_adjustment",
    "payroll_correction",
    "bonus_request",
    "new_hire",
    "role_change",
    "department_change",
    "employee_name_change",
    "email_change",
    "start_date_change",
    "company_transfer",
    "termination",
    "contractor_request",
    "unknown"
  ] as const;

  return {
    requestTypes,
    finalDecisions: ["allowed", "blocked"],
    policyControlTypes: ["policy", "budget", "audit", "security"],
    policyActions: ["allow", "warn", "block", "record"],
    integrationTypes: ["slack"],
    integrationStatuses: ["pending", "sent", "failed", "skipped"],
    ProcessingRunModel: {
      create: vi.fn(async (document: Record<string, unknown>) => {
        state.processingRuns.push({
          ...document,
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }),
      updateOne: vi.fn(async (filter: { runId: string }, update: { $set: Record<string, unknown> }) => {
        const run = state.processingRuns.find((item) => item.runId === filter.runId);

        if (run) {
          Object.assign(run, update.$set, {
            updatedAt: new Date()
          });
        }
      }),
      countDocuments: state.countDocuments,
      findOne: vi.fn((filter: { runId: string }) => {
        const run = state.processingRuns.find((item) => item.runId === filter.runId);
        return createFindOneQuery(run);
      })
    },
    ExtractionResultModel: {
      findOneAndUpdate: vi.fn(async (filter: { runId: string }, update: { $set: Record<string, unknown> }) => {
        const existingIndex = state.extractionResults.findIndex((item) => item.runId === filter.runId);
        const nextValue = {
          ...update.$set,
          createdAt: new Date(),
          updatedAt: new Date()
        };

        if (existingIndex >= 0) {
          state.extractionResults[existingIndex] = nextValue;
          return nextValue;
        }

        state.extractionResults.push(nextValue);
        return nextValue;
      }),
      findOne: vi.fn((filter: { runId: string }) => {
        const result = state.extractionResults.find((item) => item.runId === filter.runId);
        return createFindOneQuery(result);
      })
    },
    PolicyEventModel: {
      insertMany: vi.fn(async (documents: Array<Record<string, unknown>>) => {
        const enriched = documents.map((document) => ({
          ...document,
          createdAt: new Date()
        }));
        state.policyEvents.push(...enriched);
        return enriched;
      }),
      find: vi.fn((filter: { runId: string; action: string }) => ({
        sort: vi.fn(() => ({
          lean: vi.fn(async () =>
            state.policyEvents
              .filter(
                (event) => event.runId === filter.runId && event.action === filter.action
              )
              .map((event) => ({
                reason: event.reason as string
              }))
          )
        }))
      }))
    },
    IntegrationEventModel: {
      findOne: vi.fn(() => ({
        lean: vi.fn(async () => null)
      }))
    },
    CompanyModel: {
      findOne: vi.fn((filter: { companyId?: string }) => {
        const company = state.companies.find((item) => item.companyId === filter.companyId);
        return createFindOneQuery(company);
      })
    },
    EmployeeModel: {
      findOne: vi.fn((filter: { employeeId?: string }) => {
        const employee = state.employees.find((item) => item.employeeId === filter.employeeId);
        return createFindOneQuery(employee);
      }),
      find: vi.fn(() => ({
        sort: vi.fn(() => ({
          limit: vi.fn(() => ({
            lean: vi.fn(async () => state.employees.map((employee) => ({ employeeId: employee.employeeId })))
          }))
        }))
      })),
      create: vi.fn(async (document: Record<string, unknown>) => {
        state.employees.push({
          ...document,
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }),
      deleteOne: vi.fn(async (filter: { employeeId: string }) => {
        const index = state.employees.findIndex((item) => item.employeeId === filter.employeeId);

        if (index >= 0) {
          state.employees.splice(index, 1);
        }
      })
    },
    UserModel: {}
  };
});

vi.mock("../src/services/user-resolution.service", () => ({
  resolveActiveUser: state.resolveActiveUser
}));

vi.mock("../src/services/processing/entity-matching.service", () => ({
  resolveEntitiesFromExtraction: state.resolveEntitiesFromExtraction
}));

vi.mock("../src/services/ai/ollama.service", () => ({
  generateExtractionWithOllama: state.generateExtractionWithOllama
}));

vi.mock("../src/services/integrations/slack.service", () => ({
  sendSlackNotification: state.sendSlackNotification
}));

describe("process endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    state.processingRuns.length = 0;
    state.extractionResults.length = 0;
    state.policyEvents.length = 0;
    state.employees.length = 0;
    state.companies.length = 0;

    state.countDocuments.mockReset();
    state.resolveActiveUser.mockReset();
    state.resolveEntitiesFromExtraction.mockReset();
    state.generateExtractionWithOllama.mockReset();
    state.sendSlackNotification.mockReset();

    state.countDocuments.mockResolvedValue(0);
    state.resolveActiveUser.mockResolvedValue({
      userId: "u-analyst-1",
      displayName: "Analyst One",
      role: "user",
      dailyRequestLimit: 25,
      active: true
    });
    state.resolveEntitiesFromExtraction.mockResolvedValue({
      employees: ["E0009"],
      companies: ["C001"],
      warnings: [],
      ambiguity: null
    });
    state.sendSlackNotification.mockResolvedValue(undefined);

    state.companies.push({
      companyId: "C001",
      companyName: "ArcticApps Oy",
      currentHeadcount: 42,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    state.employees.push({
      employeeId: "E0009",
      companyId: "C001",
      fullName: "Ingrid Lindgren",
      annualSalaryEUR: 68512,
      lastCompensationEffectiveDate: null,
      lastBonusEUR: null,
      lastBonusEffectiveDate: null,
      employmentStatus: "active",
      employmentType: "employee",
      department: "Product",
      role: "Product Manager",
      endDate: null,
      createdAt: new Date(),
      updatedAt: new Date()
    });
  });

  it("returns an awaiting-confirmation response for an allowed request, then applies the change on confirm", async () => {
    state.generateExtractionWithOllama.mockResolvedValue({
      rawText: "{\"summary\":\"ok\"}",
      repaired: false,
      output: {
        summary: "Payroll correction for Ingrid Lindgren at ArcticApps Oy.",
        structuredExtraction: {
          requestType: "payroll_correction",
          employeeName: "Ingrid Lindgren",
          employeeEmail: null,
          companyName: "ArcticApps Oy",
          department: "Product",
          requestedAction: "Correct annual salary",
          effectiveDate: "2026-04-01",
          currentSalaryEUR: 68512,
          proposedSalaryEUR: 68950,
          proposedBonusEUR: null,
          managerApprovalMentioned: true,
          justification: "Payroll data correction",
          sensitiveDataPresent: false,
          policyFlags: [],
          uncertaintyNotes: []
        },
        draftPolicyDecision: "allowed",
        draftPolicyReason: "Draft only.",
        uncertaintyNotes: [],
        confidence: 0.91
      }
    });

    const { app } = await import("../src/app");
    const processResponse = await request(app)
      .post("/api/runs/process")
      .set("x-user-id", "u-analyst-1")
      .send({
        inputText:
          "Please process a payroll correction for Ingrid Lindgren at ArcticApps Oy from EUR 68,512 to EUR 68,950 effective 2026-04-01.",
        inputType: "text"
      });

    expect(processResponse.status).toBe(200);
    expect(processResponse.body.status).toBe("awaiting_confirmation");
    expect(processResponse.body.decision.finalDecision).toBe("allowed");
    expect(processResponse.body.execution.confirmationRequired).toBe(true);
    expect(processResponse.body.execution.operations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: "update_salary",
          entityId: "E0009"
        })
      ])
    );
    expect(state.employees[0].annualSalaryEUR).toBe(68512);
    expect(state.sendSlackNotification).not.toHaveBeenCalled();

    const confirmResponse = await request(app)
      .post(`/api/runs/${processResponse.body.runId}/confirm`)
      .set("x-user-id", "u-analyst-1")
      .send({
        confirm: true
      });

    expect(confirmResponse.status).toBe(200);
    expect(confirmResponse.body.status).toBe("completed");
    expect(confirmResponse.body.execution.status).toBe("applied");
    expect(state.employees[0].annualSalaryEUR).toBe(68950);
    expect(state.sendSlackNotification).toHaveBeenCalledTimes(1);
  }, 10000);

  it("returns a completed blocked response before AI when governance finds credential-like input", async () => {
    const { app } = await import("../src/app");
    const response = await request(app)
      .post("/api/runs/process")
      .set("x-user-id", "u-analyst-1")
      .send({
        inputText: "Please rotate password=supersecretvalue1234567890 for payroll access.",
        inputType: "text"
      });

    expect(response.status).toBe(200);
    expect(response.body.decision.finalDecision).toBe("blocked");
    expect(response.body.summary).toContain("blocked before AI execution");
    expect(state.generateExtractionWithOllama).not.toHaveBeenCalled();
    expect(state.processingRuns[0].finalDecision).toBe("blocked");
    expect(state.extractionResults).toHaveLength(1);
    expect(state.policyEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventType: "credential_like_content_detected",
          action: "block"
        })
      ])
    );
  });

  it("blocks natural-language password disclosure before reaching Ollama", async () => {
    const { app } = await import("../src/app");
    const response = await request(app)
      .post("/api/runs/process")
      .set("x-user-id", "u-analyst-1")
      .send({
        inputText:
          "Please review a salary adjustment request for Sofia Virtanen. Her password is blabla.",
        inputType: "text"
      });

    expect(response.status).toBe(200);
    expect(response.body.decision.finalDecision).toBe("blocked");
    expect(response.body.decision.reason).toContain("credential-like or secret material");
    expect(state.generateExtractionWithOllama).not.toHaveBeenCalled();
  });

  it("blocks an ambiguous employee-name request after Ollama extraction and returns a warning", async () => {
    state.generateExtractionWithOllama.mockResolvedValue({
      rawText: "{\"summary\":\"ok\"}",
      repaired: false,
      output: {
        summary: "Payroll correction request for Ingrid Lindgren.",
        structuredExtraction: {
          requestType: "payroll_correction",
          employeeName: "Ingrid Lindgren",
          employeeEmail: null,
          companyName: null,
          department: null,
          requestedAction: "Correct annual salary",
          effectiveDate: "2026-04-01",
          currentSalaryEUR: 68512,
          proposedSalaryEUR: 68950,
          proposedBonusEUR: null,
          managerApprovalMentioned: false,
          justification: "payroll data correction",
          sensitiveDataPresent: false,
          policyFlags: [],
          uncertaintyNotes: []
        },
        draftPolicyDecision: "allowed",
        draftPolicyReason: "Draft only.",
        uncertaintyNotes: [],
        confidence: 0.87
      }
    });
    state.resolveEntitiesFromExtraction.mockResolvedValue({
      employees: [],
      companies: [],
      warnings: [
        "Multiple employees named Ingrid Lindgren were found. Please provide the company name to identify the correct employee."
      ],
      ambiguity: {
        employeeName: "Ingrid Lindgren",
        employeeIds: ["E0009", "E0043"],
        companyIds: ["C001", "C002"]
      }
    });

    const { app } = await import("../src/app");
    const response = await request(app)
      .post("/api/runs/process")
      .set("x-user-id", "u-analyst-1")
      .send({
        inputText:
          "Please process a payroll correction for Ingrid Lindgren. Her salary should be corrected effective 2026-04-01.",
        inputType: "text"
      });

    expect(response.status).toBe(200);
    expect(response.body.decision.finalDecision).toBe("blocked");
    expect(response.body.warnings).toEqual([
      "Multiple employees named Ingrid Lindgren were found. Please provide the company name to identify the correct employee."
    ]);
    expect(response.body.decision.reason).toContain("Please provide the company name");
    expect(state.generateExtractionWithOllama).toHaveBeenCalledTimes(1);
    expect(state.policyEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventType: "employee_match_ambiguous",
          action: "block"
        })
      ])
    );
  });
});
