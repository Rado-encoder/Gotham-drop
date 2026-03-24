const EMAIL_PATTERN = /\b([a-z0-9._%+-]+)@([a-z0-9.-]+\.[a-z]{2,})\b/gi;
const BEARER_TOKEN_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*\b/gi;
const SLACK_WEBHOOK_PATTERN = /https:\/\/hooks\.slack(?:-gov)?\.com\/services\/[A-Za-z0-9/_-]+/gi;
const GENERIC_WEBHOOK_PATTERN = /https?:\/\/[^\s"'`]*webhook[^\s"'`]*/gi;
const ASSIGNED_SECRET_PATTERN =
  /\b(password|passphrase|secret|token|api[_-]?key|access[_-]?key|webhook(?:[_-]?url)?)\b\s*[:=]\s*([^\s,;]+)/gi;
const NATURAL_LANGUAGE_SECRET_PATTERN =
  /\b(password|passphrase|secret|token|api[_-]?key|access[_-]?key|webhook(?:[_-]?url)?)\b\s+(?:is|was|are|were)\s+([^\s,;]{4,})/gi;
const PREFXIED_TOKEN_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/gi,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g
] as const;
const LONG_SECRET_PATTERN =
  /\b[A-Za-z0-9+/_=-]{24,}\b/g;
const SECRET_KEY_PATTERN =
  /(^|\.)(password|passphrase|secret|token|api[_-]?key|authorization|webhook(?:[_-]?url)?|access[_-]?key)$/i;
const RAW_TEXT_KEY_PATTERN =
  /(^|\.)(inputText|rawInput|rawText|requestText|prompt|fullText|input)$/i;
const CREDENTIAL_SIGNAL_PATTERNS = [
  { label: "bearer_token", pattern: BEARER_TOKEN_PATTERN },
  { label: "slack_webhook", pattern: SLACK_WEBHOOK_PATTERN },
  { label: "generic_webhook", pattern: GENERIC_WEBHOOK_PATTERN },
  { label: "assigned_secret", pattern: ASSIGNED_SECRET_PATTERN },
  { label: "natural_language_secret", pattern: NATURAL_LANGUAGE_SECRET_PATTERN },
  ...PREFXIED_TOKEN_PATTERNS.map((pattern, index) => ({
    label: `prefixed_token_${index + 1}`,
    pattern
  })),
  { label: "long_secret", pattern: LONG_SECRET_PATTERN }
] as const;

const truncate = (value: string, maxLength: number): string =>
  value.length <= maxLength ? value : `${value.slice(0, maxLength)}...`;

const maskEmail = (email: string): string => {
  const [localPart, domain] = email.split("@");
  const [domainName, ...suffixParts] = domain.split(".");
  const localPreview =
    localPart.length <= 2 ? `${localPart[0] ?? "*"}***` : `${localPart[0]}***${localPart.at(-1)}`;
  const domainPreview =
    domainName.length <= 2 ? `${domainName[0] ?? "*"}***` : `${domainName[0]}***${domainName.at(-1)}`;

  return `${localPreview}@${domainPreview}.${suffixParts.join(".")}`;
};

export const redactText = (value: string): string => {
  let redacted = value.replace(EMAIL_PATTERN, (match) => maskEmail(match));
  redacted = redacted.replace(BEARER_TOKEN_PATTERN, "Bearer [REDACTED_TOKEN]");
  redacted = redacted.replace(SLACK_WEBHOOK_PATTERN, "[REDACTED_WEBHOOK_URL]");
  redacted = redacted.replace(GENERIC_WEBHOOK_PATTERN, "[REDACTED_WEBHOOK_URL]");
  redacted = redacted.replace(
    ASSIGNED_SECRET_PATTERN,
    (_match, key: string) => `${key}=[REDACTED_SECRET]`
  );
  redacted = redacted.replace(
    NATURAL_LANGUAGE_SECRET_PATTERN,
    (_match, key: string) => `${key}=[REDACTED_SECRET]`
  );

  for (const pattern of PREFXIED_TOKEN_PATTERNS) {
    redacted = redacted.replace(pattern, "[REDACTED_TOKEN]");
  }

  redacted = redacted.replace(LONG_SECRET_PATTERN, (match) => {
    const looksLikeUrl = match.startsWith("http");
    const looksNumeric = /^\d+$/.test(match);

    if (looksLikeUrl || looksNumeric) {
      return match;
    }

    return "[REDACTED_SECRET]";
  });

  return redacted;
};

export const detectCredentialLikeContent = (value: string): string[] => {
  const matches = new Set<string>();

  for (const { label, pattern } of CREDENTIAL_SIGNAL_PATTERNS) {
    const normalizedPattern = new RegExp(pattern.source, pattern.flags);

    if (normalizedPattern.test(value)) {
      matches.add(label);
    }
  }

  return Array.from(matches);
};

type RedactValueOptions = {
  keyPath?: string;
  maxStringLength?: number;
  depth?: number;
};

export const redactValue = (
  value: unknown,
  { keyPath = "", maxStringLength = 200, depth = 0 }: RedactValueOptions = {}
): unknown => {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    if (RAW_TEXT_KEY_PATTERN.test(keyPath)) {
      return `[REDACTED_RAW_TEXT length=${value.length}]`;
    }

    if (SECRET_KEY_PATTERN.test(keyPath)) {
      return "[REDACTED_SECRET]";
    }

    return truncate(redactText(value), maxStringLength);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    if (depth >= 3) {
      return `[TRUNCATED_ARRAY length=${value.length}]`;
    }

    return value.slice(0, 20).map((item, index) =>
      redactValue(item, {
        keyPath: `${keyPath}[${index}]`,
        maxStringLength,
        depth: depth + 1
      })
    );
  }

  if (typeof value === "object") {
    if (depth >= 3) {
      return "[TRUNCATED_OBJECT]";
    }

    const entries = Object.entries(value as Record<string, unknown>).slice(0, 25);

    return Object.fromEntries(
      entries.map(([key, nestedValue]) => [
        key,
        redactValue(nestedValue, {
          keyPath: keyPath ? `${keyPath}.${key}` : key,
          maxStringLength,
          depth: depth + 1
        })
      ])
    );
  }

  return String(value);
};
