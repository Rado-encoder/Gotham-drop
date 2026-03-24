import type { ErrorRequestHandler } from "express";

import { AppError, isAppError } from "../utils/http-errors";
import { createErrorLogMetadata, logError, logWarn } from "../utils/logger";

const isMalformedJsonError = (error: unknown): error is SyntaxError & { status: number; body: string } =>
  error instanceof SyntaxError &&
  "status" in error &&
  Number((error as { status?: unknown }).status) === 400 &&
  "body" in error;

const normalizeError = (error: unknown): AppError => {
  if (isAppError(error)) {
    return error;
  }

  if (isMalformedJsonError(error)) {
    return new AppError({
      statusCode: 400,
      code: "INVALID_JSON",
      message: "Malformed JSON request body"
    });
  }

  if (error instanceof Error && error.message === "Origin not allowed by CORS") {
    return new AppError({
      statusCode: 403,
      code: "CORS_ORIGIN_DENIED",
      message: "Request origin is not allowed"
    });
  }

  return new AppError({
    statusCode: 500,
    code: "INTERNAL_SERVER_ERROR",
    message: "Internal server error"
  });
};

export const errorHandlerMiddleware: ErrorRequestHandler = (error, request, response, _next) => {
  const normalizedError = normalizeError(error);

  const logMetadata = createErrorLogMetadata(request, {
    code: normalizedError.code,
    statusCode: normalizedError.statusCode,
    message: normalizedError.message,
    details: normalizedError.details
  });

  if (normalizedError.statusCode >= 500) {
    logError("HTTP request failed", logMetadata);
  } else {
    logWarn("HTTP request failed", logMetadata);
  }

  const responseBody: Record<string, unknown> = {
    code: normalizedError.code,
    message: normalizedError.message,
    requestId: request.requestId
  };

  if (normalizedError.exposeDetails && normalizedError.details !== undefined) {
    responseBody.details = normalizedError.details;
  }

  response.status(normalizedError.statusCode).json(responseBody);
};
