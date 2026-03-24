import type { RequestHandler } from "express";

import { createRequestLogMetadata, logInfo } from "../utils/logger";

const nanosecondsToMilliseconds = (value: bigint) => Number(value) / 1_000_000;

export const loggingMiddleware: RequestHandler = (request, response, next) => {
  const startedAt = process.hrtime.bigint();

  response.on("finish", () => {
    logInfo("HTTP request completed", createRequestLogMetadata(request, response, nanosecondsToMilliseconds(process.hrtime.bigint() - startedAt)));
  });

  next();
};
