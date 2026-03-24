import { z } from "zod";

const pageSchema = z.coerce.number().int().min(1).default(1);
const limitSchema = z.coerce.number().int().min(1).max(100).default(10);
const searchSchema = z.string().trim().min(1).max(100).optional();

export const usageQuerySchema = z
  .object({
    page: pageSchema,
    limit: limitSchema,
    q: searchSchema,
    sortBy: z
      .enum([
        "totalRuns",
        "allowedRuns",
        "blockedRuns",
        "estimatedInputTokens",
        "estimatedOutputTokens",
        "estimatedCostEUR",
        "avgProcessingMs",
        "userId",
        "displayName"
      ])
      .default("totalRuns"),
    sortOrder: z.enum(["asc", "desc"]).default("desc")
  })
  .strict();

export const usageItemSchema = z.object({
  userId: z.string(),
  displayName: z.string().nullable(),
  totalRuns: z.number().int().nonnegative(),
  allowedRuns: z.number().int().nonnegative(),
  blockedRuns: z.number().int().nonnegative(),
  estimatedInputTokens: z.number().nonnegative(),
  estimatedOutputTokens: z.number().nonnegative(),
  estimatedCostEUR: z.number().nonnegative(),
  avgProcessingMs: z.number().nonnegative()
});

export const adminPageInfoSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNextPage: z.boolean(),
  hasPreviousPage: z.boolean()
});

export const usageSummarySchema = z.object({
  totalUsers: z.number().int().nonnegative(),
  totalRuns: z.number().int().nonnegative(),
  allowedRuns: z.number().int().nonnegative(),
  blockedRuns: z.number().int().nonnegative(),
  estimatedInputTokens: z.number().nonnegative(),
  estimatedOutputTokens: z.number().nonnegative(),
  estimatedCostEUR: z.number().nonnegative(),
  avgProcessingMs: z.number().nonnegative()
});

export const adminUsageResponseSchema = z.object({
  items: z.array(usageItemSchema),
  pageInfo: adminPageInfoSchema,
  summary: usageSummarySchema
});

export const auditQuerySchema = z
  .object({
    page: pageSchema,
    limit: limitSchema,
    q: searchSchema,
    userId: z.string().trim().min(1).max(100).optional(),
    decision: z.enum(["allowed", "blocked"]).optional(),
    status: z.string().trim().min(1).max(40).optional()
  })
  .strict();

export const auditItemSchema = z.object({
  runId: z.string(),
  status: z.string(),
  triggeredByUserId: z.string().nullable(),
  finalDecision: z.enum(["allowed", "blocked"]).nullable(),
  decisionReason: z.string().nullable(),
  estimatedInputTokens: z.number().nonnegative(),
  estimatedOutputTokens: z.number().nonnegative(),
  estimatedCostEUR: z.number().nonnegative(),
  processingMs: z.number().nonnegative().nullable(),
  createdAt: z.string().datetime().nullable()
});

export const adminAuditResponseSchema = z.object({
  items: z.array(auditItemSchema),
  pageInfo: adminPageInfoSchema
});

export const blockedQuerySchema = z
  .object({
    page: pageSchema,
    limit: limitSchema,
    q: searchSchema,
    controlType: z.enum(["policy", "budget", "audit", "security"]).optional(),
    eventType: z.string().trim().min(1).max(100).optional()
  })
  .strict();

export const blockedEventItemSchema = z.object({
  runId: z.string(),
  controlType: z.enum(["policy", "budget", "audit", "security"]),
  eventType: z.string(),
  action: z.literal("block"),
  reason: z.string(),
  metadata: z.record(z.unknown()).nullable(),
  createdAt: z.string().datetime().nullable()
});

export const adminBlockedResponseSchema = z.object({
  items: z.array(blockedEventItemSchema),
  pageInfo: adminPageInfoSchema
});

export const adminUserParamsSchema = z.object({
  userId: z.string().trim().min(1).max(100)
});

export const adminUserQuerySchema = z
  .object({
    runsPage: pageSchema.default(1),
    runsLimit: z.coerce.number().int().min(1).max(25).default(8),
    blockedPage: pageSchema.default(1),
    blockedLimit: z.coerce.number().int().min(1).max(25).default(6)
  })
  .strict();

export const adminUserOverviewResponseSchema = z.object({
  user: z.object({
    userId: z.string(),
    displayName: z.string().nullable(),
    role: z.string().nullable(),
    active: z.boolean().nullable(),
    dailyRequestLimit: z.number().int().nonnegative().nullable()
  }),
  summary: z.object({
    totalRuns: z.number().int().nonnegative(),
    allowedRuns: z.number().int().nonnegative(),
    blockedRuns: z.number().int().nonnegative(),
    estimatedInputTokens: z.number().nonnegative(),
    estimatedOutputTokens: z.number().nonnegative(),
    estimatedCostEUR: z.number().nonnegative(),
    avgProcessingMs: z.number().nonnegative(),
    lastRunAt: z.string().datetime().nullable()
  }),
  recentRuns: z.object({
    items: z.array(auditItemSchema),
    pageInfo: adminPageInfoSchema
  }),
  blockedEvents: z.object({
    items: z.array(blockedEventItemSchema),
    pageInfo: adminPageInfoSchema
  })
});

export type UsageQuery = z.infer<typeof usageQuerySchema>;
export type AuditQuery = z.infer<typeof auditQuerySchema>;
export type BlockedQuery = z.infer<typeof blockedQuerySchema>;
export type AdminUserParams = z.infer<typeof adminUserParamsSchema>;
export type AdminUserQuery = z.infer<typeof adminUserQuerySchema>;
