import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  employees: [] as Array<Record<string, unknown>>,
  companies: [] as Array<Record<string, unknown>>
}));

const createLeanQuery = (value: Record<string, unknown> | null) => ({
  lean: vi.fn(async () => value)
});

vi.mock("../src/models", () => ({
  CompanyModel: {
    findOne: vi.fn((filter: { companyId?: string; companyName?: string }) => {
      const company =
        state.companies.find((item) =>
          filter.companyId ? item.companyId === filter.companyId : item.companyName === filter.companyName
        ) ?? null;

      return createLeanQuery(company);
    })
  },
  EmployeeModel: {
    findOne: vi.fn((filter: { employeeId?: string }) => {
      const employee = state.employees.find((item) => item.employeeId === filter.employeeId) ?? null;
      return createLeanQuery(employee);
    }),
    find: vi.fn(() => ({
      sort: vi.fn(() => ({
        limit: vi.fn(() => ({
          lean: vi.fn(async () => state.employees.map((employee) => ({ employeeId: employee.employeeId })))
        }))
      }))
    }))
  },
  requestTypes: [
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
  ]
}));

import { buildExecutionPreview } from "../src/services/execution/execution-plan.service";
import type { StructuredExtraction } from "../src/validators/ai.validators";

const createExtraction = (overrides: Partial<StructuredExtraction>): StructuredExtraction => ({
  requestType: "department_change",
  employeeName: "Ingrid Lindgren",
  employeeEmail: null,
  companyName: "ArcticApps Oy",
  department: "Product",
  targetEmployeeName: null,
  targetRole: null,
  targetDepartment: null,
  targetWorkEmail: null,
  targetStartDate: null,
  requestedAction: "change department",
  effectiveDate: "2026-04-01",
  currentSalaryEUR: null,
  proposedSalaryEUR: null,
  proposedBonusEUR: null,
  managerApprovalMentioned: true,
  justification: "Operational update",
  sensitiveDataPresent: false,
  policyFlags: [],
  uncertaintyNotes: [],
  ...overrides
});

describe("execution plan service", () => {
  beforeEach(() => {
    state.employees.length = 0;
    state.companies.length = 0;

    state.companies.push(
      {
        companyId: "C001",
        companyName: "ArcticApps Oy",
        currentHeadcount: 42
      },
      {
        companyId: "C002",
        companyName: "Northstar Labs",
        currentHeadcount: 18
      }
    );

    state.employees.push({
      employeeId: "E0009",
      companyId: "C001",
      fullName: "Ingrid Lindgren",
      role: "Product Manager",
      department: "Product",
      startDate: new Date("2024-01-15T00:00:00.000Z"),
      annualSalaryEUR: 68512,
      lastCompensationEffectiveDate: null,
      lastBonusEUR: null,
      lastBonusEffectiveDate: null,
      employmentStatus: "active",
      employmentType: "employee",
      endDate: null,
      workEmail: "ingrid.lindgren@example.com"
    });
  });

  it("builds a department change execution plan", async () => {
    const preview = await buildExecutionPreview(
      createExtraction({
        requestType: "department_change",
        targetDepartment: "People Operations"
      }),
      {
        employees: ["E0009"],
        companies: ["C001"]
      }
    );

    expect(preview.summary).toContain("People Operations");
    expect(preview.operations).toEqual([
      expect.objectContaining({
        action: "update_department",
        entityId: "E0009",
        changes: [
          expect.objectContaining({
            field: "department",
            before: "Product",
            after: "People Operations"
          })
        ]
      })
    ]);
  });

  it("builds an employee name change execution plan", async () => {
    const preview = await buildExecutionPreview(
      createExtraction({
        requestType: "employee_name_change",
        targetEmployeeName: "Ingrid Salonen"
      }),
      {
        employees: ["E0009"],
        companies: ["C001"]
      }
    );

    expect(preview.operations[0]).toEqual(
      expect.objectContaining({
        action: "update_employee_name",
        changes: [
          expect.objectContaining({
            field: "fullName",
            before: "Ingrid Lindgren",
            after: "Ingrid Salonen"
          })
        ]
      })
    );
  });

  it("builds a company transfer execution plan with headcount updates", async () => {
    const preview = await buildExecutionPreview(
      createExtraction({
        requestType: "company_transfer",
        companyName: "Northstar Labs",
        targetDepartment: "Platform"
      }),
      {
        employees: ["E0009"],
        companies: ["C001", "C002"]
      }
    );

    expect(preview.operations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: "transfer_company",
          changes: expect.arrayContaining([
            expect.objectContaining({
              field: "companyId",
              before: "C001",
              after: "C002"
            }),
            expect.objectContaining({
              field: "department",
              before: "Product",
              after: "Platform"
            })
          ])
        }),
        expect.objectContaining({
          entityType: "company",
          entityId: "C001",
          action: "adjust_company_headcount"
        }),
        expect.objectContaining({
          entityType: "company",
          entityId: "C002",
          action: "adjust_company_headcount"
        })
      ])
    );
  });
});
