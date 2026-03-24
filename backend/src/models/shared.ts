export const userRoles = ["user", "admin"] as const;
export type UserRole = (typeof userRoles)[number];

export const requestTypes = [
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
export type RequestType = (typeof requestTypes)[number];

export const finalDecisions = ["allowed", "blocked"] as const;
export type FinalDecision = (typeof finalDecisions)[number];

export const policyControlTypes = ["policy", "budget", "audit", "security"] as const;
export type PolicyControlType = (typeof policyControlTypes)[number];

export const policyActions = ["allow", "warn", "block", "record"] as const;
export type PolicyAction = (typeof policyActions)[number];

export const integrationTypes = ["slack"] as const;
export type IntegrationType = (typeof integrationTypes)[number];

export const integrationStatuses = ["pending", "sent", "failed", "skipped"] as const;
export type IntegrationStatus = (typeof integrationStatuses)[number];

export const workflowStepStatuses = [
  "pending",
  "in_progress",
  "succeeded",
  "failed",
  "blocked",
  "awaiting_confirmation"
] as const;
export type WorkflowStepStatus = (typeof workflowStepStatuses)[number];

export const executionStatuses = ["not_started", "awaiting_confirmation", "applied", "failed"] as const;
export type ExecutionStatus = (typeof executionStatuses)[number];
