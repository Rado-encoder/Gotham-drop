import type { Request, Response } from "express";

import { env } from "../config/env";
import { redactText, redactValue } from "./redaction";

type LogLevel = "info" | "warn" | "error";
type LogMetadata = Record<string, unknown>;

const writeLog = (level: LogLevel, message: string, metadata?: LogMetadata) => {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(metadata ? { metadata: redactValue(metadata, { maxStringLength: env.LOG_BODY_PREVIEW_LENGTH }) } : {})
  };

  const serialized = JSON.stringify(payload);

  switch (level) {
    case "warn":
      console.warn(serialized);
      return;
    case "error":
      console.error(serialized);
      return;
    default:
      console.log(serialized);
  }
};

const getBodySummary = (body: unknown) => {
  if (body === undefined) {
    return undefined;
  }

  return redactValue(body, {
    maxStringLength: env.LOG_BODY_PREVIEW_LENGTH
  });
};

export const logInfo = (message: string, metadata?: LogMetadata) => {
  writeLog("info", message, metadata);
};

export const logWarn = (message: string, metadata?: LogMetadata) => {
  writeLog("warn", message, metadata);
};

export const logError = (message: string, metadata?: LogMetadata) => {
  writeLog("error", message, metadata);
};

export const createRequestLogMetadata = (request: Request, response: Response, durationMs: number): LogMetadata => ({
  requestId: request.requestId,
  method: request.method,
  path: request.originalUrl,
  statusCode: response.statusCode,
  durationMs,
  userId: request.userIdentity.userId,
  ip: request.ip,
  userAgent: redactText(request.get("user-agent") ?? ""),
  query: redactValue(request.query, { maxStringLength: env.LOG_BODY_PREVIEW_LENGTH }),
  params: redactValue(request.params, { maxStringLength: env.LOG_BODY_PREVIEW_LENGTH }),
  body: getBodySummary(request.body)
});

export const createErrorLogMetadata = (request: Request, error: {
  code: string;
  statusCode: number;
  message: string;
  details?: unknown;
}) => ({
  requestId: request.requestId,
  method: request.method,
  path: request.originalUrl,
  userId: request.userIdentity.userId,
  error
});
