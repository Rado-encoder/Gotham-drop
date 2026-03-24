import type { RequestHandler } from "express";
import { type ZodTypeAny, ZodError } from "zod";

import { AppError } from "../utils/http-errors";

type RequestSchemas = {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
  headers?: ZodTypeAny;
};

const toValidationError = (error: ZodError) =>
  new AppError({
    statusCode: 400,
    code: "VALIDATION_ERROR",
    message: "Request validation failed",
    details: {
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    },
    exposeDetails: true
  });

export const validateRequest = (schemas: RequestSchemas): RequestHandler => (request, _response, next) => {
  try {
    if (schemas.headers) {
      request.headers = schemas.headers.parse(request.headers);
    }

    if (schemas.params) {
      request.params = schemas.params.parse(request.params);
    }

    if (schemas.query) {
      request.query = schemas.query.parse(request.query);
    }

    if (schemas.body) {
      request.body = schemas.body.parse(request.body);
    }

    next();
  } catch (error) {
    if (error instanceof ZodError) {
      next(toValidationError(error));
      return;
    }

    next(error);
  }
};
