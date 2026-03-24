import type { RequestHandler } from "express";
import { z } from "zod";

import { AppError } from "../utils/http-errors";

const userIdHeaderSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]+$/, "x-user-id contains unsupported characters");

export const userIdentityMiddleware: RequestHandler = (request, _response, next) => {
  const headerValue = request.headers["x-user-id"];

  if (headerValue === undefined) {
    request.userIdentity = {
      userId: null,
      source: "anonymous"
    };
    next();
    return;
  }

  if (Array.isArray(headerValue)) {
    next(
      new AppError({
        statusCode: 400,
        code: "INVALID_USER_ID_HEADER",
        message: "Invalid x-user-id header"
      })
    );
    return;
  }

  const parsedHeader = userIdHeaderSchema.safeParse(headerValue);

  if (!parsedHeader.success) {
    next(
      new AppError({
        statusCode: 400,
        code: "INVALID_USER_ID_HEADER",
        message: "Invalid x-user-id header"
      })
    );
    return;
  }

  request.userIdentity = {
    userId: parsedHeader.data,
    source: "x-user-id"
  };

  next();
};
