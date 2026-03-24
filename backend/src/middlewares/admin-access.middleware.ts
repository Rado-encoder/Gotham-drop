import type { RequestHandler } from "express";

import { resolveActiveUser } from "../services/user-resolution.service";
import { asyncHandler } from "../utils/async-handler";
import { AppError } from "../utils/http-errors";

export const requireAdminAccess: RequestHandler = asyncHandler(async (request, _response, next) => {
  const user = await resolveActiveUser(request.userIdentity.userId);

  if (user.role !== "admin") {
    throw new AppError({
      statusCode: 403,
      code: "ADMIN_ACCESS_REQUIRED",
      message: "Admin access is required for this endpoint."
    });
  }

  next();
});

