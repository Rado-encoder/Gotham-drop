import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import * as XLSX from "xlsx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const modelState = vi.hoisted(() => ({
  companyBulkWrite: vi.fn(),
  employeeBulkWrite: vi.fn(),
  userBulkWrite: vi.fn()
}));

vi.mock("../src/models", () => ({
  CompanyModel: {
    bulkWrite: modelState.companyBulkWrite
  },
  EmployeeModel: {
    bulkWrite: modelState.employeeBulkWrite
  },
  UserModel: {
    bulkWrite: modelState.userBulkWrite
  }
}));

import { importWorkbook } from "../src/services/excel-import.service";

const createWorkbook = async ({
  companies,
  employees,
  filePath
}: {
  companies: Array<Record<string, unknown>>;
  employees: Array<Record<string, unknown>>;
  filePath: string;
}) => {
  const workbook = XLSX.utils.book_new();
  const companiesSheet = XLSX.utils.json_to_sheet(companies);
  const employeesSheet = XLSX.utils.json_to_sheet(employees);

  XLSX.utils.book_append_sheet(workbook, companiesSheet, "Companies");
  XLSX.utils.book_append_sheet(workbook, employeesSheet, "Employees");
  XLSX.writeFile(workbook, filePath);
};

describe("excel import service", () => {
  let tempDir: string;
  let workbookPath: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "gotham-drop-import-"));
    workbookPath = path.join(tempDir, "import.xlsx");

    modelState.companyBulkWrite.mockResolvedValue({
      matchedCount: 0,
      modifiedCount: 0,
      upsertedCount: 1
    });
    modelState.employeeBulkWrite.mockResolvedValue({
      matchedCount: 0,
      modifiedCount: 0,
      upsertedCount: 1
    });
    modelState.userBulkWrite.mockResolvedValue({
      matchedCount: 0,
      modifiedCount: 0,
      upsertedCount: 3
    });
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("parses workbook sheets and upserts companies, employees, and demo users", async () => {
    await createWorkbook({
      filePath: workbookPath,
      companies: [
        {
          CompanyID: "C001",
          CompanyName: "Wayne Enterprises",
          Industry: "Technology",
          Country: "USA",
          CurrentHeadcount: 200
        }
      ],
      employees: [
        {
          EmployeeID: "E001",
          CompanyID: "C001",
          FullName: "Bruce Wayne",
          Role: "CEO",
          Department: "Executive",
          StartDate: "2024-01-15",
          AnnualSalaryEUR: 120000,
          WorkEmail: "bruce.wayne@example.com"
        }
      ]
    });

    const summary = await importWorkbook(workbookPath);

    expect(summary.sheets).toEqual({
      companies: 1,
      employees: 1
    });
    expect(summary.users.upserted).toBe(3);
    expect(modelState.companyBulkWrite).toHaveBeenCalledTimes(1);
    expect(modelState.employeeBulkWrite).toHaveBeenCalledTimes(1);
    expect(modelState.userBulkWrite).toHaveBeenCalledTimes(1);
  });

  it("fails when employee rows reference an unknown company", async () => {
    await createWorkbook({
      filePath: workbookPath,
      companies: [
        {
          CompanyID: "C001",
          CompanyName: "Wayne Enterprises"
        }
      ],
      employees: [
        {
          EmployeeID: "E001",
          CompanyID: "C999",
          FullName: "Bruce Wayne"
        }
      ]
    });

    await expect(importWorkbook(workbookPath)).rejects.toThrow(
      'Employees sheet references unknown CompanyID values: C999'
    );
    expect(modelState.companyBulkWrite).not.toHaveBeenCalled();
  });
});
