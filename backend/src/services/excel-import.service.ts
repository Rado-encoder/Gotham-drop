import { existsSync } from "node:fs";
import path from "node:path";

import * as XLSX from "xlsx";

import { env } from "../config/env";
import { CompanyModel, EmployeeModel, UserModel } from "../models";
import {
  normalizeDate,
  normalizeEmail,
  normalizeNonNegativeInteger,
  normalizeOptionalString,
  normalizeRequiredString,
  normalizeSalary
} from "../utils/import-normalizers";
import {
  companyImportSchema,
  employeeImportSchema,
  seededUserSchema,
  type CompanyImportRecord,
  type EmployeeImportRecord
} from "../validators/import.validators";

const COMPANIES_SHEET_NAME = "Companies";
const EMPLOYEES_SHEET_NAME = "Employees";

const REQUIRED_COMPANY_COLUMNS = ["CompanyID", "CompanyName"] as const;
const REQUIRED_EMPLOYEE_COLUMNS = ["EmployeeID", "CompanyID", "FullName"] as const;

const DEFAULT_WORKBOOK_LOCATIONS = [
  path.resolve(process.cwd(), "data/seed/dummy_companies_employees.xlsx"),
  path.resolve(process.cwd(), "../data/seed/dummy_companies_employees.xlsx"),
  "/app/data/seed/dummy_companies_employees.xlsx"
];

const DEMO_USERS = [
  {
    userId: "u-analyst-1",
    displayName: "Analyst One",
    role: "user",
    dailyRequestLimit: env.MAX_DAILY_REQUESTS_DEFAULT,
    active: true
  },
  {
    userId: "u-analyst-2",
    displayName: "Analyst Two",
    role: "user",
    dailyRequestLimit: env.MAX_DAILY_REQUESTS_DEFAULT,
    active: true
  },
  {
    userId: "u-admin-1",
    displayName: "Admin One",
    role: "admin",
    dailyRequestLimit: 100,
    active: true
  }
] as const;

type SheetRow = Record<string, unknown>;

export type ExcelImportSummary = {
  workbookPath: string;
  sheets: {
    companies: number;
    employees: number;
  };
  companies: {
    matched: number;
    modified: number;
    upserted: number;
  };
  employees: {
    matched: number;
    modified: number;
    upserted: number;
  };
  users: {
    matched: number;
    modified: number;
    upserted: number;
  };
};

const resolveWorkbookPath = (candidatePath?: string): string => {
  const locations = candidatePath
    ? [path.resolve(candidatePath), ...DEFAULT_WORKBOOK_LOCATIONS]
    : DEFAULT_WORKBOOK_LOCATIONS;

  const resolvedPath = locations.find((location) => existsSync(location));

  if (!resolvedPath) {
    throw new Error(
      `Workbook not found. Checked: ${locations.join(", ")}`
    );
  }

  return resolvedPath;
};

const getSheetRows = (workbook: XLSX.WorkBook, sheetName: string): SheetRow[] => {
  const sheet = workbook.Sheets[sheetName];

  if (!sheet) {
    throw new Error(`Workbook is missing required sheet "${sheetName}"`);
  }

  const rows = XLSX.utils.sheet_to_json<SheetRow>(sheet, {
    defval: null,
    raw: true
  });

  if (rows.length === 0) {
    throw new Error(`Sheet "${sheetName}" is empty`);
  }

  return rows;
};

const validateRequiredColumns = (
  sheetName: string,
  rows: SheetRow[],
  requiredColumns: readonly string[]
) => {
  const columns = new Set(Object.keys(rows[0] ?? {}));
  const missingColumns = requiredColumns.filter((columnName) => !columns.has(columnName));

  if (missingColumns.length > 0) {
    throw new Error(`Sheet "${sheetName}" is missing required columns: ${missingColumns.join(", ")}`);
  }
};

const validateUniqueIds = (records: Array<{ id: string }>, recordLabel: string) => {
  const seen = new Set<string>();

  for (const record of records) {
    if (seen.has(record.id)) {
      throw new Error(`Duplicate ${recordLabel} "${record.id}" found in workbook`);
    }

    seen.add(record.id);
  }
};

const normalizeCompanyRows = (rows: SheetRow[]): CompanyImportRecord[] => {
  const normalizedRows = rows.map((row, index) =>
    companyImportSchema.parse({
      companyId: normalizeRequiredString(row.CompanyID, `Companies row ${index + 2} CompanyID`),
      companyName: normalizeRequiredString(row.CompanyName, `Companies row ${index + 2} CompanyName`),
      industry: normalizeOptionalString(row.Industry),
      country: normalizeOptionalString(row.Country),
      currentHeadcount: normalizeNonNegativeInteger(row.CurrentHeadcount)
    })
  );

  validateUniqueIds(
    normalizedRows.map((company) => ({ id: company.companyId })),
    "companyId"
  );

  return normalizedRows;
};

const normalizeEmployeeRows = (
  rows: SheetRow[],
  validCompanyIds: Set<string>
): EmployeeImportRecord[] => {
  const normalizedRows = rows.map((row, index) =>
    employeeImportSchema.parse({
      employeeId: normalizeRequiredString(row.EmployeeID, `Employees row ${index + 2} EmployeeID`),
      companyId: normalizeRequiredString(row.CompanyID, `Employees row ${index + 2} CompanyID`),
      fullName: normalizeRequiredString(row.FullName, `Employees row ${index + 2} FullName`),
      role: normalizeOptionalString(row.Role),
      department: normalizeOptionalString(row.Department),
      startDate: normalizeDate(row.StartDate),
      annualSalaryEUR: normalizeSalary(row.AnnualSalaryEUR),
      workEmail: normalizeEmail(row.WorkEmail)
    })
  );

  validateUniqueIds(
    normalizedRows.map((employee) => ({ id: employee.employeeId })),
    "employeeId"
  );

  const unknownCompanyIds = Array.from(
    new Set(
      normalizedRows
        .map((employee) => employee.companyId)
        .filter((companyId) => !validCompanyIds.has(companyId))
    )
  );

  if (unknownCompanyIds.length > 0) {
    throw new Error(
      `Employees sheet references unknown CompanyID values: ${unknownCompanyIds.join(", ")}`
    );
  }

  return normalizedRows;
};

const getBulkWriteSummary = (result: {
  matchedCount?: number;
  modifiedCount?: number;
  upsertedCount?: number;
}) => ({
  matched: result.matchedCount ?? 0,
  modified: result.modifiedCount ?? 0,
  upserted: result.upsertedCount ?? 0
});

export const importWorkbook = async (candidatePath?: string): Promise<ExcelImportSummary> => {
  const workbookPath = resolveWorkbookPath(candidatePath);
  const workbook = XLSX.readFile(workbookPath, {
    raw: true,
    cellDates: true
  });

  const companyRows = getSheetRows(workbook, COMPANIES_SHEET_NAME);
  const employeeRows = getSheetRows(workbook, EMPLOYEES_SHEET_NAME);

  validateRequiredColumns(COMPANIES_SHEET_NAME, companyRows, REQUIRED_COMPANY_COLUMNS);
  validateRequiredColumns(EMPLOYEES_SHEET_NAME, employeeRows, REQUIRED_EMPLOYEE_COLUMNS);

  const companies = normalizeCompanyRows(companyRows);
  const companyIds = new Set(companies.map((company) => company.companyId));
  const employees = normalizeEmployeeRows(employeeRows, companyIds);
  const demoUsers = DEMO_USERS.map((user) => seededUserSchema.parse(user));

  const companyResult = await CompanyModel.bulkWrite(
    companies.map((company) => ({
      updateOne: {
        filter: { companyId: company.companyId },
        update: { $set: company },
        upsert: true
      }
    }))
  );

  const employeeResult = await EmployeeModel.bulkWrite(
    employees.map((employee) => ({
      updateOne: {
        filter: { employeeId: employee.employeeId },
        update: { $set: employee },
        upsert: true
      }
    }))
  );

  const userResult = await UserModel.bulkWrite(
    demoUsers.map((user) => ({
      updateOne: {
        filter: { userId: user.userId },
        update: { $set: user },
        upsert: true
      }
    }))
  );

  return {
    workbookPath,
    sheets: {
      companies: companies.length,
      employees: employees.length
    },
    companies: getBulkWriteSummary(companyResult),
    employees: getBulkWriteSummary(employeeResult),
    users: getBulkWriteSummary(userResult)
  };
};
