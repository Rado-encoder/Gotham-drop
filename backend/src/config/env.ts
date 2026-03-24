import { z } from "zod";
import { redactValue } from "../utils/redaction";

const commaSeparatedUrlsSchema = z.string().min(1).transform((value, context) => {
  const urls = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (urls.length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "At least one CORS origin must be configured"
    });

    return z.NEVER;
  }

  for (const url of urls) {
    if (!z.string().url().safeParse(url).success) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid CORS origin "${url}"`
      });
    }
  }

  return urls;
});

const bodyLimitSchema = z.string().regex(/^\d+(b|kb|mb|gb)$/i, {
  message: "REQUEST_BODY_LIMIT must look like 1mb or 512kb"
});

const slackWebhookUrlSchema = z
  .string()
  .trim()
  .url()
  .refine(
    (value) =>
      value.startsWith("https://hooks.slack.com/services/") ||
      value.startsWith("https://hooks.slack-gov.com/services/"),
    {
      message: "SLACK_WEBHOOK_URL must be an official Slack webhook URL"
    }
  );

const ollamaBaseUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => {
    const hostname = new URL(value).hostname.toLowerCase();

    return hostname === "ollama" || hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  }, {
    message: "OLLAMA_BASE_URL must target the local Ollama runtime or the Docker service host"
  });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_ORIGIN: commaSeparatedUrlsSchema.default("http://localhost:5173"),
  CORS_ORIGIN: commaSeparatedUrlsSchema.optional(),
  MONGODB_URI: z.string().min(1).default("mongodb://localhost:27017/gotham_drop"),
  OLLAMA_BASE_URL: ollamaBaseUrlSchema.default("http://localhost:11434"),
  OLLAMA_MODEL: z.string().min(1).default("llama3.2:3b"),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
  SLACK_WEBHOOK_URL: z.union([slackWebhookUrlSchema, z.literal("")]).transform((value) => value || null).default(""),
  REQUEST_BODY_LIMIT: bodyLimitSchema.default("1mb"),
  LOG_BODY_PREVIEW_LENGTH: z.coerce.number().int().positive().max(500).default(160),
  MAX_INPUT_CHARS: z.coerce.number().int().positive().default(4000),
  MAX_ESTIMATED_INPUT_TOKENS: z.coerce.number().int().positive().default(1200),
  MAX_INPUT_TOKENS: z.coerce.number().int().positive().optional(),
  MAX_DAILY_REQUESTS_DEFAULT: z.coerce.number().int().positive().default(25),
  MAX_SALARY_INCREASE_PERCENT_WITHOUT_APPROVAL: z.coerce.number().positive().default(10),
  MAX_BONUS_WITHOUT_APPROVAL_EUR: z.coerce.number().nonnegative().default(5000),
  MAX_BONUS_EUR_WITHOUT_APPROVAL: z.coerce.number().nonnegative().optional(),
  DEFAULT_ESTIMATED_EUR_PER_1K_TOKENS: z.union([z.coerce.number().positive(), z.literal("")])
    .transform((value) => (value === "" ? null : value))
    .default("")
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error(
    "Invalid environment configuration",
    redactValue(parsedEnv.error.flatten().fieldErrors)
  );
  process.exit(1);
}

const normalizedEnv = {
  ...parsedEnv.data,
  CORS_ORIGIN: parsedEnv.data.CORS_ORIGIN ?? parsedEnv.data.FRONTEND_ORIGIN,
  MAX_INPUT_TOKENS: parsedEnv.data.MAX_INPUT_TOKENS ?? parsedEnv.data.MAX_ESTIMATED_INPUT_TOKENS,
  MAX_BONUS_EUR_WITHOUT_APPROVAL:
    parsedEnv.data.MAX_BONUS_EUR_WITHOUT_APPROVAL ?? parsedEnv.data.MAX_BONUS_WITHOUT_APPROVAL_EUR
};

export const env = normalizedEnv;
