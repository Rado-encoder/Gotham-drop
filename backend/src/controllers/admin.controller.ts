import type { RequestHandler } from "express";

import { getAudit, getBlocked, getUsage, getUserOverview } from "../services/admin.service";
import { asyncHandler } from "../utils/async-handler";
import { sendValidatedJson } from "../utils/response";
import {
  adminAuditResponseSchema,
  adminBlockedResponseSchema,
  adminUserOverviewResponseSchema,
  type AdminUserParams,
  type AdminUserQuery,
  adminUsageResponseSchema,
  type AuditQuery,
  type BlockedQuery,
  type UsageQuery
} from "../validators/admin.validators";

export const getAdminUsageController: RequestHandler = asyncHandler(async (request, response) => {
  const payload = await getUsage(request.query as unknown as UsageQuery);
  sendValidatedJson(response, 200, adminUsageResponseSchema, payload);
});

export const getAdminAuditController: RequestHandler = asyncHandler(async (request, response) => {
  const payload = await getAudit(request.query as unknown as AuditQuery);
  sendValidatedJson(response, 200, adminAuditResponseSchema, payload);
});

export const getAdminBlockedController: RequestHandler = asyncHandler(async (request, response) => {
  const payload = await getBlocked(request.query as unknown as BlockedQuery);
  sendValidatedJson(response, 200, adminBlockedResponseSchema, payload);
});

export const getAdminUserOverviewController: RequestHandler = asyncHandler(async (request, response) => {
  const payload = await getUserOverview(
    request.params as unknown as AdminUserParams,
    request.query as unknown as AdminUserQuery
  );
  sendValidatedJson(response, 200, adminUserOverviewResponseSchema, payload);
});
