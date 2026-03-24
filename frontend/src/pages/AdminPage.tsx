import { useDeferredValue, useEffect, useState, type Dispatch, type SetStateAction } from "react";

import { apiClient, getApiBaseUrl } from "../api/client";
import type {
  AdminAuditQuery,
  AdminAuditResponse,
  AdminBlockedQuery,
  AdminBlockedResponse,
  AdminUserOverviewResponse,
  AdminUsageQuery,
  AdminUsageResponse,
  RunDetailsResponse
} from "../api/types";
import { AdminMetricCard } from "../components/AdminMetricCard";
import { AdminSidebar, type AdminSection } from "../components/AdminSidebar";
import { DataTable } from "../components/DataTable";
import { DecisionBadge } from "../components/DecisionBadge";
import { Modal } from "../components/Modal";
import { PaginationControls } from "../components/PaginationControls";
import { RunDetailsPanel } from "../components/RunDetailsPanel";
import { SectionCard } from "../components/SectionCard";
import { StatusMessage } from "../components/StatusMessage";
import { UserOverviewPanel } from "../components/UserOverviewPanel";
import {
  formatCurrencyEUR,
  formatDateTime,
  formatDurationMs,
  formatNumber,
  formatPercent
} from "../utils/format";

const emptyPageInfo = {
  page: 1,
  limit: 5,
  totalItems: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false
};

const emptyUsageResponse: AdminUsageResponse = {
  items: [],
  pageInfo: emptyPageInfo,
  summary: {
    totalUsers: 0,
    totalRuns: 0,
    allowedRuns: 0,
    blockedRuns: 0,
    estimatedInputTokens: 0,
    estimatedOutputTokens: 0,
    estimatedCostEUR: 0,
    avgProcessingMs: 0
  }
};

const emptyAuditResponse: AdminAuditResponse = {
  items: [],
  pageInfo: emptyPageInfo
};

const emptyBlockedResponse: AdminBlockedResponse = {
  items: [],
  pageInfo: emptyPageInfo
};

const emptyUserOverviewResponse: AdminUserOverviewResponse = {
  user: {
    userId: "",
    displayName: null,
    role: null,
    active: null,
    dailyRequestLimit: null
  },
  summary: {
    totalRuns: 0,
    allowedRuns: 0,
    blockedRuns: 0,
    estimatedInputTokens: 0,
    estimatedOutputTokens: 0,
    estimatedCostEUR: 0,
    avgProcessingMs: 0,
    lastRunAt: null
  },
  recentRuns: {
    items: [],
    pageInfo: {
      page: 1,
      limit: 8,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false
    }
  },
  blockedEvents: {
    items: [],
    pageInfo: {
      page: 1,
      limit: 6,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false
    }
  }
};

const usageSortOptions = [
  { value: "totalRuns", label: "Runs" },
  { value: "estimatedCostEUR", label: "Estimated spend" },
  { value: "blockedRuns", label: "Blocked runs" },
  { value: "avgProcessingMs", label: "Avg processing" },
  { value: "displayName", label: "Display name" }
] as const;

const getSectionFromHash = (): AdminSection => {
  const rawHash = window.location.hash.replace(/^#/, "");
  const candidate = rawHash.toLowerCase();

  if (candidate === "runs" || candidate === "audits" || candidate === "events" || candidate === "users") {
    return candidate;
  }

  return "overview";
};

export function AdminPage() {
  const [section, setSection] = useState<AdminSection>(getSectionFromHash);
  const [usageResponse, setUsageResponse] = useState<AdminUsageResponse>(emptyUsageResponse);
  const [auditResponse, setAuditResponse] = useState<AdminAuditResponse>(emptyAuditResponse);
  const [blockedResponse, setBlockedResponse] = useState<AdminBlockedResponse>(emptyBlockedResponse);
  const [usageQuery, setUsageQuery] = useState<AdminUsageQuery>({
    page: 1,
    limit: 5,
    q: "",
    sortBy: "totalRuns",
    sortOrder: "desc"
  });
  const [auditQuery, setAuditQuery] = useState<AdminAuditQuery>({
    page: 1,
    limit: 6,
    q: "",
    userId: "",
    status: ""
  });
  const [blockedQuery, setBlockedQuery] = useState<AdminBlockedQuery>({
    page: 1,
    limit: 6,
    q: "",
    controlType: undefined,
    eventType: ""
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRunDetails, setSelectedRunDetails] = useState<RunDetailsResponse | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userOverviewData, setUserOverviewData] = useState<AdminUserOverviewResponse | null>(null);
  const [isUserOverviewLoading, setIsUserOverviewLoading] = useState(false);
  const [userOverviewError, setUserOverviewError] = useState<string | null>(null);
  const [userOverviewQuery, setUserOverviewQuery] = useState({
    runsPage: 1,
    runsLimit: 8,
    blockedPage: 1,
    blockedLimit: 6
  });

  const deferredUsageSearch = useDeferredValue(usageQuery.q ?? "");
  const deferredAuditSearch = useDeferredValue(auditQuery.q ?? "");
  const deferredBlockedSearch = useDeferredValue(blockedQuery.q ?? "");

  const loadAdminData = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [usage, audit, blocked] = await Promise.all([
        apiClient.getAdminUsage({
          ...usageQuery,
          q: deferredUsageSearch || undefined
        }),
        apiClient.getAdminAudit({
          ...auditQuery,
          q: deferredAuditSearch || undefined,
          userId: auditQuery.userId?.trim() || undefined,
          status: auditQuery.status?.trim() || undefined
        }),
        apiClient.getAdminBlocked({
          ...blockedQuery,
          q: deferredBlockedSearch || undefined,
          eventType: blockedQuery.eventType?.trim() || undefined
        })
      ]);

      setUsageResponse(usage);
      setAuditResponse(audit);
      setBlockedResponse(blocked);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load admin data.");
    } finally {
      setIsLoading(false);
    }
  };

  const loadRunDetails = async (runId: string) => {
    try {
      setSelectedRunId(runId);
      setIsDetailsLoading(true);
      setDetailsError(null);
      const details = await apiClient.getRunDetails(runId);
      setSelectedRunDetails(details);
    } catch (requestError) {
      setSelectedRunDetails(null);
      setDetailsError(requestError instanceof Error ? requestError.message : "Unable to load run details.");
    } finally {
      setIsDetailsLoading(false);
    }
  };

  const openUserOverview = (userId: string) => {
    setSelectedUserId(userId);
    setUserOverviewQuery({
      runsPage: 1,
      runsLimit: 8,
      blockedPage: 1,
      blockedLimit: 6
    });
  };

  useEffect(() => {
    const handleHashChange = () => {
      setSection(getSectionFromHash());
    };

    window.addEventListener("hashchange", handleHashChange);

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [
    usageQuery.page,
    usageQuery.limit,
    usageQuery.sortBy,
    usageQuery.sortOrder,
    deferredUsageSearch,
    auditQuery.page,
    auditQuery.limit,
    auditQuery.userId,
    auditQuery.decision,
    auditQuery.status,
    deferredAuditSearch,
    blockedQuery.page,
    blockedQuery.limit,
    blockedQuery.controlType,
    blockedQuery.eventType,
    deferredBlockedSearch
  ]);

  useEffect(() => {
    const loadUserOverview = async () => {
      if (!selectedUserId) {
        return;
      }

      try {
        setIsUserOverviewLoading(true);
        setUserOverviewError(null);
        const payload = await apiClient.getAdminUserOverview(selectedUserId, userOverviewQuery);
        setUserOverviewData(payload);
      } catch (requestError) {
        setUserOverviewData(null);
        setUserOverviewError(
          requestError instanceof Error ? requestError.message : "Unable to load user overview."
        );
      } finally {
        setIsUserOverviewLoading(false);
      }
    };

    void loadUserOverview();
  }, [selectedUserId, userOverviewQuery]);

  const handleSectionChange = (nextSection: AdminSection) => {
    setSection(nextSection);
    window.history.replaceState(null, "", `/admin#${nextSection}`);
  };

  const latestBlocked = blockedResponse.items[0] ?? null;
  const latestRun = auditResponse.items[0] ?? null;
  const topUsageUser = usageResponse.items[0] ?? null;
  const topSpendUser =
    [...usageResponse.items].sort(
      (left, right) => right.estimatedCostEUR - left.estimatedCostEUR || left.userId.localeCompare(right.userId)
    )[0] ?? null;

  return (
    <div className="grid gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
      <AdminSidebar section={section} onSectionChange={handleSectionChange} />

      <div className="flex flex-col gap-6">
        <SectionCard
          title="Admin Workspace"
          description={`Operational views powered by ${getApiBaseUrl()}/api/admin/* and /api/runs/:runId using the seeded demo admin identity.`}
          actions={
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void loadAdminData()}
                disabled={isLoading}
                className="inline-flex items-center justify-center rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-black/40"
              >
                {isLoading ? "Refreshing..." : "Refresh Data"}
              </button>
            </div>
          }
        >
          {section === "overview" ? (
            <OverviewSection
              usageResponse={usageResponse}
              blockedResponse={blockedResponse}
              latestBlocked={latestBlocked}
              latestRun={latestRun}
              topUsageUser={topUsageUser}
              topSpendUser={topSpendUser}
              isLoading={isLoading}
              error={error}
              onRunSelect={loadRunDetails}
              onUserSelect={openUserOverview}
            />
          ) : null}

          {section === "runs" ? (
            <RunsSection
              auditResponse={auditResponse}
              isLoading={isLoading}
              error={error}
              onRunSelect={loadRunDetails}
              onAuditQueryChange={setAuditQuery}
              auditQuery={auditQuery}
            />
          ) : null}

          {section === "audits" ? (
            <AuditsSection
              auditResponse={auditResponse}
              isLoading={isLoading}
              error={error}
              onRunSelect={loadRunDetails}
              auditQuery={auditQuery}
              onAuditQueryChange={setAuditQuery}
            />
          ) : null}

          {section === "events" ? (
            <EventsSection
              blockedResponse={blockedResponse}
              isLoading={isLoading}
              error={error}
              onRunSelect={loadRunDetails}
              blockedQuery={blockedQuery}
              onBlockedQueryChange={setBlockedQuery}
            />
          ) : null}

          {section === "users" ? (
            <UsersSection
              usageResponse={usageResponse}
              isLoading={isLoading}
              error={error}
              usageQuery={usageQuery}
              onUsageQueryChange={setUsageQuery}
              onUserSelect={openUserOverview}
            />
          ) : null}

        </SectionCard>
      </div>

      <Modal
        title={selectedRunId ? `Run Inspection · ${selectedRunId}` : "Run Inspection"}
        description="Detailed persisted run state, governance outcome, matches, extraction, and integrations."
        isOpen={selectedRunId !== null}
        onClose={() => {
          setSelectedRunId(null);
          setSelectedRunDetails(null);
          setDetailsError(null);
        }}
        widthClassName="max-w-7xl"
      >
        <RunDetailsPanel
          runDetails={selectedRunDetails}
          isLoading={isDetailsLoading}
          error={detailsError}
          onClose={() => {
            setSelectedRunId(null);
            setSelectedRunDetails(null);
            setDetailsError(null);
          }}
        />
      </Modal>

      <Modal
        title={selectedUserId ? `User Overview · ${selectedUserId}` : "User Overview"}
        description="Full request and governance footprint for the selected user."
        isOpen={selectedUserId !== null}
        onClose={() => {
          setSelectedUserId(null);
          setUserOverviewData(null);
          setUserOverviewError(null);
        }}
        widthClassName="max-w-7xl"
      >
        <UserOverviewPanel
          data={userOverviewData ?? emptyUserOverviewResponse}
          isLoading={isUserOverviewLoading}
          error={userOverviewError}
          onRunsPageChange={(page) =>
            setUserOverviewQuery((currentValue) => ({
              ...currentValue,
              runsPage: page
            }))
          }
          onRunsLimitChange={(limit) =>
            setUserOverviewQuery((currentValue) => ({
              ...currentValue,
              runsLimit: limit,
              runsPage: 1
            }))
          }
          onBlockedPageChange={(page) =>
            setUserOverviewQuery((currentValue) => ({
              ...currentValue,
              blockedPage: page
            }))
          }
          onBlockedLimitChange={(limit) =>
            setUserOverviewQuery((currentValue) => ({
              ...currentValue,
              blockedLimit: limit,
              blockedPage: 1
            }))
          }
          onRunSelect={(runId) => void loadRunDetails(runId)}
        />
      </Modal>
    </div>
  );
}

function OverviewSection({
  usageResponse,
  blockedResponse,
  latestBlocked,
  latestRun,
  topUsageUser,
  topSpendUser,
  isLoading,
  error,
  onRunSelect,
  onUserSelect
}: {
  usageResponse: AdminUsageResponse;
  blockedResponse: AdminBlockedResponse;
  latestBlocked: AdminBlockedResponse["items"][number] | null;
  latestRun: AdminAuditResponse["items"][number] | null;
  topUsageUser: AdminUsageResponse["items"][number] | null;
  topSpendUser: AdminUsageResponse["items"][number] | null;
  isLoading: boolean;
  error: string | null;
  onRunSelect: (runId: string) => void;
  onUserSelect: (userId: string) => void;
}) {
  if (error) {
    return <StatusMessage tone="error" message={error} />;
  }

  return (
    <div className="flex flex-col gap-6">
      {isLoading ? <StatusMessage tone="info" message="Refreshing admin overview..." /> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          eyebrow="Usage"
          value={formatNumber(usageResponse.summary.totalRuns)}
          caption={`${formatNumber(usageResponse.summary.totalUsers)} users in the current usage result set.`}
        />
        <AdminMetricCard
          eyebrow="Spend"
          value={formatCurrencyEUR(usageResponse.summary.estimatedCostEUR)}
          caption={`${formatNumber(usageResponse.summary.estimatedInputTokens)} input tokens and ${formatNumber(usageResponse.summary.estimatedOutputTokens)} output tokens estimated.`}
        />
        <AdminMetricCard
          eyebrow="Blocked Rate"
          value={formatPercent(
            usageResponse.summary.totalRuns === 0
              ? 0
              : usageResponse.summary.blockedRuns / usageResponse.summary.totalRuns
          )}
          caption={`${formatNumber(blockedResponse.pageInfo.totalItems)} blocked events available for inspection.`}
          tone={usageResponse.summary.blockedRuns > 0 ? "warning" : "default"}
        />
        <AdminMetricCard
          eyebrow="Runtime"
          value={formatDurationMs(usageResponse.summary.avgProcessingMs)}
          caption={`${formatNumber(usageResponse.summary.allowedRuns)} allowed runs in the current result set.`}
          tone="success"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <SpotlightPanel
          title="Resource Leaders"
          items={[
            {
              label: "Volume Leader",
              primary: topUsageUser?.displayName ?? topUsageUser?.userId ?? "No data",
              secondary: topUsageUser
                ? `${formatNumber(topUsageUser.totalRuns)} runs • ${formatCurrencyEUR(topUsageUser.estimatedCostEUR)}`
                : "No usage data yet.",
              onClick: topUsageUser ? () => onUserSelect(topUsageUser.userId) : undefined
            },
            {
              label: "Spend Leader",
              primary: topSpendUser?.displayName ?? topSpendUser?.userId ?? "No data",
              secondary: topSpendUser
                ? `${formatCurrencyEUR(topSpendUser.estimatedCostEUR)} • ${formatNumber(topSpendUser.estimatedOutputTokens)} output tokens`
                : "No spend data yet.",
              onClick: topSpendUser ? () => onUserSelect(topSpendUser.userId) : undefined
            }
          ]}
        />
        <SpotlightPanel
          title="Latest Signals"
          items={[
            {
              label: "Latest Run",
              primary: latestRun?.runId ?? "No runs yet",
              secondary: latestRun
                ? `${latestRun.finalDecision ?? "pending"} • ${formatDateTime(latestRun.createdAt)}`
                : "Submit requests to populate run activity.",
              onClick: latestRun ? () => onRunSelect(latestRun.runId) : undefined
            },
            {
              label: "Latest Block",
              primary: latestBlocked?.eventType ?? "No blocked events",
              secondary: latestBlocked
                ? `${latestBlocked.controlType} • ${formatDateTime(latestBlocked.createdAt)}`
                : "No blocked governance events yet.",
              onClick: latestBlocked ? () => onRunSelect(latestBlocked.runId) : undefined
            }
          ]}
        />
      </div>
    </div>
  );
}

function RunsSection({
  auditResponse,
  isLoading,
  error,
  onRunSelect,
  auditQuery,
  onAuditQueryChange
}: {
  auditResponse: AdminAuditResponse;
  isLoading: boolean;
  error: string | null;
  onRunSelect: (runId: string) => void;
  auditQuery: AdminAuditQuery;
  onAuditQueryChange: Dispatch<SetStateAction<AdminAuditQuery>>;
}) {
  if (error) {
    return <StatusMessage tone="error" message={error} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionIntro
        eyebrow="Runs"
        title="Recent Processing Runs"
        description="A lighter operational view for scanning recent requests before opening the full inspection modal."
      />

      <div className="flex flex-wrap gap-3">
        <SearchInput
          label="Search runs"
          value={auditQuery.q ?? ""}
          onChange={(value) =>
            onAuditQueryChange((currentValue) => ({
              ...currentValue,
              q: value,
              page: 1
            }))
          }
          placeholder="Search run ID or decision reason"
        />
      </div>

      {isLoading ? <StatusMessage tone="info" message="Loading recent runs..." /> : null}

      <div className="grid gap-4 xl:grid-cols-2">
        {auditResponse.items.length === 0 ? (
          <StatusMessage tone="info" message="No runs match the current filters." />
        ) : (
          auditResponse.items.map((item) => (
            <button
              key={item.runId}
              type="button"
              onClick={() => onRunSelect(item.runId)}
              className="rounded-[1.6rem] border border-black/10 bg-white p-5 text-left shadow-[0_20px_70px_rgba(17,17,17,0.06)] transition hover:border-black/20 hover:bg-black/[0.02]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-ink">{item.runId}</p>
                  <p className="mt-1 text-sm text-steel">{formatDateTime(item.createdAt)}</p>
                </div>
                <DecisionBadge decision={item.finalDecision} />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm text-steel">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-steel">User</p>
                  <p className="mt-1 text-sm text-ink">{item.triggeredByUserId ?? "Unknown"}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-steel">Cost</p>
                  <p className="mt-1 text-sm text-ink">{formatCurrencyEUR(item.estimatedCostEUR)}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-steel">
                {item.decisionReason ?? "No decision reason stored."}
              </p>
            </button>
          ))
        )}
      </div>

      <PaginationControls
        pageInfo={auditResponse.pageInfo}
        onPageChange={(page) =>
          onAuditQueryChange((currentValue) => ({
            ...currentValue,
            page
          }))
        }
        onLimitChange={(limit) =>
          onAuditQueryChange((currentValue) => ({
            ...currentValue,
            limit,
            page: 1
          }))
        }
        limitOptions={[4, 6, 12]}
      />
    </div>
  );
}

function AuditsSection({
  auditResponse,
  isLoading,
  error,
  onRunSelect,
  auditQuery,
  onAuditQueryChange
}: {
  auditResponse: AdminAuditResponse;
  isLoading: boolean;
  error: string | null;
  onRunSelect: (runId: string) => void;
  auditQuery: AdminAuditQuery;
  onAuditQueryChange: React.Dispatch<React.SetStateAction<AdminAuditQuery>>;
}) {
  return (
    <div className="flex flex-col gap-6">
      <SectionIntro
        eyebrow="Audits"
        title="Audit Log"
        description="Newest-first operational ledger with filters for user, status, and decision outcome."
      />

      <div className="grid gap-3 lg:grid-cols-4">
        <SearchInput
          label="Search"
          value={auditQuery.q ?? ""}
          onChange={(value) =>
            onAuditQueryChange((currentValue) => ({
              ...currentValue,
              q: value,
              page: 1
            }))
          }
          placeholder="Run ID or decision reason"
        />
        <InputLikeFilter
          label="User ID"
          value={auditQuery.userId ?? ""}
          onChange={(value) =>
            onAuditQueryChange((currentValue) => ({
              ...currentValue,
              userId: value,
              page: 1
            }))
          }
          placeholder="u-analyst-1"
        />
        <SelectFilter
          label="Decision"
          value={auditQuery.decision ?? ""}
          onChange={(value) =>
            onAuditQueryChange((currentValue) => ({
              ...currentValue,
              decision: value === "" ? undefined : (value as "allowed" | "blocked"),
              page: 1
            }))
          }
          options={[
            { value: "", label: "All decisions" },
            { value: "allowed", label: "Allowed" },
            { value: "blocked", label: "Blocked" }
          ]}
        />
        <InputLikeFilter
          label="Status"
          value={auditQuery.status ?? ""}
          onChange={(value) =>
            onAuditQueryChange((currentValue) => ({
              ...currentValue,
              status: value,
              page: 1
            }))
          }
          placeholder="completed"
        />
      </div>

      {error ? <StatusMessage tone="error" message={error} /> : null}
      {isLoading ? <StatusMessage tone="info" message="Refreshing audit log..." /> : null}

      <DataTable
        title="Audit Entries"
        description="Click any row to inspect the full persisted run."
        items={auditResponse.items}
        columns={[
          {
            key: "run",
            header: "Run",
            render: (item) => (
              <div>
                <p className="font-semibold text-ink">{item.runId}</p>
                <p className="mt-1 text-xs text-steel">{formatDateTime(item.createdAt)}</p>
              </div>
            )
          },
          {
            key: "decision",
            header: "Decision",
            render: (item) => <DecisionBadge decision={item.finalDecision} />
          },
          {
            key: "user",
            header: "User",
            render: (item) => item.triggeredByUserId ?? "Unknown"
          },
          {
            key: "reason",
            header: "Reason",
            render: (item) => <div className="max-w-md leading-6 text-steel">{item.decisionReason ?? "No reason stored."}</div>
          },
          {
            key: "cost",
            header: "Estimated Cost",
            align: "right",
            render: (item) => formatCurrencyEUR(item.estimatedCostEUR)
          }
        ]}
        emptyMessage="No audit entries match the current filters."
        getRowKey={(item) => item.runId}
        onRowClick={(item) => void onRunSelect(item.runId)}
        footer={
          <PaginationControls
            pageInfo={auditResponse.pageInfo}
            onPageChange={(page) =>
              onAuditQueryChange((currentValue) => ({
                ...currentValue,
                page
              }))
            }
            onLimitChange={(limit) =>
              onAuditQueryChange((currentValue) => ({
                ...currentValue,
                limit,
                page: 1
              }))
            }
            limitOptions={[6, 12, 24]}
          />
        }
      />
    </div>
  );
}

function EventsSection({
  blockedResponse,
  isLoading,
  error,
  onRunSelect,
  blockedQuery,
  onBlockedQueryChange
}: {
  blockedResponse: AdminBlockedResponse;
  isLoading: boolean;
  error: string | null;
  onRunSelect: (runId: string) => void;
  blockedQuery: AdminBlockedQuery;
  onBlockedQueryChange: Dispatch<SetStateAction<AdminBlockedQuery>>;
}) {
  return (
    <div className="flex flex-col gap-6">
      <SectionIntro
        eyebrow="Events"
        title="Blocked Events"
        description="Governance, security, and budget blocks with newest-first review and run drill-down."
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <SearchInput
          label="Search"
          value={blockedQuery.q ?? ""}
          onChange={(value) =>
            onBlockedQueryChange((currentValue) => ({
              ...currentValue,
              q: value,
              page: 1
            }))
          }
          placeholder="Run ID, reason, or event type"
        />
        <SelectFilter
          label="Control Type"
          value={blockedQuery.controlType ?? ""}
          onChange={(value) =>
            onBlockedQueryChange((currentValue) => ({
              ...currentValue,
              controlType: value === "" ? undefined : (value as AdminBlockedQuery["controlType"]),
              page: 1
            }))
          }
          options={[
            { value: "", label: "All controls" },
            { value: "policy", label: "Policy" },
            { value: "budget", label: "Budget" },
            { value: "security", label: "Security" },
            { value: "audit", label: "Audit" }
          ]}
        />
        <InputLikeFilter
          label="Event Type"
          value={blockedQuery.eventType ?? ""}
          onChange={(value) =>
            onBlockedQueryChange((currentValue) => ({
              ...currentValue,
              eventType: value,
              page: 1
            }))
          }
          placeholder="employee_match_ambiguous"
        />
      </div>

      {error ? <StatusMessage tone="error" message={error} /> : null}
      {isLoading ? <StatusMessage tone="info" message="Refreshing blocked events..." /> : null}

      <DataTable
        title="Blocked Event Ledger"
        description="Click any event row to inspect the associated run."
        items={blockedResponse.items}
        columns={[
          {
            key: "event",
            header: "Event",
            render: (item) => (
              <div>
                <p className="font-semibold text-ink">{item.eventType}</p>
                <p className="mt-1 text-xs text-steel">{formatDateTime(item.createdAt)}</p>
              </div>
            )
          },
          {
            key: "control",
            header: "Control",
            render: (item) => (
              <span className="rounded-full bg-[#fff1cf] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#8f5d15]">
                {item.controlType}
              </span>
            )
          },
          {
            key: "reason",
            header: "Reason",
            render: (item) => <div className="max-w-md leading-6 text-steel">{item.reason}</div>
          },
          {
            key: "run",
            header: "Run",
            render: (item) => item.runId
          }
        ]}
        emptyMessage="No blocked events match the current filters."
        getRowKey={(item) => `${item.runId}-${item.eventType}-${item.createdAt ?? ""}`}
        onRowClick={(item) => void onRunSelect(item.runId)}
        footer={
          <PaginationControls
            pageInfo={blockedResponse.pageInfo}
            onPageChange={(page) =>
              onBlockedQueryChange((currentValue) => ({
                ...currentValue,
                page
              }))
            }
            onLimitChange={(limit) =>
              onBlockedQueryChange((currentValue) => ({
                ...currentValue,
                limit,
                page: 1
              }))
            }
            limitOptions={[6, 12, 24]}
          />
        }
      />
    </div>
  );
}

function UsersSection({
  usageResponse,
  isLoading,
  error,
  usageQuery,
  onUsageQueryChange,
  onUserSelect
}: {
  usageResponse: AdminUsageResponse;
  isLoading: boolean;
  error: string | null;
  usageQuery: AdminUsageQuery;
  onUsageQueryChange: Dispatch<SetStateAction<AdminUsageQuery>>;
  onUserSelect: (userId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <SectionIntro
        eyebrow="Users"
        title="Usage by User"
        description="Spend, token footprint, blocked volume, and request totals with drill-down into the selected user."
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <SearchInput
          label="Search users"
          value={usageQuery.q ?? ""}
          onChange={(value) =>
            onUsageQueryChange((currentValue) => ({
              ...currentValue,
              q: value,
              page: 1
            }))
          }
          placeholder="Display name or user ID"
        />
        <SelectFilter
          label="Sort By"
          value={usageQuery.sortBy ?? "totalRuns"}
          onChange={(value) =>
            onUsageQueryChange((currentValue) => ({
              ...currentValue,
              sortBy: value as AdminUsageQuery["sortBy"]
            }))
          }
          options={usageSortOptions.map((option) => ({
            value: option.value,
            label: option.label
          }))}
        />
        <SelectFilter
          label="Sort Order"
          value={usageQuery.sortOrder ?? "desc"}
          onChange={(value) =>
            onUsageQueryChange((currentValue) => ({
              ...currentValue,
              sortOrder: value as "asc" | "desc"
            }))
          }
          options={[
            { value: "desc", label: "Descending" },
            { value: "asc", label: "Ascending" }
          ]}
        />
      </div>

      {error ? <StatusMessage tone="error" message={error} /> : null}
      {isLoading ? <StatusMessage tone="info" message="Refreshing user usage..." /> : null}

      <DataTable
        title="Usage by User"
        description="Click any user row to open the full request and governance overview."
        items={usageResponse.items}
        columns={[
          {
            key: "user",
            header: "User",
            render: (item) => (
              <div>
                <p className="font-semibold text-ink">{item.displayName ?? item.userId}</p>
                <p className="mt-1 text-xs text-steel">{item.userId}</p>
              </div>
            )
          },
          {
            key: "runs",
            header: "Runs",
            align: "right",
            render: (item) => formatNumber(item.totalRuns)
          },
          {
            key: "allowedBlocked",
            header: "Allowed / Blocked",
            render: (item) => `${formatNumber(item.allowedRuns)} / ${formatNumber(item.blockedRuns)}`
          },
          {
            key: "tokens",
            header: "Token Footprint",
            render: (item) =>
              `${formatNumber(item.estimatedInputTokens)} in / ${formatNumber(item.estimatedOutputTokens)} out`
          },
          {
            key: "spend",
            header: "Estimated Spend",
            align: "right",
            render: (item) => formatCurrencyEUR(item.estimatedCostEUR)
          }
        ]}
        emptyMessage="No users match the current filters."
        getRowKey={(item) => item.userId}
        onRowClick={(item) => onUserSelect(item.userId)}
        footer={
          <PaginationControls
            pageInfo={usageResponse.pageInfo}
            onPageChange={(page) =>
              onUsageQueryChange((currentValue) => ({
                ...currentValue,
                page
              }))
            }
            onLimitChange={(limit) =>
              onUsageQueryChange((currentValue) => ({
                ...currentValue,
                limit,
                page: 1
              }))
            }
            limitOptions={[5, 10, 20]}
          />
        }
      />
    </div>
  );
}

function SectionIntro({
  eyebrow,
  title,
  description
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-black/8 bg-[linear-gradient(135deg,rgba(194,232,18,0.15),rgba(255,255,255,0.9))] px-5 py-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-steel">{eyebrow}</p>
      <h2 className="mt-3 text-2xl font-semibold text-ink">{title}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-steel">{description}</p>
    </div>
  );
}

function SpotlightPanel({
  title,
  items
}: {
  title: string;
  items: Array<{
    label: string;
    primary: string;
    secondary: string;
    onClick?: () => void;
  }>;
}) {
  return (
    <div className="rounded-[1.6rem] border border-black/10 bg-white p-5 shadow-[0_20px_70px_rgba(17,17,17,0.06)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-steel">{title}</p>
      <div className="mt-4 grid gap-4">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            disabled={!item.onClick}
            className={`rounded-[1.35rem] border px-4 py-4 text-left ${
              item.onClick
                ? "border-black/10 bg-black/[0.02] transition hover:border-black/20 hover:bg-black/[0.03]"
                : "border-black/8 bg-black/[0.015]"
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-steel">{item.label}</p>
            <p className="mt-3 text-base font-semibold text-ink">{item.primary}</p>
            <p className="mt-1 text-sm leading-6 text-steel">{item.secondary}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function SearchInput({
  label,
  value,
  onChange,
  placeholder
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="rounded-[1.1rem] border border-black/10 bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-ink"
      />
    </label>
  );
}

function InputLikeFilter({
  label,
  value,
  onChange,
  placeholder
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return <SearchInput label={label} value={value} onChange={onChange} placeholder={placeholder} />;
}

function SelectFilter({
  label,
  value,
  onChange,
  options
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-[1.1rem] border border-black/10 bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-ink"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
