import type {
  AdminAuditResponse,
  AdminAuditQuery,
  AdminBlockedResponse,
  AdminBlockedQuery,
  AdminUserOverviewQuery,
  AdminUserOverviewResponse,
  AdminUsageResponse,
  AdminUsageQuery,
  ApiErrorResponse,
  ConfirmRunRequest,
  ProcessRunRequest,
  ProcessRunResponse,
  RunDetailsResponse
} from "./types";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";
const adminUserId = "u-admin-1";

export const getApiBaseUrl = () => apiBaseUrl;

const buildErrorMessage = (status: number, payload: ApiErrorResponse | null) => {
  if (payload?.message) {
    return payload.code ? `${payload.message} (${payload.code})` : payload.message;
  }

  return `Request failed with status ${status}`;
};

const buildQueryString = (query: Record<string, string | number | undefined>) => {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") {
      continue;
    }

    searchParams.set(key, String(value));
  }

  const serialized = searchParams.toString();

  return serialized ? `?${serialized}` : "";
};

const requestJson = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`${apiBaseUrl}${path}`, init);
  const rawText = await response.text();
  let payload: unknown = null;

  if (rawText) {
    try {
      payload = JSON.parse(rawText) as unknown;
    } catch {
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      throw new Error("Backend returned a non-JSON response.");
    }
  }

  if (!response.ok) {
    throw new Error(buildErrorMessage(response.status, (payload as ApiErrorResponse | null) ?? null));
  }

  return payload as T;
};

const withUserHeader = (userId: string, headers?: Record<string, string>): Record<string, string> => ({
  ...(headers ?? {}),
  "x-user-id": userId
});

export const apiClient = {
  processRun: async (userId: string, body: ProcessRunRequest) =>
    requestJson<ProcessRunResponse>("/api/runs/process", {
      method: "POST",
      headers: withUserHeader(userId, {
        "content-type": "application/json"
      }),
      body: JSON.stringify(body)
    }),
  confirmRun: async (userId: string, runId: string, body: ConfirmRunRequest) =>
    requestJson<ProcessRunResponse>(`/api/runs/${encodeURIComponent(runId)}/confirm`, {
      method: "POST",
      headers: withUserHeader(userId, {
        "content-type": "application/json"
      }),
      body: JSON.stringify(body)
    }),
  getRunDetails: async (runId: string) =>
    requestJson<RunDetailsResponse>(`/api/runs/${runId}`, {
      headers: withUserHeader(adminUserId)
    }),
  getAdminUserOverview: async (userId: string, query: AdminUserOverviewQuery) =>
    requestJson<AdminUserOverviewResponse>(`/api/admin/users/${encodeURIComponent(userId)}${buildQueryString(query)}`, {
      headers: withUserHeader(adminUserId)
    }),
  getAdminUsage: async (query: AdminUsageQuery) =>
    requestJson<AdminUsageResponse>(`/api/admin/usage${buildQueryString(query)}`, {
      headers: withUserHeader(adminUserId)
    }),
  getAdminAudit: async (query: AdminAuditQuery) =>
    requestJson<AdminAuditResponse>(`/api/admin/audit${buildQueryString(query)}`, {
      headers: withUserHeader(adminUserId)
    }),
  getAdminBlocked: async (query: AdminBlockedQuery) =>
    requestJson<AdminBlockedResponse>(`/api/admin/blocked${buildQueryString(query)}`, {
      headers: withUserHeader(adminUserId)
    })
};
