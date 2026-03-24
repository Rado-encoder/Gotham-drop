import { Router } from "express";

import {
  getAdminAuditController,
  getAdminBlockedController,
  getAdminUserOverviewController,
  getAdminUsageController
} from "../controllers/admin.controller";
import { requireAdminAccess } from "../middlewares/admin-access.middleware";
import { validateRequest } from "../middlewares/validation.middleware";
import { userHeadersSchema } from "../validators/auth.validators";
import {
  adminUserParamsSchema,
  adminUserQuerySchema,
  auditQuerySchema,
  blockedQuerySchema,
  usageQuerySchema
} from "../validators/admin.validators";

export const adminRouter = Router();

adminRouter.get("/usage", validateRequest({ headers: userHeadersSchema, query: usageQuerySchema }), requireAdminAccess, getAdminUsageController);
adminRouter.get("/audit", validateRequest({ headers: userHeadersSchema, query: auditQuerySchema }), requireAdminAccess, getAdminAuditController);
adminRouter.get("/blocked", validateRequest({ headers: userHeadersSchema, query: blockedQuerySchema }), requireAdminAccess, getAdminBlockedController);
adminRouter.get(
  "/users/:userId",
  validateRequest({ headers: userHeadersSchema, params: adminUserParamsSchema, query: adminUserQuerySchema }),
  requireAdminAccess,
  getAdminUserOverviewController
);
