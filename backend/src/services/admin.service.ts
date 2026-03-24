import { PolicyEventModel, ProcessingRunModel, UserModel } from "../models";
import type {
  AdminUserParams,
  AdminUserQuery,
  AuditQuery,
  BlockedQuery,
  UsageQuery
} from "../validators/admin.validators";
import { AppError } from "../utils/http-errors";
import { sanitizeClientText, sanitizeClientValue } from "../utils/response-sanitization";

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildPaginationInfo = (page: number, limit: number, totalItems: number) => {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0
  };
};

export const getUsage = async ({ page, limit, q, sortBy, sortOrder }: UsageQuery) => {
  const skip = (page - 1) * limit;
  const searchPattern = q ? new RegExp(escapeRegExp(q), "i") : null;
  const sortDirection = sortOrder === "asc" ? 1 : -1;

  const [runUsage, users] = await Promise.all([
    ProcessingRunModel.aggregate<{
      userId: string;
      totalRuns: number;
      allowedRuns: number;
      blockedRuns: number;
      estimatedInputTokens: number;
      estimatedOutputTokens: number;
      estimatedCostEUR: number;
      avgProcessingMs: number;
    }>([
      {
        $group: {
          _id: "$triggeredByUserId",
          totalRuns: { $sum: 1 },
          allowedRuns: {
            $sum: {
              $cond: [{ $eq: ["$finalDecision", "allowed"] }, 1, 0]
            }
          },
          blockedRuns: {
            $sum: {
              $cond: [{ $eq: ["$finalDecision", "blocked"] }, 1, 0]
            }
          },
          estimatedInputTokens: { $sum: "$estimatedInputTokens" },
          estimatedOutputTokens: { $sum: "$estimatedOutputTokens" },
          estimatedCostEUR: { $sum: "$estimatedCostEUR" },
          avgProcessingMs: { $avg: { $ifNull: ["$processingMs", 0] } }
        }
      },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          totalRuns: 1,
          allowedRuns: 1,
          blockedRuns: 1,
          estimatedInputTokens: 1,
          estimatedOutputTokens: 1,
          estimatedCostEUR: { $round: ["$estimatedCostEUR", 6] },
          avgProcessingMs: { $round: ["$avgProcessingMs", 2] }
        }
      }
    ]),
    UserModel.find(
      {},
      {
        _id: 0,
        userId: 1,
        displayName: 1
      }
    ).lean()
  ]);

  const runUsageMap = new Map(runUsage.map((item) => [item.userId, item]));
  const userMap = new Map(users.map((item) => [item.userId, item.displayName]));

  const knownUserItems = users.map((user) => {
    const usage = runUsageMap.get(user.userId);

    return {
      userId: user.userId,
      displayName: user.displayName ?? null,
      totalRuns: usage?.totalRuns ?? 0,
      allowedRuns: usage?.allowedRuns ?? 0,
      blockedRuns: usage?.blockedRuns ?? 0,
      estimatedInputTokens: usage?.estimatedInputTokens ?? 0,
      estimatedOutputTokens: usage?.estimatedOutputTokens ?? 0,
      estimatedCostEUR: usage?.estimatedCostEUR ?? 0,
      avgProcessingMs: usage?.avgProcessingMs ?? 0
    };
  });

  const orphanRunItems = runUsage
    .filter((item) => !userMap.has(item.userId))
    .map((item) => ({
      ...item,
      displayName: null
    }));

  const filteredItems = [...knownUserItems, ...orphanRunItems].filter((item) => {
    if (!searchPattern) {
      return true;
    }

    return searchPattern.test(item.userId) || searchPattern.test(item.displayName ?? "");
  });

  const sortedItems = filteredItems.sort((left, right) => {
    const leftValue = left[sortBy] ?? null;
    const rightValue = right[sortBy] ?? null;

    if (typeof leftValue === "string" || typeof rightValue === "string") {
      const normalizedLeft = String(leftValue ?? "");
      const normalizedRight = String(rightValue ?? "");
      const comparison = normalizedLeft.localeCompare(normalizedRight);

      if (comparison !== 0) {
        return comparison * sortDirection;
      }
    } else {
      const normalizedLeft = typeof leftValue === "number" ? leftValue : 0;
      const normalizedRight = typeof rightValue === "number" ? rightValue : 0;

      if (normalizedLeft !== normalizedRight) {
        return (normalizedLeft - normalizedRight) * sortDirection;
      }
    }

    return left.userId.localeCompare(right.userId);
  });

  const totalItems = sortedItems.length;
  const items = sortedItems.slice(skip, skip + limit);

  const summary = filteredItems.reduce(
    (accumulator, item) => ({
      totalUsers: accumulator.totalUsers + 1,
      totalRuns: accumulator.totalRuns + item.totalRuns,
      allowedRuns: accumulator.allowedRuns + item.allowedRuns,
      blockedRuns: accumulator.blockedRuns + item.blockedRuns,
      estimatedInputTokens: accumulator.estimatedInputTokens + item.estimatedInputTokens,
      estimatedOutputTokens: accumulator.estimatedOutputTokens + item.estimatedOutputTokens,
      estimatedCostEUR: accumulator.estimatedCostEUR + item.estimatedCostEUR,
      avgProcessingMs: accumulator.avgProcessingMs + item.avgProcessingMs
    }),
    {
      totalUsers: 0,
      totalRuns: 0,
      allowedRuns: 0,
      blockedRuns: 0,
      estimatedInputTokens: 0,
      estimatedOutputTokens: 0,
      estimatedCostEUR: 0,
      avgProcessingMs: 0
    }
  );

  return {
    items,
    pageInfo: buildPaginationInfo(page, limit, totalItems),
    summary: {
      ...summary,
      estimatedCostEUR: Math.round(summary.estimatedCostEUR * 1_000_000) / 1_000_000,
      avgProcessingMs:
        filteredItems.length === 0
          ? 0
          : Math.round((summary.avgProcessingMs / filteredItems.length) * 100) / 100
    }
  };
};

export const getAudit = async ({ page, limit, q, userId, decision, status }: AuditQuery) => {
  const skip = (page - 1) * limit;
  const searchPattern = q ? new RegExp(escapeRegExp(q), "i") : null;
  const filter = {
    ...(userId ? { triggeredByUserId: userId } : {}),
    ...(decision ? { finalDecision: decision } : {}),
    ...(status ? { status } : {}),
    ...(searchPattern
      ? {
          $or: [{ runId: searchPattern }, { triggeredByUserId: searchPattern }, { decisionReason: searchPattern }]
        }
      : {})
  };

  const [items, totalItems] = await Promise.all([
    ProcessingRunModel.find(
      filter,
      {
        _id: 0,
        runId: 1,
        status: 1,
        triggeredByUserId: 1,
        finalDecision: 1,
        decisionReason: 1,
        estimatedInputTokens: 1,
        estimatedOutputTokens: 1,
        estimatedCostEUR: 1,
        processingMs: 1,
        createdAt: 1
      }
    )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ProcessingRunModel.countDocuments(filter)
  ]);

  return {
    items: items.map((item) => ({
      runId: item.runId,
      status: item.status,
      triggeredByUserId: item.triggeredByUserId ?? null,
      finalDecision: item.finalDecision ?? null,
      decisionReason: sanitizeClientText(item.decisionReason ?? null),
      estimatedInputTokens: item.estimatedInputTokens,
      estimatedOutputTokens: item.estimatedOutputTokens,
      estimatedCostEUR: item.estimatedCostEUR,
      processingMs: item.processingMs ?? null,
      createdAt: item.createdAt ? item.createdAt.toISOString() : null
    })),
    pageInfo: buildPaginationInfo(page, limit, totalItems)
  };
};

export const getBlocked = async ({ page, limit, q, controlType, eventType }: BlockedQuery) => {
  const skip = (page - 1) * limit;
  const searchPattern = q ? new RegExp(escapeRegExp(q), "i") : null;
  const filter = {
    action: "block" as const,
    ...(controlType ? { controlType } : {}),
    ...(eventType ? { eventType } : {}),
    ...(searchPattern ? { $or: [{ runId: searchPattern }, { eventType: searchPattern }, { reason: searchPattern }] } : {})
  };

  const [items, totalItems] = await Promise.all([
    PolicyEventModel.find(
      filter,
      {
        _id: 0,
        runId: 1,
        controlType: 1,
        eventType: 1,
        action: 1,
        reason: 1,
        metadata: 1,
        createdAt: 1
      }
    )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PolicyEventModel.countDocuments(filter)
  ]);

  return {
    items: items.map((item) => ({
      runId: item.runId,
      controlType: item.controlType,
      eventType: item.eventType,
      action: item.action,
      reason: sanitizeClientText(item.reason) ?? "",
      metadata: item.metadata ? sanitizeClientValue((item.metadata as Record<string, unknown> | null) ?? null) : null,
      createdAt: item.createdAt ? item.createdAt.toISOString() : null
    })),
    pageInfo: buildPaginationInfo(page, limit, totalItems)
  };
};

export const getUserOverview = async (
  { userId }: AdminUserParams,
  { runsPage, runsLimit, blockedPage, blockedLimit }: AdminUserQuery
) => {
  const [user, usageSummary] = await Promise.all([
    UserModel.findOne(
      { userId },
      {
        _id: 0,
        userId: 1,
        displayName: 1,
        role: 1,
        active: 1,
        dailyRequestLimit: 1
      }
    ).lean(),
    ProcessingRunModel.aggregate<{
      totalRuns: number;
      allowedRuns: number;
      blockedRuns: number;
      estimatedInputTokens: number;
      estimatedOutputTokens: number;
      estimatedCostEUR: number;
      avgProcessingMs: number;
      lastRunAt: Date | null;
    }>([
      {
        $match: {
          triggeredByUserId: userId
        }
      },
      {
        $group: {
          _id: null,
          totalRuns: { $sum: 1 },
          allowedRuns: {
            $sum: {
              $cond: [{ $eq: ["$finalDecision", "allowed"] }, 1, 0]
            }
          },
          blockedRuns: {
            $sum: {
              $cond: [{ $eq: ["$finalDecision", "blocked"] }, 1, 0]
            }
          },
          estimatedInputTokens: { $sum: "$estimatedInputTokens" },
          estimatedOutputTokens: { $sum: "$estimatedOutputTokens" },
          estimatedCostEUR: { $sum: "$estimatedCostEUR" },
          avgProcessingMs: { $avg: { $ifNull: ["$processingMs", 0] } },
          lastRunAt: { $max: "$createdAt" }
        }
      },
      {
        $project: {
          _id: 0,
          totalRuns: 1,
          allowedRuns: 1,
          blockedRuns: 1,
          estimatedInputTokens: 1,
          estimatedOutputTokens: 1,
          estimatedCostEUR: { $round: ["$estimatedCostEUR", 6] },
          avgProcessingMs: { $round: ["$avgProcessingMs", 2] },
          lastRunAt: 1
        }
      }
    ])
  ]);

  if (!user && !usageSummary[0]) {
    throw new AppError({
      statusCode: 404,
      code: "ADMIN_USER_NOT_FOUND",
      message: `Admin user overview not found for ${userId}`
    });
  }

  const runIds = await ProcessingRunModel.find(
    { triggeredByUserId: userId },
    { _id: 0, runId: 1 }
  ).lean();

  const userRunIds = runIds.map((item) => item.runId);
  const runsSkip = (runsPage - 1) * runsLimit;
  const blockedSkip = (blockedPage - 1) * blockedLimit;

  const [recentRuns, recentRunsTotal, blockedEvents, blockedEventsTotal] = await Promise.all([
    ProcessingRunModel.find(
      { triggeredByUserId: userId },
      {
        _id: 0,
        runId: 1,
        status: 1,
        triggeredByUserId: 1,
        finalDecision: 1,
        decisionReason: 1,
        estimatedInputTokens: 1,
        estimatedOutputTokens: 1,
        estimatedCostEUR: 1,
        processingMs: 1,
        createdAt: 1
      }
    )
      .sort({ createdAt: -1 })
      .skip(runsSkip)
      .limit(runsLimit)
      .lean(),
    ProcessingRunModel.countDocuments({ triggeredByUserId: userId }),
    PolicyEventModel.find(
      {
        action: "block",
        runId: {
          $in: userRunIds
        }
      },
      {
        _id: 0,
        runId: 1,
        controlType: 1,
        eventType: 1,
        action: 1,
        reason: 1,
        metadata: 1,
        createdAt: 1
      }
    )
      .sort({ createdAt: -1 })
      .skip(blockedSkip)
      .limit(blockedLimit)
      .lean(),
    PolicyEventModel.countDocuments({
      action: "block",
      runId: {
        $in: userRunIds
      }
    })
  ]);

  return {
    user: {
      userId,
      displayName: user?.displayName ?? null,
      role: user?.role ?? null,
      active: user?.active ?? null,
      dailyRequestLimit: user?.dailyRequestLimit ?? null
    },
    summary: {
      totalRuns: usageSummary[0]?.totalRuns ?? 0,
      allowedRuns: usageSummary[0]?.allowedRuns ?? 0,
      blockedRuns: usageSummary[0]?.blockedRuns ?? 0,
      estimatedInputTokens: usageSummary[0]?.estimatedInputTokens ?? 0,
      estimatedOutputTokens: usageSummary[0]?.estimatedOutputTokens ?? 0,
      estimatedCostEUR: usageSummary[0]?.estimatedCostEUR ?? 0,
      avgProcessingMs: usageSummary[0]?.avgProcessingMs ?? 0,
      lastRunAt: usageSummary[0]?.lastRunAt ? usageSummary[0].lastRunAt.toISOString() : null
    },
    recentRuns: {
      items: recentRuns.map((item) => ({
        runId: item.runId,
        status: item.status,
        triggeredByUserId: item.triggeredByUserId ?? null,
        finalDecision: item.finalDecision ?? null,
        decisionReason: sanitizeClientText(item.decisionReason ?? null),
        estimatedInputTokens: item.estimatedInputTokens,
        estimatedOutputTokens: item.estimatedOutputTokens,
        estimatedCostEUR: item.estimatedCostEUR,
        processingMs: item.processingMs ?? null,
        createdAt: item.createdAt ? item.createdAt.toISOString() : null
      })),
      pageInfo: buildPaginationInfo(runsPage, runsLimit, recentRunsTotal)
    },
    blockedEvents: {
      items: blockedEvents.map((item) => ({
        runId: item.runId,
        controlType: item.controlType,
        eventType: item.eventType,
        action: item.action,
        reason: sanitizeClientText(item.reason) ?? "",
        metadata: item.metadata ? sanitizeClientValue((item.metadata as Record<string, unknown> | null) ?? null) : null,
        createdAt: item.createdAt ? item.createdAt.toISOString() : null
      })),
      pageInfo: buildPaginationInfo(blockedPage, blockedLimit, blockedEventsTotal)
    }
  };
};
