export type ApiErrorResponse = {
  code?: string;
  message?: string;
  requestId?: string;
};

export type PageInfo = {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type ProcessRunRequest = {
  inputText: string;
  inputType: "text";
};

export type ConfirmRunRequest = {
  confirm: true;
};

export type WorkflowStep = {
  key: string;
  label: string;
  status: "pending" | "in_progress" | "succeeded" | "failed" | "blocked" | "awaiting_confirmation";
  message: string | null;
  startedAt: string | null;
  completedAt: string | null;
};

export type ExecutionOperation = {
  entityType: "employee" | "company";
  entityId: string | null;
  action: string;
  title: string;
  changes: Array<{
    field: string;
    before: string | number | boolean | null;
    after: string | number | boolean | null;
  }>;
};

export type ExecutionState = {
  status: "not_started" | "awaiting_confirmation" | "applied" | "failed";
  confirmationRequired: boolean;
  summary: string | null;
  operations: ExecutionOperation[];
};

export type ProcessRunResponse = {
  runId: string;
  status: "awaiting_confirmation" | "completed";
  summary: string;
  structuredExtraction: Record<string, unknown>;
  decision: {
    finalDecision: "allowed" | "blocked";
    reason: string;
  };
  matches: {
    employees: string[];
    companies: string[];
  };
  governance: {
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    estimatedCostEUR: number;
    blockedEvents: string[];
  };
  execution: ExecutionState;
  workflow: {
    steps: WorkflowStep[];
  };
  warnings: string[];
  message: string;
};

export type AdminUsageItem = {
  userId: string;
  displayName: string | null;
  totalRuns: number;
  allowedRuns: number;
  blockedRuns: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostEUR: number;
  avgProcessingMs: number;
};

export type AdminUsageQuery = {
  page?: number;
  limit?: number;
  q?: string;
  sortBy?:
    | "totalRuns"
    | "allowedRuns"
    | "blockedRuns"
    | "estimatedInputTokens"
    | "estimatedOutputTokens"
    | "estimatedCostEUR"
    | "avgProcessingMs"
    | "userId"
    | "displayName";
  sortOrder?: "asc" | "desc";
};

export type AdminUsageSummary = {
  totalUsers: number;
  totalRuns: number;
  allowedRuns: number;
  blockedRuns: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostEUR: number;
  avgProcessingMs: number;
};

export type AdminUsageResponse = {
  items: AdminUsageItem[];
  pageInfo: PageInfo;
  summary: AdminUsageSummary;
};

export type AdminAuditItem = {
  runId: string;
  status: string;
  triggeredByUserId: string | null;
  finalDecision: "allowed" | "blocked" | null;
  decisionReason: string | null;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostEUR: number;
  processingMs: number | null;
  createdAt: string | null;
};

export type AdminAuditQuery = {
  page?: number;
  limit?: number;
  q?: string;
  userId?: string;
  decision?: "allowed" | "blocked";
  status?: string;
};

export type AdminAuditResponse = {
  items: AdminAuditItem[];
  pageInfo: PageInfo;
};

export type AdminBlockedItem = {
  runId: string;
  controlType: "policy" | "budget" | "audit" | "security";
  eventType: string;
  action: "block";
  reason: string;
  metadata: Record<string, unknown> | null;
  createdAt: string | null;
};

export type AdminBlockedQuery = {
  page?: number;
  limit?: number;
  q?: string;
  controlType?: "policy" | "budget" | "audit" | "security";
  eventType?: string;
};

export type AdminBlockedResponse = {
  items: AdminBlockedItem[];
  pageInfo: PageInfo;
};

export type RunDetailsResponse = {
  runId: string;
  status: string;
  inputType: string;
  triggeredByUserId: string;
  requestType: string;
  summary: string | null;
  structuredExtraction: Record<string, unknown> | null;
  decision: {
    finalDecision: "allowed" | "blocked" | null;
    reason: string | null;
  };
  matches: {
    employees: string[];
    companies: string[];
  };
  governance: {
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    estimatedCostEUR: number;
    processingMs: number | null;
    blockedEvents: string[];
  };
  execution: ExecutionState;
  workflow: {
    steps: WorkflowStep[];
  };
  integration: {
    slack: {
      status: "pending" | "sent" | "failed" | "skipped";
      responseCode: number | null;
      errorMessageRedacted: string | null;
    } | null;
  };
  createdAt: string;
  updatedAt: string;
};

export type AdminUserOverviewQuery = {
  runsPage?: number;
  runsLimit?: number;
  blockedPage?: number;
  blockedLimit?: number;
};

export type AdminUserOverviewResponse = {
  user: {
    userId: string;
    displayName: string | null;
    role: string | null;
    active: boolean | null;
    dailyRequestLimit: number | null;
  };
  summary: {
    totalRuns: number;
    allowedRuns: number;
    blockedRuns: number;
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    estimatedCostEUR: number;
    avgProcessingMs: number;
    lastRunAt: string | null;
  };
  recentRuns: {
    items: AdminAuditItem[];
    pageInfo: PageInfo;
  };
  blockedEvents: {
    items: AdminBlockedItem[];
    pageInfo: PageInfo;
  };
};
