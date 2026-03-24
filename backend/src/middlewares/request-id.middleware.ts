import { randomUUID } from "node:crypto";

import type { RequestHandler } from "express";

export const requestIdMiddleware: RequestHandler = (request, response, next) => {
  const incomingRequestId = request.header("x-request-id")?.trim();
  const requestId = incomingRequestId && incomingRequestId.length > 0 ? incomingRequestId : randomUUID();

  request.requestId = requestId;
  request.userIdentity = {
    userId: null,
    source: "anonymous"
  };
  response.setHeader("X-Request-Id", requestId);

  next();
};
