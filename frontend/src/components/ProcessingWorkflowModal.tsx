import { useEffect, useRef } from "react";

import type { ProcessRunResponse, WorkflowStep } from "../api/types";
import { formatCurrencyEUR } from "../utils/format";
import { Modal } from "./Modal";
import { StatusMessage } from "./StatusMessage";

type ProcessingWorkflowModalProps = {
  isOpen: boolean;
  onClose: () => void;
  workflowSteps: WorkflowStep[];
  result: ProcessRunResponse | null;
  error: string | null;
  isSubmitting: boolean;
  isConfirming: boolean;
  onConfirm: () => void;
};

const countCompleteSteps = (steps: WorkflowStep[]) =>
  steps.filter((step) => step.status === "succeeded" || step.status === "failed" || step.status === "blocked")
    .length;

const getProgressPercent = (steps: WorkflowStep[]) => {
  if (steps.length === 0) {
    return 0;
  }

  return Math.round((countCompleteSteps(steps) / steps.length) * 100);
};

const getStepBadgeClasses = (status: WorkflowStep["status"]) => {
  switch (status) {
    case "succeeded":
      return "border-emerald-300 bg-emerald-50 text-emerald-900";
    case "failed":
    case "blocked":
      return "border-red-300 bg-red-50 text-red-900";
    case "in_progress":
      return "border-sky-300 bg-sky-50 text-sky-900";
    case "awaiting_confirmation":
      return "border-amber-300 bg-amber-50 text-amber-900";
    default:
      return "border-slate-300 bg-white text-slate-700";
  }
};

const getStepBadgeLabel = (status: WorkflowStep["status"]) => {
  switch (status) {
    case "succeeded":
      return "Done";
    case "failed":
      return "Failed";
    case "blocked":
      return "Blocked";
    case "in_progress":
      return "Running";
    case "awaiting_confirmation":
      return "Review";
    default:
      return "Pending";
  }
};

const getStepDotClasses = (status: WorkflowStep["status"]) => {
  switch (status) {
    case "succeeded":
      return "bg-emerald-500";
    case "failed":
    case "blocked":
      return "bg-red-500";
    case "in_progress":
      return "bg-sky-500";
    case "awaiting_confirmation":
      return "bg-amber-500";
    default:
      return "bg-slate-300";
  }
};

const formatChangeValue = (value: string | number | boolean | null) => {
  if (value === null) {
    return null;
  }

  return String(value);
};

const formatChangeSummary = (before: string | number | boolean | null, after: string | number | boolean | null) => {
  const beforeValue = formatChangeValue(before);
  const afterValue = formatChangeValue(after);

  if (beforeValue === null && afterValue !== null) {
    return afterValue;
  }

  if (beforeValue !== null && afterValue === null) {
    return "Cleared";
  }

  if (beforeValue === afterValue) {
    return afterValue ?? "No change";
  }

  return `${beforeValue} -> ${afterValue}`;
};

function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      className={`${className} inline-block animate-spin rounded-full border-2 border-current border-r-transparent`}
      aria-hidden="true"
    />
  );
}

export function ProcessingWorkflowModal({
  isOpen,
  onClose,
  workflowSteps,
  result,
  error,
  isSubmitting,
  isConfirming,
  onConfirm
}: ProcessingWorkflowModalProps) {
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);

  const progressPercent = getProgressPercent(workflowSteps);
  const canConfirm =
    result?.status === "awaiting_confirmation" &&
    result.execution.confirmationRequired &&
    !isSubmitting &&
    !isConfirming;

  useEffect(() => {
    if (!canConfirm) {
      return;
    }

    confirmButtonRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }, [canConfirm]);

  return (
    <Modal
      title="Request Workflow"
      description="Review the actual backend workflow, inspect the change plan, and confirm live updates only when the request is ready."
      isOpen={isOpen}
      onClose={onClose}
      widthClassName="max-w-6xl"
    >
      <div className="flex flex-col gap-6">
        <div className="overflow-hidden rounded-[2rem] border border-sky-100 bg-[linear-gradient(135deg,#fffdf8_0%,#f4f9ff_52%,#ffffff_100%)] shadow-[0_20px_60px_rgba(148,163,184,0.16)]">
          <div className="grid gap-6 px-6 py-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
            <div className="text-slate-900">
              <div className="flex items-center gap-3">
                {(isSubmitting || isConfirming) ? <Spinner className="h-5 w-5 text-sky-700" /> : null}
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-700/80">
                  Live workflow progress
                </p>
              </div>
              <p className="mt-4 max-w-2xl text-3xl font-semibold leading-tight">
                {canConfirm
                  ? "The request is approved and ready for your confirmation."
                  : result?.decision.finalDecision === "blocked"
                    ? "The workflow stopped because a governance or validation control failed."
                    : isSubmitting || isConfirming
                      ? "The backend is currently working through the request."
                      : "Track each stage from intake to execution in one place."}
              </p>
              <div className="mt-6 h-3 overflow-hidden rounded-full bg-sky-100">
                <div
                  className="h-full rounded-full bg-sky-500 transition-[width] duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                <span>{progressPercent}% complete</span>
                <span className="h-1 w-1 rounded-full bg-slate-300" />
                <span>{countCompleteSteps(workflowSteps)} of {workflowSteps.length} steps resolved</span>
              </div>
            </div>

            <div className="rounded-[1.75rem] border border-sky-100 bg-white/95 p-5 text-slate-900 shadow-[0_12px_32px_rgba(148,163,184,0.12)] backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-700/80">Run snapshot</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <SnapshotItem label="Run ID" value={result?.runId ?? "Pending"} />
                <SnapshotItem label="Decision" value={result?.decision.finalDecision ?? "In progress"} />
                <SnapshotItem
                  label="Estimated cost"
                  value={result ? formatCurrencyEUR(result.governance.estimatedCostEUR) : "Pending"}
                />
                <SnapshotItem label="Execution" value={result?.execution.status ?? "not_started"} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(24rem,0.9fr)]">
          <div className="rounded-[1.75rem] border border-sky-100 bg-white p-5 shadow-[0_14px_44px_rgba(148,163,184,0.12)]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-700/80">Workflow timeline</p>
                <p className="mt-2 text-lg font-semibold text-slate-950">Each backend stage and its latest outcome</p>
              </div>
              {(isSubmitting || isConfirming) ? (
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-900">
                  <Spinner className="h-4 w-4 text-sky-700" />
                  Working
                </div>
              ) : null}
            </div>

            <ol className="mt-6 flex flex-col gap-4">
              {workflowSteps.map((step) => (
                <li key={step.key} className="rounded-[1.5rem] border border-sky-100 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-4 shadow-sm">
                  <div className="flex items-start gap-4">
                    <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-50 shadow-sm ring-1 ring-sky-100">
                      {step.status === "in_progress" ? (
                        <Spinner className="h-4 w-4 text-sky-700" />
                      ) : (
                        <span className={`h-3 w-3 rounded-full ${getStepDotClasses(step.status)}`} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-base font-semibold text-slate-950">{step.label}</p>
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${getStepBadgeClasses(step.status)}`}
                        >
                          {getStepBadgeLabel(step.status)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-700">
                        {step.message ?? "No detail recorded yet."}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-col gap-5">
            {isSubmitting ? (
              <StatusMessage
                tone="info"
                message="The backend is still processing this request. Keep this modal open to review the final outcome."
              />
            ) : null}

            {error ? <StatusMessage tone="error" message={error} /> : null}

            {result?.decision.finalDecision === "blocked" ? (
              <StatusMessage tone="error" message={result.decision.reason} />
            ) : null}

            {result ? (
              <div className="rounded-[1.75rem] border border-sky-100 bg-white p-5 shadow-[0_14px_44px_rgba(148,163,184,0.12)]">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-700/80">Run outcome</p>
                <div className="mt-4 flex flex-col gap-3 text-sm">
                  <SummaryRow label="Run ID" value={result.runId} />
                  <SummaryRow label="Decision" value={result.decision.finalDecision} />
                  <SummaryRow label="Reason" value={result.decision.reason} />
                  <SummaryRow label="Message" value={result.message} />
                </div>
              </div>
            ) : null}

            {result?.execution.summary ? (
              <div className="rounded-[1.75rem] border border-sky-100 bg-white p-5 shadow-[0_14px_44px_rgba(148,163,184,0.12)]">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-700/80">Confirmation review</p>
                <p className="mt-3 text-sm leading-7 text-slate-900">{result.execution.summary}</p>

                {result.execution.operations.length > 0 ? (
                  <div className="mt-5 flex flex-col gap-4">
                    {result.execution.operations.map((operation) => (
                      <div
                        key={`${operation.action}-${operation.entityType}-${operation.entityId ?? "new"}`}
                        className="rounded-[1.5rem] border border-sky-100 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-950">{operation.title}</p>
                            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-700/75">
                              {operation.entityType} {operation.entityId ? `• ${operation.entityId}` : "• new record"}
                            </p>
                          </div>
                        </div>

                        <dl className="mt-4 grid gap-3">
                          {operation.changes.map((change) => (
                            <div
                              key={`${operation.title}-${change.field}`}
                              className="flex items-start justify-between gap-4 rounded-2xl border border-sky-100 bg-white px-4 py-3"
                            >
                              <dt className="text-sm font-semibold text-slate-900">{change.field}</dt>
                              <dd className="max-w-[58%] text-right text-sm font-medium text-slate-700">
                                {formatChangeSummary(change.before, change.after)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {canConfirm ? (
              <div className="rounded-[1.75rem] border border-sky-200 bg-[linear-gradient(180deg,#f0f9ff_0%,#ffffff_100%)] p-5 shadow-[0_18px_42px_rgba(59,130,246,0.12)]">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-800">Action required</p>
                <p className="mt-3 text-sm leading-7 text-slate-900">
                  Review the execution summary above. When you confirm, the planned changes will be applied to live records immediately.
                </p>
                <button
                  ref={confirmButtonRef}
                  type="button"
                  onClick={onConfirm}
                  disabled={isConfirming}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-sky-600 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(59,130,246,0.24)] ring-4 ring-sky-100 transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-sky-300 animate-[pulse_2.2s_ease-in-out_infinite]"
                >
                  {isConfirming ? (
                    <>
                      <Spinner className="h-4 w-4 text-white" />
                      Applying Changes...
                    </>
                  ) : (
                    "Confirm And Apply Changes"
                  )}
                </button>
              </div>
            ) : null}

            {result?.execution.status === "applied" ? (
              <StatusMessage tone="info" message="The approved changes were applied successfully." />
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}

type SummaryRowProps = {
  label: string;
  value: string;
};

function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm font-semibold text-slate-900">{label}</span>
      <span className="max-w-[65%] text-right text-sm text-slate-700">{value}</span>
    </div>
  );
}

type SnapshotItemProps = {
  label: string;
  value: string;
};

function SnapshotItem({ label, value }: SnapshotItemProps) {
  return (
    <div className="rounded-[1.25rem] border border-slate-200 bg-white px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-700">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-950">{value}</p>
    </div>
  );
}
