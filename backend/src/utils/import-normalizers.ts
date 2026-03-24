const ISO_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const normalizeOptionalString = (value: unknown): string | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim();
  return normalized.length > 0 ? normalized : null;
};

export const normalizeRequiredString = (value: unknown, fieldName: string): string => {
  const normalized = normalizeOptionalString(value);

  if (!normalized) {
    throw new Error(`${fieldName} is required`);
  }

  return normalized;
};

export const normalizeEmail = (value: unknown): string | null => {
  const normalized = normalizeOptionalString(value);
  return normalized ? normalized.toLowerCase() : null;
};

export const normalizeNonNegativeInteger = (value: unknown): number | null => {
  const normalized = normalizeOptionalString(value);

  if (normalized === null) {
    return null;
  }

  const parsed = Number(normalized);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Expected a non-negative integer, received "${normalized}"`);
  }

  return Math.trunc(parsed);
};

export const normalizeSalary = (value: unknown): number | null => {
  const normalized = normalizeOptionalString(value);

  if (normalized === null) {
    return null;
  }

  const parsed = Number(normalized);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Expected a non-negative salary, received "${normalized}"`);
  }

  return Math.round(parsed * 100) / 100;
};

export const normalizeDate = (value: unknown): Date | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new Error("Invalid date value");
    }

    return value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`Invalid Excel date serial "${value}"`);
    }

    return new Date(EXCEL_EPOCH_UTC_MS + Math.round(value * MS_PER_DAY));
  }

  const normalized = normalizeOptionalString(value);

  if (normalized === null) {
    return null;
  }

  const parsed = ISO_DATE_ONLY_PATTERN.test(normalized)
    ? new Date(`${normalized}T00:00:00.000Z`)
    : new Date(normalized);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date "${normalized}"`);
  }

  return parsed;
};
