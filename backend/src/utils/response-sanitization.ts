import { redactText, redactValue } from "./redaction";

const RESPONSE_MAX_STRING_LENGTH = 500;

export const sanitizeClientText = (value: string | null | undefined): string | null => {
  if (value === null || value === undefined) {
    return null;
  }

  return redactText(value).slice(0, RESPONSE_MAX_STRING_LENGTH);
};

export const sanitizeClientValue = <T>(value: T): T =>
  redactValue(value, {
    maxStringLength: RESPONSE_MAX_STRING_LENGTH
  }) as T;

export const sanitizeClientTextList = (values: string[]): string[] =>
  values.map((value) => sanitizeClientText(value) ?? "");

type SanitizableScalar = string | number | boolean | null;

export const sanitizeExecutionOperations = <
  T extends Array<{
    entityType: "employee" | "company";
    entityId: string | null;
    action: string;
    title: string;
    changes: Array<{
      field: string;
      before: SanitizableScalar;
      after: SanitizableScalar;
    }>;
  }>
>(
  operations: T
): T =>
  operations.map((operation) => ({
    entityType: operation.entityType,
    entityId: sanitizeClientText(operation.entityId),
    action: sanitizeClientText(operation.action) ?? operation.action,
    title: sanitizeClientText(operation.title) ?? operation.title,
    changes: operation.changes.map((change) => ({
      field: change.field,
      before: typeof change.before === "string" ? sanitizeClientText(change.before) : change.before,
      after: typeof change.after === "string" ? sanitizeClientText(change.after) : change.after
    }))
  })) as T;
