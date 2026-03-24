import type { AdminUserOverviewResponse } from "../api/types";
import { formatCurrencyEUR, formatDateTime, formatDurationMs, formatNumber } from "../utils/format";
import { DecisionBadge } from "./DecisionBadge";
import { PaginationControls } from "./PaginationControls";

type UserOverviewPanelProps = {
  data: AdminUserOverviewResponse | null;
  isLoading: boolean;
  error: string | null;
  onRunsPageChange: (page: number) => void;
  onRunsLimitChange: (limit: number) => void;
  onBlockedPageChange: (page: number) => void;
  onBlockedLimitChange: (limit: number) => void;
  onRunSelect: (runId: string) => void;
};

export function UserOverviewPanel({
  data,
  isLoading,
  error,
  onRunsPageChange,
  onRunsLimitChange,
  onBlockedPageChange,
  onBlockedLimitChange,
  onRunSelect
}: UserOverviewPanelProps) {
  if (isLoading) {
    return <p className="text-sm text-steel">Loading user overview...</p>;
  }

  if (error) {
    return <p className="text-sm text-[#8f3d1e]">{error}</p>;
  }

  if (!data) {
    return <p className="text-sm text-steel">No user overview selected.</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="rounded-[1.6rem] border border-black/10 bg-white p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-steel">User Profile</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <h3 className="text-2xl font-semibold text-ink">
              {data.user.displayName ?? data.user.userId}
            </h3>
            <span className="rounded-full border border-black/10 bg-black/[0.03] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-steel">
              {data.user.role ?? "unknown role"}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
                data.user.active ? "bg-[#f5ffe3] text-[#44610f]" : "bg-[#fff0eb] text-[#8f3d1e]"
              }`}
            >
              {data.user.active ? "active" : "inactive"}
            </span>
          </div>
          <div className="mt-3 grid gap-3 text-sm text-steel sm:grid-cols-2">
            <DetailItem label="User ID" value={data.user.userId} />
            <DetailItem
              label="Daily Request Limit"
              value={
                data.user.dailyRequestLimit !== null ? formatNumber(data.user.dailyRequestLimit) : "Unknown"
              }
            />
            <DetailItem label="Last Run" value={formatDateTime(data.summary.lastRunAt)} />
            <DetailItem label="Average Processing" value={formatDurationMs(data.summary.avgProcessingMs)} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <MetricTile label="Total Runs" value={formatNumber(data.summary.totalRuns)} />
          <MetricTile
            label="Allowed / Blocked"
            value={`${formatNumber(data.summary.allowedRuns)} / ${formatNumber(data.summary.blockedRuns)}`}
          />
          <MetricTile label="Estimated Spend" value={formatCurrencyEUR(data.summary.estimatedCostEUR)} />
          <MetricTile
            label="Input / Output Tokens"
            value={`${formatNumber(data.summary.estimatedInputTokens)} / ${formatNumber(
              data.summary.estimatedOutputTokens
            )}`}
          />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-[1.6rem] border border-black/10 bg-white shadow-[0_20px_70px_rgba(17,17,17,0.06)]">
          <div className="border-b border-black/5 px-5 py-4">
            <h4 className="text-lg font-semibold text-ink">Recent Requests</h4>
            <p className="mt-1 text-sm text-steel">Newest requests for this user. Click any row to inspect the run.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-black/5 text-sm">
              <thead className="bg-black/[0.03] text-left text-steel">
                <tr>
                  <th className="px-5 py-3 font-medium">Run</th>
                  <th className="px-5 py-3 font-medium">Decision</th>
                  <th className="px-5 py-3 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {data.recentRuns.items.map((item) => (
                  <tr
                    key={item.runId}
                    onClick={() => onRunSelect(item.runId)}
                    className="cursor-pointer align-top transition hover:bg-black/[0.025]"
                  >
                    <td className="px-5 py-4">
                      <div className="font-semibold text-ink">{item.runId}</div>
                      <div className="mt-1 text-xs text-steel">{formatDateTime(item.createdAt)}</div>
                    </td>
                    <td className="px-5 py-4">
                      <DecisionBadge decision={item.finalDecision} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="max-w-sm text-sm leading-6 text-steel">
                        {item.decisionReason ?? "No decision reason stored."}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls
            pageInfo={data.recentRuns.pageInfo}
            onPageChange={onRunsPageChange}
            onLimitChange={onRunsLimitChange}
            limitOptions={[4, 8, 12]}
          />
        </section>

        <section className="rounded-[1.6rem] border border-black/10 bg-white shadow-[0_20px_70px_rgba(17,17,17,0.06)]">
          <div className="border-b border-black/5 px-5 py-4">
            <h4 className="text-lg font-semibold text-ink">Blocked Events</h4>
            <p className="mt-1 text-sm text-steel">Governance blocks associated with this user’s requests.</p>
          </div>
          <div className="space-y-3 px-5 py-4">
            {data.blockedEvents.items.length === 0 ? (
              <p className="text-sm text-steel">No blocked events are recorded for this user.</p>
            ) : (
              data.blockedEvents.items.map((item) => (
                <button
                  key={`${item.runId}-${item.eventType}-${item.createdAt ?? ""}`}
                  type="button"
                  onClick={() => onRunSelect(item.runId)}
                  className="w-full rounded-[1.3rem] border border-black/10 bg-black/[0.02] px-4 py-4 text-left transition hover:border-black/20 hover:bg-black/[0.03]"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-full bg-[#fff1cf] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#8f5d15]">
                      {item.controlType}
                    </span>
                    <span className="text-xs text-steel">{formatDateTime(item.createdAt)}</span>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-ink">{item.eventType}</p>
                  <p className="mt-1 text-sm leading-6 text-steel">{item.reason}</p>
                </button>
              ))
            )}
          </div>
          <PaginationControls
            pageInfo={data.blockedEvents.pageInfo}
            onPageChange={onBlockedPageChange}
            onLimitChange={onBlockedLimitChange}
            limitOptions={[3, 6, 12]}
          />
        </section>
      </div>
    </div>
  );
}

type DetailItemProps = {
  label: string;
  value: string;
};

function DetailItem({ label, value }: DetailItemProps) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-steel">{label}</p>
      <p className="mt-1 text-sm font-medium text-ink">{value}</p>
    </div>
  );
}

type MetricTileProps = {
  label: string;
  value: string;
};

function MetricTile({ label, value }: MetricTileProps) {
  return (
    <div className="rounded-[1.35rem] border border-black/10 bg-white p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-steel">{label}</p>
      <p className="mt-3 text-lg font-semibold text-ink">{value}</p>
    </div>
  );
}
