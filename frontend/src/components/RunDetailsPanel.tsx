import type { RunDetailsResponse } from "../api/types";
import { formatCurrencyEUR, formatDateTime, formatDurationMs, formatNumber } from "../utils/format";
import { DecisionBadge } from "./DecisionBadge";
import { JsonPanel } from "./JsonPanel";

type RunDetailsPanelProps = {
  runDetails: RunDetailsResponse | null;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
};

export function RunDetailsPanel({ runDetails, isLoading, error, onClose }: RunDetailsPanelProps) {
  return (
    <div className="flex flex-col gap-5">
      {isLoading ? <p className="text-sm text-steel">Loading selected run details...</p> : null}
      {error ? <p className="text-sm text-[#8f3d1e]">{error}</p> : null}

      {!isLoading && !error && !runDetails ? (
        <p className="text-sm text-steel">
          Select a row from the audit log or blocked events table to inspect the full run.
        </p>
      ) : null}

      {runDetails ? (
        <div className="flex flex-col gap-5">
          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <div className="rounded-[1.5rem] border border-black/10 bg-black/[0.02] p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-steel">Run Overview</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <h3 className="text-xl font-semibold text-ink">{runDetails.runId}</h3>
                <DecisionBadge decision={runDetails.decision.finalDecision} />
              </div>
              <div className="mt-3 grid gap-3 text-sm text-steel sm:grid-cols-2">
                <DetailItem label="User" value={runDetails.triggeredByUserId} />
                <DetailItem label="Status" value={runDetails.status} />
                <DetailItem label="Request Type" value={runDetails.requestType} />
                <DetailItem label="Input Type" value={runDetails.inputType} />
                <DetailItem label="Created" value={formatDateTime(runDetails.createdAt)} />
                <DetailItem label="Updated" value={formatDateTime(runDetails.updatedAt)} />
              </div>
              <p className="mt-4 text-sm leading-7 text-steel">
                {runDetails.summary ?? "No summary stored for this run."}
              </p>
            </div>

            <div className="rounded-[1.5rem] border border-black/10 bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-steel">Governance Outcome</p>
              <p className="mt-4 text-base font-semibold text-ink">
                {runDetails.decision.reason ?? "No deterministic decision reason stored."}
              </p>
              <dl className="mt-4 space-y-3 text-sm text-steel">
                <DetailRow label="Input tokens" value={formatNumber(runDetails.governance.estimatedInputTokens)} />
                <DetailRow label="Output tokens" value={formatNumber(runDetails.governance.estimatedOutputTokens)} />
                <DetailRow label="Estimated cost" value={formatCurrencyEUR(runDetails.governance.estimatedCostEUR)} />
                <DetailRow label="Processing time" value={formatDurationMs(runDetails.governance.processingMs)} />
                <DetailRow
                  label="Slack delivery"
                  value={runDetails.integration.slack?.status ?? "No Slack integration record"}
                />
              </dl>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-[1.5rem] border border-black/10 bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-steel">Matched Entities</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <MatchList title="Employees" items={runDetails.matches.employees} emptyLabel="No employee matches" />
                <MatchList title="Companies" items={runDetails.matches.companies} emptyLabel="No company matches" />
              </div>
            </div>

            <div className="rounded-[1.5rem] border border-black/10 bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-steel">Blocked Event Reasons</p>
              {runDetails.governance.blockedEvents.length === 0 ? (
                <p className="mt-4 text-sm text-steel">No blocked governance events were recorded for this run.</p>
              ) : (
                <ul className="mt-4 space-y-2 text-sm text-steel">
                  {runDetails.governance.blockedEvents.map((reason) => (
                    <li key={reason} className="rounded-2xl bg-black/[0.03] px-3 py-3 leading-6">
                      {reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <JsonPanel
              title="Structured Extraction"
              value={runDetails.structuredExtraction}
              emptyMessage="No structured extraction is stored for this run."
            />
            <JsonPanel
              title="Integration"
              value={runDetails.integration}
              emptyMessage="No integration details are stored for this run."
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium text-steel transition hover:border-black/20 hover:text-ink"
            >
              Clear selection
            </button>
          </div>
        </div>
      ) : null}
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

type DetailRowProps = {
  label: string;
  value: string;
};

function DetailRow({ label, value }: DetailRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt>{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  );
}

type MatchListProps = {
  title: string;
  items: string[];
  emptyLabel: string;
};

function MatchList({ title, items, emptyLabel }: MatchListProps) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-steel">{emptyLabel}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map((item) => (
            <li
              key={item}
              className="rounded-full border border-black/10 bg-black/[0.03] px-3 py-1.5 text-xs font-medium text-ink"
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
