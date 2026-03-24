import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  employees: [] as Array<{
    employeeId: string;
    companyId: string;
    fullName: string;
    workEmail: string | null;
  }>,
  companies: [] as Array<{
    companyId: string;
    companyName: string;
  }>
}));

vi.mock("../src/models", () => ({
  EmployeeModel: {
    find: vi.fn((filter: Record<string, unknown>, _projection: unknown) => ({
      lean: vi.fn(async () =>
        state.employees.filter((employee) => {
          if (typeof filter.fullName === "string") {
            return employee.fullName === filter.fullName;
          }

          if (typeof filter.workEmail === "string") {
            return employee.workEmail === filter.workEmail;
          }

          return true;
        })
      )
    }))
  },
  CompanyModel: {
    find: vi.fn((filter: Record<string, unknown>, _projection: unknown) => ({
      lean: vi.fn(async () =>
        state.companies.filter((company) => {
          if (typeof filter.companyName === "string") {
            return company.companyName === filter.companyName;
          }

          return true;
        })
      )
    }))
  }
}));

import { resolveEntitiesFromExtraction } from "../src/services/processing/entity-matching.service";

describe("entity resolution", () => {
  beforeEach(() => {
    state.employees = [
      {
        employeeId: "E0009",
        companyId: "C001",
        fullName: "Ingrid Lindgren",
        workEmail: "ingrid.lindgren@example.com"
      },
      {
        employeeId: "E0031",
        companyId: "C001",
        fullName: "Ingrid Holm",
        workEmail: "ingrid.holm@example.com"
      },
      {
        employeeId: "E0043",
        companyId: "C999",
        fullName: "Ingrid Lindgren",
        workEmail: "ingrid.lindgren@arcticpayroll.example.com"
      },
      {
        employeeId: "E0054",
        companyId: "C999",
        fullName: "Sofia Lindgren",
        workEmail: "sofia.lindgren@example.com"
      }
    ];
    state.companies = [
      {
        companyId: "C001",
        companyName: "ArcticApps Oy"
      },
      {
        companyId: "C999",
        companyName: "Arctic Payroll Labs"
      }
    ];
  });

  it("returns the exact employee and derived company for a unique extracted employee name", async () => {
    const result = await resolveEntitiesFromExtraction({
      employeeName: "Sofia Lindgren",
      employeeEmail: null,
      companyName: null
    });

    expect(result.employees).toEqual(["E0054"]);
    expect(result.companies).toEqual(["C999"]);
    expect(result.warnings).toEqual([]);
    expect(result.ambiguity).toBeNull();
  });

  it("returns an ambiguity warning when multiple employees share the extracted exact name and no company is provided", async () => {
    const result = await resolveEntitiesFromExtraction({
      employeeName: "Ingrid Lindgren",
      employeeEmail: null,
      companyName: null
    });

    expect(result.employees).toEqual([]);
    expect(result.companies).toEqual([]);
    expect(result.warnings).toEqual([
      "Multiple employees named Ingrid Lindgren were found. Please provide the company name to identify the correct employee."
    ]);
    expect(result.ambiguity).toEqual({
      employeeName: "Ingrid Lindgren",
      employeeIds: ["E0009", "E0043"],
      companyIds: ["C001", "C999"]
    });
  });

  it("narrows duplicate employee-name matches when Ollama also extracts the exact company name", async () => {
    const result = await resolveEntitiesFromExtraction({
      employeeName: "Ingrid Lindgren",
      employeeEmail: null,
      companyName: "ArcticApps Oy"
    });

    expect(result.employees).toEqual(["E0009"]);
    expect(result.companies).toEqual(["C001"]);
    expect(result.warnings).toEqual([]);
    expect(result.ambiguity).toBeNull();
  });
});
