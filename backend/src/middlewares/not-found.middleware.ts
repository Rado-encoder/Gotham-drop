import type { RequestHandler } from "express";

import { AppError } from "../utils/http-errors";

export const notFoundMiddleware: RequestHandler = (request, _response, next) => {
  next(
    new AppError({
      statusCode: 404,
      code: "NOT_FOUND",
      message: `Route ${request.method} ${request.originalUrl} was not found`
    })
  );
};
