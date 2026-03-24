import type { StructuredExtraction } from "../../validators/ai.validators";
import { CompanyModel, EmployeeModel, type Company, type Employee } from "../../models";
import { redactText } from "../../utils/redaction";

export type EntityResolutionResult = {
  employees: string[];
  companies: string[];
  warnings: string[];
  ambiguity: {
    employeeName: string;
    employeeIds: string[];
    companyIds: string[];
  } | null;
};

const sortIds = (values: string[]) => Array.from(new Set(values)).sort((left, right) => left.localeCompare(right));

const projectEmployee = {
  _id: 0,
  employeeId: 1,
  companyId: 1,
  fullName: 1,
  workEmail: 1
} as const;

const projectCompany = {
  _id: 0,
  companyId: 1,
  companyName: 1
} as const;

const findCompaniesByName = async (companyName: string | null): Promise<Company[]> => {
  if (!companyName) {
    return [];
  }

  return CompanyModel.find(
    {
      companyName: companyName.trim()
    },
    projectCompany
  ).lean<Company[]>();
};

const findEmployeesByEmail = async (employeeEmail: string | null): Promise<Employee[]> => {
  if (!employeeEmail) {
    return [];
  }

  return EmployeeModel.find(
    {
      workEmail: employeeEmail.trim().toLowerCase()
    },
    projectEmployee
  ).lean<Employee[]>();
};

const findEmployeesByName = async (employeeName: string | null): Promise<Employee[]> => {
  if (!employeeName) {
    return [];
  }

  return EmployeeModel.find(
    {
      fullName: employeeName.trim()
    },
    projectEmployee
  ).lean<Employee[]>();
};

export const resolveEntitiesFromExtraction = async (
  extraction: Pick<StructuredExtraction, "employeeName" | "employeeEmail" | "companyName">
): Promise<EntityResolutionResult> => {
  const [companiesByName, employeesByEmail] = await Promise.all([
    findCompaniesByName(extraction.companyName),
    findEmployeesByEmail(extraction.employeeEmail)
  ]);

  const exactCompanyIds = sortIds(companiesByName.map((company) => company.companyId));

  if (employeesByEmail.length === 1) {
    return {
      employees: [employeesByEmail[0].employeeId],
      companies: sortIds([...exactCompanyIds, employeesByEmail[0].companyId]),
      warnings: [],
      ambiguity: null
    };
  }

  if (employeesByEmail.length > 1) {
    const redactedEmail = redactText(extraction.employeeEmail ?? "unknown");

    return {
      employees: [],
      companies: exactCompanyIds,
      warnings: [
        `Multiple employees matched the extracted email ${redactedEmail}. Please provide the company name to identify the correct employee.`
      ],
      ambiguity: {
        employeeName: redactedEmail,
        employeeIds: sortIds(employeesByEmail.map((employee) => employee.employeeId)),
        companyIds: sortIds(employeesByEmail.map((employee) => employee.companyId))
      }
    };
  }

  const employeesByName = await findEmployeesByName(extraction.employeeName);

  if (employeesByName.length === 0) {
    return {
      employees: [],
      companies: exactCompanyIds,
      warnings: [],
      ambiguity: null
    };
  }

  if (employeesByName.length === 1) {
    return {
      employees: [employeesByName[0].employeeId],
      companies: sortIds([...exactCompanyIds, employeesByName[0].companyId]),
      warnings: [],
      ambiguity: null
    };
  }

  if (exactCompanyIds.length === 1) {
    const narrowedEmployees = employeesByName.filter((employee) => employee.companyId === exactCompanyIds[0]);

    if (narrowedEmployees.length === 1) {
      return {
        employees: [narrowedEmployees[0].employeeId],
        companies: exactCompanyIds,
        warnings: [],
        ambiguity: null
      };
    }
  }

  const employeeName = extraction.employeeName?.trim() ?? employeesByName[0].fullName;

  return {
    employees: [],
    companies: exactCompanyIds,
    warnings: [
      `Multiple employees named ${employeeName} were found. Please provide the company name to identify the correct employee.`
    ],
    ambiguity: {
      employeeName,
      employeeIds: sortIds(employeesByName.map((employee) => employee.employeeId)),
      companyIds: sortIds(employeesByName.map((employee) => employee.companyId))
    }
  };
};
