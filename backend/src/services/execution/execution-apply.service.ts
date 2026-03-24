import { CompanyModel, EmployeeModel } from "../../models";
import type { ExecutionFieldChange, ExecutionOperation, ExecutionPreview } from "./execution-plan.service";

export class ExecutionApplyError extends Error {
  readonly code = "EXECUTION_APPLY_FAILED";

  constructor(message: string) {
    super(message);
    this.name = "ExecutionApplyError";
  }
}

const coerceComparisonValue = (value: unknown) => {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return value ?? null;
};

const ensureExpectedValue = (currentValue: unknown, change: ExecutionFieldChange) => {
  if (coerceComparisonValue(currentValue) !== coerceComparisonValue(change.before)) {
    throw new ExecutionApplyError(
      `The record changed since review. Re-run the request before applying changes to ${change.field}.`
    );
  }
};

const buildUpdatePayload = (changes: ExecutionFieldChange[]) =>
  changes.reduce<Record<string, string | number | boolean | Date | null>>((payload, change) => {
    payload[change.field] =
      typeof change.after === "string" && /^\d{4}-\d{2}-\d{2}T/.test(change.after)
        ? new Date(change.after)
        : change.after;
    return payload;
  }, {});

const buildRollbackPayload = (changes: ExecutionFieldChange[]) =>
  changes.reduce<Record<string, string | number | boolean | Date | null>>((payload, change) => {
    payload[change.field] =
      typeof change.before === "string" && /^\d{4}-\d{2}-\d{2}T/.test(change.before)
        ? new Date(change.before)
        : change.before;
    return payload;
  }, {});

const applyEmployeeUpdate = async (operation: ExecutionOperation) => {
  if (!operation.entityId) {
    throw new ExecutionApplyError("Employee update operation is missing an employee identifier.");
  }

  const employee = await EmployeeModel.findOne({ employeeId: operation.entityId });

  if (!employee) {
    throw new ExecutionApplyError("Employee record was not found during execution.");
  }

  for (const change of operation.changes) {
    ensureExpectedValue(employee.get(change.field), change);
  }

  employee.set(buildUpdatePayload(operation.changes));
  await employee.save();
};

const applyCompanyUpdate = async (operation: ExecutionOperation) => {
  if (!operation.entityId) {
    throw new ExecutionApplyError("Company update operation is missing a company identifier.");
  }

  const company = await CompanyModel.findOne({ companyId: operation.entityId });

  if (!company) {
    throw new ExecutionApplyError("Company record was not found during execution.");
  }

  for (const change of operation.changes) {
    ensureExpectedValue(company.get(change.field), change);
  }

  company.set(buildUpdatePayload(operation.changes));
  await company.save();
};

const applyEmployeeCreate = async (operation: ExecutionOperation) => {
  const payload = operation.changes.reduce<Record<string, unknown>>((accumulator, change) => {
    accumulator[change.field] =
      typeof change.after === "string" && /^\d{4}-\d{2}-\d{2}T/.test(change.after)
        ? new Date(change.after)
        : change.after;
    return accumulator;
  }, {});

  if (typeof payload.employeeId !== "string" || !payload.employeeId) {
    throw new ExecutionApplyError("New employee creation is missing an employee identifier.");
  }

  const existingEmployee = await EmployeeModel.findOne({ employeeId: payload.employeeId });

  if (existingEmployee) {
    throw new ExecutionApplyError("The generated employee identifier is no longer available. Re-run the request.");
  }

  await EmployeeModel.create(payload);
};

const rollbackOperation = async (operation: ExecutionOperation) => {
  if (operation.action === "create_employee") {
    if (operation.entityId) {
      await EmployeeModel.deleteOne({ employeeId: operation.entityId });
    }

    return;
  }

  if (operation.entityType === "employee") {
    const employee = operation.entityId ? await EmployeeModel.findOne({ employeeId: operation.entityId }) : null;

    if (employee) {
      employee.set(buildRollbackPayload(operation.changes));
      await employee.save();
    }

    return;
  }

  const company = operation.entityId ? await CompanyModel.findOne({ companyId: operation.entityId }) : null;

  if (company) {
    company.set(buildRollbackPayload(operation.changes));
    await company.save();
  }
};

export const applyExecutionPreview = async (executionPreview: ExecutionPreview) => {
  const appliedOperations: ExecutionOperation[] = [];

  try {
    for (const operation of executionPreview.operations) {
      if (operation.action === "create_employee") {
        await applyEmployeeCreate(operation);
      } else if (operation.entityType === "employee") {
        await applyEmployeeUpdate(operation);
      } else {
        await applyCompanyUpdate(operation);
      }

      appliedOperations.push(operation);
    }
  } catch (error) {
    for (const operation of [...appliedOperations].reverse()) {
      try {
        await rollbackOperation(operation);
      } catch {
        // Keep the original failure as the surfaced error.
      }
    }

    throw error;
  }
};
