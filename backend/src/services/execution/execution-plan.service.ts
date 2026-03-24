import { CompanyModel, EmployeeModel, type RequestType } from "../../models";
import type { StructuredExtraction } from "../../validators/ai.validators";

type SupportedEntityType = "employee" | "company";

export type ExecutionFieldChange = {
  field: string;
  before: string | number | boolean | null;
  after: string | number | boolean | null;
};

export type ExecutionOperation = {
  entityType: SupportedEntityType;
  entityId: string | null;
  action:
    | "update_salary"
    | "update_bonus"
    | "create_employee"
    | "update_role"
    | "update_department"
    | "update_employee_name"
    | "update_email"
    | "update_start_date"
    | "transfer_company"
    | "terminate_employee"
    | "convert_to_contractor"
    | "adjust_company_headcount";
  title: string;
  changes: ExecutionFieldChange[];
};

export type ExecutionPreview = {
  summary: string;
  operations: ExecutionOperation[];
};

type EntityMatches = {
  employees: string[];
  companies: string[];
};

export class ExecutionPlanningError extends Error {
  readonly code = "EXECUTION_PLAN_INVALID";

  constructor(message: string) {
    super(message);
    this.name = "ExecutionPlanningError";
  }
}

const formatDateForSummary = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : "immediately");

const formatCurrency = (value: number | null) =>
  value === null ? "n/a" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);

const parseNullableDate = (value: string | null) => {
  if (!value) {
    return null;
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new ExecutionPlanningError("The request is missing a valid effective date for safe execution.");
  }

  return parsedDate;
};

const requireTrimmedValue = (value: string | null | undefined, message: string) => {
  const trimmedValue = value?.trim() ?? null;

  if (!trimmedValue) {
    throw new ExecutionPlanningError(message);
  }

  return trimmedValue;
};

const extractTargetRole = (requestedAction: string): string | null => {
  const normalizedAction = requestedAction.trim();
  const patterns = [
    /\brole\s+(?:to|as)\s+(.+)$/i,
    /\bpromote\s+.+?\s+to\s+(.+)$/i,
    /\bchange\s+.+?\s+to\s+(.+)$/i,
    /\bmove\s+.+?\s+to\s+(.+)$/i,
    /\bbecome\s+(.+)$/i
  ];

  for (const pattern of patterns) {
    const match = normalizedAction.match(pattern);

    if (match?.[1]?.trim()) {
      return match[1].trim().replace(/\.$/, "");
    }
  }

  return null;
};

const getSingleMatchedEmployee = async (matches: EntityMatches) => {
  const employeeId = matches.employees[0];

  if (!employeeId) {
    throw new ExecutionPlanningError("This request cannot be executed because no employee match is available.");
  }

  const employee = await EmployeeModel.findOne({ employeeId }).lean();

  if (!employee) {
    throw new ExecutionPlanningError("The matched employee record was not found.");
  }

  return employee;
};

const getSingleMatchedCompany = async (matches: EntityMatches, fallbackCompanyId?: string | null) => {
  const companyId = matches.companies[0] ?? fallbackCompanyId ?? null;

  if (!companyId) {
    throw new ExecutionPlanningError("This request cannot be executed because no company match is available.");
  }

  const company = await CompanyModel.findOne({ companyId }).lean();

  if (!company) {
    throw new ExecutionPlanningError("The matched company record was not found.");
  }

  return company;
};

const getCompanyByExactName = async (companyName: string | null) => {
  const normalizedCompanyName = companyName?.trim() ?? null;

  if (!normalizedCompanyName) {
    throw new ExecutionPlanningError("This request is missing the destination company required to apply changes.");
  }

  const company = await CompanyModel.findOne({ companyName: normalizedCompanyName }).lean();

  if (!company) {
    throw new ExecutionPlanningError("The destination company record was not found.");
  }

  return company;
};

const buildCompanyHeadcountOperation = (
  companyId: string,
  companyName: string,
  currentHeadcount: number | null,
  delta: number
): ExecutionOperation | null => {
  if (currentHeadcount === null) {
    return null;
  }

  const nextHeadcount = Math.max(0, currentHeadcount + delta);

  return {
    entityType: "company",
    entityId: companyId,
    action: "adjust_company_headcount",
    title: `Adjust ${companyName} headcount`,
    changes: [
      {
        field: "currentHeadcount",
        before: currentHeadcount,
        after: nextHeadcount
      }
    ]
  };
};

const getNextEmployeeId = async () => {
  const latestEmployees = await EmployeeModel.find({}, { employeeId: 1, _id: 0 })
    .sort({ employeeId: -1 })
    .limit(50)
    .lean();

  const maxEmployeeNumber = latestEmployees.reduce((maxValue, employee) => {
    const match = employee.employeeId.match(/^E(\d+)$/i);
    const candidate = match ? Number.parseInt(match[1], 10) : 0;
    return Number.isFinite(candidate) ? Math.max(maxValue, candidate) : maxValue;
  }, 0);

  return `E${String(maxEmployeeNumber + 1).padStart(4, "0")}`;
};

const buildSalaryExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const company = await getSingleMatchedCompany(matches, employee.companyId);
  const targetSalary = extraction.proposedSalaryEUR;
  const effectiveDate = parseNullableDate(extraction.effectiveDate);

  if (targetSalary === null) {
    throw new ExecutionPlanningError("This salary request is missing the target salary required to apply changes.");
  }

  return {
    summary: `Update annual salary for ${employee.fullName} at ${company.companyName} from EUR ${formatCurrency(employee.annualSalaryEUR ?? null)} to EUR ${formatCurrency(targetSalary)} effective ${formatDateForSummary(effectiveDate)}.`,
    operations: [
      {
        entityType: "employee",
        entityId: employee.employeeId,
        action: "update_salary",
        title: `Update salary for ${employee.fullName}`,
        changes: [
          {
            field: "annualSalaryEUR",
            before: employee.annualSalaryEUR ?? null,
            after: targetSalary
          },
          {
            field: "lastCompensationEffectiveDate",
            before: employee.lastCompensationEffectiveDate
              ? employee.lastCompensationEffectiveDate.toISOString()
              : null,
            after: effectiveDate ? effectiveDate.toISOString() : null
          }
        ]
      }
    ]
  };
};

const buildBonusExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const company = await getSingleMatchedCompany(matches, employee.companyId);
  const targetBonus = extraction.proposedBonusEUR;
  const effectiveDate = parseNullableDate(extraction.effectiveDate);

  if (targetBonus === null) {
    throw new ExecutionPlanningError("This bonus request is missing the bonus amount required to apply changes.");
  }

  return {
    summary: `Record a bonus for ${employee.fullName} at ${company.companyName} for EUR ${formatCurrency(targetBonus)} effective ${formatDateForSummary(effectiveDate)}.`,
    operations: [
      {
        entityType: "employee",
        entityId: employee.employeeId,
        action: "update_bonus",
        title: `Record bonus for ${employee.fullName}`,
        changes: [
          {
            field: "lastBonusEUR",
            before: employee.lastBonusEUR ?? null,
            after: targetBonus
          },
          {
            field: "lastBonusEffectiveDate",
            before: employee.lastBonusEffectiveDate ? employee.lastBonusEffectiveDate.toISOString() : null,
            after: effectiveDate ? effectiveDate.toISOString() : null
          }
        ]
      }
    ]
  };
};

const buildNewHireExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches,
  employmentType: "employee" | "contractor"
): Promise<ExecutionPreview> => {
  const company = await getSingleMatchedCompany(matches);
  const employeeName = extraction.employeeName?.trim() ?? null;
  const effectiveDate = parseNullableDate(extraction.effectiveDate);
  const nextEmployeeId = await getNextEmployeeId();
  const annualSalaryEUR = extraction.proposedSalaryEUR ?? extraction.currentSalaryEUR ?? null;

  if (!employeeName) {
    throw new ExecutionPlanningError("This request is missing the employee name required to create a new record.");
  }

  const employeeOperation: ExecutionOperation = {
    entityType: "employee",
    entityId: nextEmployeeId,
    action: "create_employee",
    title: `Create ${employmentType} record for ${employeeName}`,
    changes: [
      { field: "employeeId", before: null, after: nextEmployeeId },
      { field: "companyId", before: null, after: company.companyId },
      { field: "fullName", before: null, after: employeeName },
      { field: "role", before: null, after: extractTargetRole(extraction.requestedAction) ?? null },
      { field: "department", before: null, after: extraction.department ?? null },
      { field: "startDate", before: null, after: effectiveDate ? effectiveDate.toISOString() : null },
      { field: "annualSalaryEUR", before: null, after: annualSalaryEUR },
      { field: "workEmail", before: null, after: extraction.employeeEmail ?? null },
      { field: "employmentStatus", before: null, after: "active" },
      { field: "employmentType", before: null, after: employmentType }
    ]
  };

  const operations = [employeeOperation];
  const companyHeadcountOperation =
    employmentType === "employee"
      ? buildCompanyHeadcountOperation(company.companyId, company.companyName, company.currentHeadcount ?? null, 1)
      : null;

  if (companyHeadcountOperation) {
    operations.push(companyHeadcountOperation);
  }

  return {
    summary: `Create a new ${employmentType} record for ${employeeName} at ${company.companyName}${annualSalaryEUR !== null ? ` with annual salary EUR ${formatCurrency(annualSalaryEUR)}` : ""} effective ${formatDateForSummary(effectiveDate)}.`,
    operations
  };
};

const buildRoleChangeExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const company = await getSingleMatchedCompany(matches, employee.companyId);
  const targetRole = extraction.targetRole?.trim() ?? extractTargetRole(extraction.requestedAction);
  const nextDepartment = extraction.targetDepartment?.trim() ?? extraction.department?.trim() ?? null;
  const changes: ExecutionFieldChange[] = [];

  if (targetRole && targetRole !== employee.role) {
    changes.push({
      field: "role",
      before: employee.role ?? null,
      after: targetRole
    });
  }

  if (nextDepartment && nextDepartment !== employee.department) {
    changes.push({
      field: "department",
      before: employee.department ?? null,
      after: nextDepartment
    });
  }

  if (changes.length === 0) {
    throw new ExecutionPlanningError("This role-change request does not contain a safe, executable target role or department change.");
  }

  return {
    summary: `Update role details for ${employee.fullName} at ${company.companyName}.`,
    operations: [
      {
        entityType: "employee",
        entityId: employee.employeeId,
        action: "update_role",
        title: `Update role details for ${employee.fullName}`,
        changes
      }
    ]
  };
};

const buildDepartmentChangeExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const company = await getSingleMatchedCompany(matches, employee.companyId);
  const targetDepartment = requireTrimmedValue(
    extraction.targetDepartment ?? extraction.department,
    "This department change request is missing the destination department."
  );

  if (targetDepartment === employee.department) {
    throw new ExecutionPlanningError("The requested department is already set on the employee record.");
  }

  return {
    summary: `Move ${employee.fullName} at ${company.companyName} to the ${targetDepartment} department.`,
    operations: [
      {
        entityType: "employee",
        entityId: employee.employeeId,
        action: "update_department",
        title: `Update department for ${employee.fullName}`,
        changes: [
          {
            field: "department",
            before: employee.department ?? null,
            after: targetDepartment
          }
        ]
      }
    ]
  };
};

const buildEmployeeNameChangeExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const company = await getSingleMatchedCompany(matches, employee.companyId);
  const targetEmployeeName = requireTrimmedValue(
    extraction.targetEmployeeName,
    "This name-change request is missing the target employee name."
  );

  if (targetEmployeeName === employee.fullName) {
    throw new ExecutionPlanningError("The requested employee name is already set on the record.");
  }

  return {
    summary: `Change the employee name for ${employee.fullName} at ${company.companyName} to ${targetEmployeeName}.`,
    operations: [
      {
        entityType: "employee",
        entityId: employee.employeeId,
        action: "update_employee_name",
        title: `Update employee name for ${employee.fullName}`,
        changes: [
          {
            field: "fullName",
            before: employee.fullName,
            after: targetEmployeeName
          }
        ]
      }
    ]
  };
};

const buildEmailChangeExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const company = await getSingleMatchedCompany(matches, employee.companyId);
  const targetWorkEmail = requireTrimmedValue(
    extraction.targetWorkEmail,
    "This email-change request is missing the target work email."
  ).toLowerCase();

  if (targetWorkEmail === (employee.workEmail ?? null)) {
    throw new ExecutionPlanningError("The requested email is already set on the employee record.");
  }

  return {
    summary: `Update the work email for ${employee.fullName} at ${company.companyName}.`,
    operations: [
      {
        entityType: "employee",
        entityId: employee.employeeId,
        action: "update_email",
        title: `Update work email for ${employee.fullName}`,
        changes: [
          {
            field: "workEmail",
            before: employee.workEmail ?? null,
            after: targetWorkEmail
          }
        ]
      }
    ]
  };
};

const buildStartDateChangeExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const company = await getSingleMatchedCompany(matches, employee.companyId);
  const targetStartDate = parseNullableDate(extraction.targetStartDate ?? extraction.effectiveDate);

  if (!targetStartDate) {
    throw new ExecutionPlanningError("This start-date change request is missing the target start date.");
  }

  const currentStartDate = employee.startDate ? employee.startDate.toISOString() : null;
  const nextStartDate = targetStartDate.toISOString();

  if (currentStartDate === nextStartDate) {
    throw new ExecutionPlanningError("The requested start date is already set on the employee record.");
  }

  return {
    summary: `Update the recorded start date for ${employee.fullName} at ${company.companyName} to ${formatDateForSummary(targetStartDate)}.`,
    operations: [
      {
        entityType: "employee",
        entityId: employee.employeeId,
        action: "update_start_date",
        title: `Update start date for ${employee.fullName}`,
        changes: [
          {
            field: "startDate",
            before: currentStartDate,
            after: nextStartDate
          }
        ]
      }
    ]
  };
};

const buildCompanyTransferExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const destinationCompany = await getCompanyByExactName(extraction.companyName);
  const sourceCompany = await CompanyModel.findOne({ companyId: employee.companyId }).lean();
  const changes: ExecutionFieldChange[] = [];

  if (destinationCompany.companyId === employee.companyId) {
    throw new ExecutionPlanningError("The destination company matches the employee's current company.");
  }

  changes.push({
    field: "companyId",
    before: employee.companyId,
    after: destinationCompany.companyId
  });

  if (extraction.targetDepartment?.trim() && extraction.targetDepartment.trim() !== employee.department) {
    changes.push({
      field: "department",
      before: employee.department ?? null,
      after: extraction.targetDepartment.trim()
    });
  }

  if (extraction.targetRole?.trim() && extraction.targetRole.trim() !== employee.role) {
    changes.push({
      field: "role",
      before: employee.role ?? null,
      after: extraction.targetRole.trim()
    });
  }

  const operations: ExecutionOperation[] = [
    {
      entityType: "employee",
      entityId: employee.employeeId,
      action: "transfer_company",
      title: `Transfer ${employee.fullName} to ${destinationCompany.companyName}`,
      changes
    }
  ];

  const sourceHeadcountOperation = sourceCompany
    ? buildCompanyHeadcountOperation(
        sourceCompany.companyId,
        sourceCompany.companyName,
        sourceCompany.currentHeadcount ?? null,
        -1
      )
    : null;
  const destinationHeadcountOperation = buildCompanyHeadcountOperation(
    destinationCompany.companyId,
    destinationCompany.companyName,
    destinationCompany.currentHeadcount ?? null,
    1
  );

  if (sourceHeadcountOperation) {
    operations.push(sourceHeadcountOperation);
  }

  if (destinationHeadcountOperation) {
    operations.push(destinationHeadcountOperation);
  }

  return {
    summary: `Transfer ${employee.fullName} from ${sourceCompany?.companyName ?? employee.companyId} to ${destinationCompany.companyName}.`,
    operations
  };
};

const buildTerminationExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  const employee = await getSingleMatchedEmployee(matches);
  const company = await getSingleMatchedCompany(matches, employee.companyId);
  const effectiveDate = parseNullableDate(extraction.effectiveDate);
  const operations: ExecutionOperation[] = [
    {
      entityType: "employee",
      entityId: employee.employeeId,
      action: "terminate_employee",
      title: `Terminate ${employee.fullName}`,
      changes: [
        {
          field: "employmentStatus",
          before: employee.employmentStatus ?? "active",
          after: "terminated"
        },
        {
          field: "endDate",
          before: employee.endDate ? employee.endDate.toISOString() : null,
          after: effectiveDate ? effectiveDate.toISOString() : null
        }
      ]
    }
  ];

  const companyHeadcountOperation = buildCompanyHeadcountOperation(
    company.companyId,
    company.companyName,
    company.currentHeadcount ?? null,
    -1
  );

  if (companyHeadcountOperation) {
    operations.push(companyHeadcountOperation);
  }

  return {
    summary: `Terminate ${employee.fullName} at ${company.companyName} effective ${formatDateForSummary(effectiveDate)}.`,
    operations
  };
};

const buildContractorExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  if (matches.employees.length > 0) {
    const employee = await getSingleMatchedEmployee(matches);
    const company = await getSingleMatchedCompany(matches, employee.companyId);
    const changes: ExecutionFieldChange[] = [
      {
        field: "employmentType",
        before: employee.employmentType ?? "employee",
        after: "contractor"
      },
      {
        field: "employmentStatus",
        before: employee.employmentStatus ?? "active",
        after: "active"
      }
    ];

    if (extraction.department && extraction.department !== employee.department) {
      changes.push({
        field: "department",
        before: employee.department ?? null,
        after: extraction.department
      });
    }

    return {
      summary: `Convert ${employee.fullName} at ${company.companyName} to contractor status.`,
      operations: [
        {
          entityType: "employee",
          entityId: employee.employeeId,
          action: "convert_to_contractor",
          title: `Convert ${employee.fullName} to contractor`,
          changes
        }
      ]
    };
  }

  return buildNewHireExecutionPreview(extraction, matches, "contractor");
};

const executionPreviewBuilders: Record<
  Exclude<RequestType, "unknown">,
  (extraction: StructuredExtraction, matches: EntityMatches) => Promise<ExecutionPreview>
> = {
  salary_adjustment: buildSalaryExecutionPreview,
  payroll_correction: buildSalaryExecutionPreview,
  bonus_request: buildBonusExecutionPreview,
  new_hire: (extraction, matches) => buildNewHireExecutionPreview(extraction, matches, "employee"),
  role_change: buildRoleChangeExecutionPreview,
  department_change: buildDepartmentChangeExecutionPreview,
  employee_name_change: buildEmployeeNameChangeExecutionPreview,
  email_change: buildEmailChangeExecutionPreview,
  start_date_change: buildStartDateChangeExecutionPreview,
  company_transfer: buildCompanyTransferExecutionPreview,
  termination: buildTerminationExecutionPreview,
  contractor_request: buildContractorExecutionPreview
};

export const buildExecutionPreview = async (
  extraction: StructuredExtraction,
  matches: EntityMatches
): Promise<ExecutionPreview> => {
  if (extraction.requestType === "unknown") {
    throw new ExecutionPlanningError("Unknown request types cannot be executed.");
  }

  return executionPreviewBuilders[extraction.requestType](extraction, matches);
};
