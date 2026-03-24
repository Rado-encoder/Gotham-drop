import { useRef, useState } from "react";

import { apiClient } from "../api/client";
import type { ProcessRunResponse, WorkflowStep } from "../api/types";
import { requestExamples, type RequestExample } from "../data/request-examples";
import { DecisionBadge } from "../components/DecisionBadge";
import { JsonPanel } from "../components/JsonPanel";
import { ProcessingWorkflowModal } from "../components/ProcessingWorkflowModal";
import { SectionCard } from "../components/SectionCard";
import { StatusMessage } from "../components/StatusMessage";
import { UserSelector } from "../components/UserSelector";
import { formatCurrencyEUR, formatNumber } from "../utils/format";

const ACCEPTED_TEXT_FILE_EXTENSIONS = [".txt"];
const MAX_UPLOAD_FILE_SIZE_BYTES = 64 * 1024;
const MAX_INPUT_TEXT_LENGTH = 10_000;

const normalizeUploadedText = (value: string) => value.replace(/\r\n?/g, "\n");

const hasAcceptedTextExtension = (fileName: string) =>
  ACCEPTED_TEXT_FILE_EXTENSIONS.some((extension) => fileName.toLowerCase().endsWith(extension));

const createInitialWorkflowSteps = (): WorkflowStep[] => [
  {
    key: "request_received",
    label: "Request received",
    status: "succeeded",
    message: "The request was submitted from the user console.",
    startedAt: null,
    completedAt: null
  },
  {
    key: "pre_ai_governance",
    label: "Pre-AI governance",
    status: "in_progress",
    message: "Evaluating payload, secret-detection, and budget controls.",
    startedAt: null,
    completedAt: null
  },
  {
    key: "ai_extraction",
    label: "AI extraction",
    status: "pending",
    message: "Waiting for structured extraction.",
    startedAt: null,
    completedAt: null
  },
  {
    key: "entity_resolution",
    label: "Entity resolution",
    status: "pending",
    message: "Waiting for exact employee/company lookup.",
    startedAt: null,
    completedAt: null
  },
  {
    key: "policy_evaluation",
    label: "Policy evaluation",
    status: "pending",
    message: "Waiting for deterministic governance checks.",
    startedAt: null,
    completedAt: null
  },
  {
    key: "confirmation",
    label: "User confirmation",
    status: "pending",
    message: "Waiting for review outcome.",
    startedAt: null,
    completedAt: null
  },
  {
    key: "apply_changes",
    label: "Apply changes",
    status: "pending",
    message: "No live data changes have been attempted yet.",
    startedAt: null,
    completedAt: null
  }
];

const markWorkflowStep = (
  steps: WorkflowStep[],
  stepKey: string,
  status: WorkflowStep["status"],
  message: string
) =>
  steps.map((step) =>
    step.key === stepKey
      ? {
          ...step,
          status,
          message
        }
      : step
  );

export function UserPage() {
  const requestTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("u-analyst-1");
  const [customUserId, setCustomUserId] = useState("");
  const [inputText, setInputText] = useState("");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [activeExampleId, setActiveExampleId] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessRunResponse | null>(null);
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStep[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [isWorkflowModalOpen, setIsWorkflowModalOpen] = useState(false);

  const resolvedUserId = selectedUserId === "__custom__" ? customUserId.trim() : selectedUserId;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    if (!hasAcceptedTextExtension(file.name)) {
      setError("Only plain text files with a .txt extension are supported.");
      return;
    }

    if (file.type && file.type !== "text/plain") {
      setError("The selected file is not a plain text file.");
      return;
    }

    if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
      setError(`The selected file is too large. Upload a file smaller than ${Math.round(MAX_UPLOAD_FILE_SIZE_BYTES / 1024)} KB.`);
      return;
    }

    try {
      const fileText = normalizeUploadedText(await file.text());

      if (!fileText.trim()) {
        setError("The selected text file is empty.");
        return;
      }

      if (fileText.length > MAX_INPUT_TEXT_LENGTH) {
        setError(`The selected text file is too long. Keep uploaded text under ${formatNumber(MAX_INPUT_TEXT_LENGTH)} characters.`);
        return;
      }

      setInputText(fileText);
      setSelectedFileName(file.name);
      setActiveExampleId(null);
      setError(null);
    } catch {
      setError("Unable to read the selected text file.");
    }
  };

  const applyExample = (example: RequestExample) => {
    setActiveExampleId(example.id);
    setSelectedUserId(example.suggestedUserId);
    setCustomUserId("");
    setSelectedFileName(null);
    setInputText(example.inputText);
    setError(null);

    window.requestAnimationFrame(() => {
      requestTextareaRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      requestTextareaRef.current?.focus();
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!resolvedUserId) {
      setError("Select a user before continuing.");
      return;
    }

    if (!inputText.trim()) {
      setError("Add a request before continuing.");
      return;
    }

    if (inputText.length > MAX_INPUT_TEXT_LENGTH) {
      setError(`Keep request text under ${formatNumber(MAX_INPUT_TEXT_LENGTH)} characters.`);
      return;
    }

    const initialSteps = createInitialWorkflowSteps();

    try {
      setIsSubmitting(true);
      setError(null);
      setWorkflowError(null);
      setResult(null);
      setWorkflowSteps(initialSteps);
      setIsWorkflowModalOpen(true);

      const payload = await apiClient.processRun(resolvedUserId, {
        inputText,
        inputType: "text"
      });

      setResult(payload);
      setWorkflowSteps(payload.workflow.steps);
    } catch (requestError) {
      const message =
        requestError instanceof Error ? requestError.message : "Unable to process request.";
      setError(message);
      setWorkflowError(message);
      setWorkflowSteps(markWorkflowStep(initialSteps, "pre_ai_governance", "failed", message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirm = async () => {
    if (!result || !resolvedUserId) {
      return;
    }

    const optimisticSteps = markWorkflowStep(
      markWorkflowStep(
        result.workflow.steps,
        "confirmation",
        "succeeded",
        "Confirmation submitted from the user console."
      ),
      "apply_changes",
      "in_progress",
      "Applying confirmed changes to live data."
    );

    try {
      setIsConfirming(true);
      setWorkflowError(null);
      setWorkflowSteps(optimisticSteps);

      const payload = await apiClient.confirmRun(resolvedUserId, result.runId, {
        confirm: true
      });

      setResult(payload);
      setWorkflowSteps(payload.workflow.steps);
    } catch (requestError) {
      const message =
        requestError instanceof Error ? requestError.message : "Unable to apply confirmed changes.";
      setWorkflowError(message);
      setWorkflowSteps(markWorkflowStep(optimisticSteps, "apply_changes", "failed", message));
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <>
      <div className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(21rem,0.85fr)]">
          <div className="space-y-6">
            <SectionCard title="Try an example" description="Pick one to load it into the editor instantly.">
              <div className="grid gap-3 md:grid-cols-2">
                {requestExamples.map((example) => {
                  const isActive = activeExampleId === example.id;

                  return (
                    <button
                      key={example.id}
                      type="button"
                      onClick={() => applyExample(example)}
                      className={`rounded-[1.5rem] border px-4 py-4 text-left transition ${
                        isActive
                          ? "border-sky-300 bg-[linear-gradient(180deg,#eff6ff_0%,#ffffff_100%)] text-slate-900 shadow-[0_18px_40px_rgba(59,130,246,0.14)]"
                          : "border-slate-200 bg-white hover:border-sky-200 hover:bg-sky-50/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className={`text-sm font-semibold ${isActive ? "text-slate-950" : "text-slate-900"}`}>
                            {example.title}
                          </p>
                          <p className={`mt-2 text-sm leading-6 ${isActive ? "text-slate-600" : "text-slate-600"}`}>
                            {example.description}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${
                            isActive
                              ? example.category === "Allowed"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                              : example.category === "Allowed"
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {example.category}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </SectionCard>

            <SectionCard
              title="Compose request"
              description="Choose a user, then paste text or load a plain text file."
            >
              <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
                <UserSelector
                  selectedUserId={selectedUserId}
                  customUserId={customUserId}
                  onSelectedUserIdChange={setSelectedUserId}
                  onCustomUserIdChange={setCustomUserId}
                />

                <div className="rounded-[1.5rem] border border-slate-200 bg-[#f8fbff] p-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Upload text file</p>
                      <p className="mt-1 text-sm text-slate-600">
                        One `.txt` file, up to {Math.round(MAX_UPLOAD_FILE_SIZE_BYTES / 1024)} KB.
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:border-sky-200 hover:bg-sky-50/50">
                      <input
                        type="file"
                        accept=".txt,text/plain"
                        className="sr-only"
                        onChange={(nextEvent) => {
                          void handleFileChange(nextEvent);
                        }}
                      />
                      Choose file
                    </label>
                  </div>

                  {selectedFileName ? (
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <span className="rounded-full bg-white px-3 py-1 text-sm font-medium text-slate-900 ring-1 ring-slate-200">
                        {selectedFileName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFileName(null);
                          setInputText("");
                          setActiveExampleId(null);
                        }}
                        className="text-sm font-semibold text-slate-600 transition hover:text-slate-900"
                      >
                        Clear
                      </button>
                    </div>
                  ) : null}
                </div>

                <label className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-900">Request</span>
                    <span className="text-xs font-medium text-slate-600">
                      {formatNumber(inputText.length)} / {formatNumber(MAX_INPUT_TEXT_LENGTH)}
                    </span>
                  </div>
                  <textarea
                    ref={requestTextareaRef}
                    value={inputText}
                    onChange={(event) => {
                      setInputText(event.target.value);
                      setActiveExampleId(null);
                    }}
                    rows={14}
                    placeholder="Paste a request here or load one from the examples above."
                    className="min-h-[22rem] rounded-[1.5rem] border border-slate-200 bg-white px-4 py-4 text-sm leading-7 text-slate-900 outline-none transition focus:border-sky-300 focus:ring-4 focus:ring-sky-100"
                  />
                </label>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-slate-600">
                    Allowed requests pause for confirmation before any live change is applied.
                  </p>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center justify-center rounded-full bg-sky-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(2,132,199,0.24)] transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                  >
                    {isSubmitting ? "Processing..." : "Review Request"}
                  </button>
                </div>

                {error ? <StatusMessage tone="error" message={error} /> : null}
              </form>
            </SectionCard>
          </div>

          <div className="space-y-6">
            <SectionCard
              title="Latest result"
              description={result ? "The most recent completed or review-ready request." : "Run a request to see the result here."}
              actions={
                result ? (
                  <button
                    type="button"
                    onClick={() => setIsWorkflowModalOpen(true)}
                    className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:border-sky-200 hover:bg-sky-50/50"
                  >
                    Open workflow
                  </button>
                ) : null
              }
            >
              {result ? (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <ResultMetric label="Run ID" value={result.runId} />
                    <div className="rounded-[1.5rem] border border-slate-200 bg-[#f8fbff] p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-steel">Decision</p>
                      <div className="mt-3">
                        <DecisionBadge decision={result.decision.finalDecision} />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-slate-200 bg-[#f8fbff] p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-steel">Summary</p>
                    <p className="mt-3 text-sm leading-7 text-ink">{result.summary}</p>
                  </div>

                  {result.execution.summary ? (
                    <div className="rounded-[1.5rem] border border-slate-200 bg-[#f8fbff] p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-steel">Execution plan</p>
                      <p className="mt-3 text-sm leading-7 text-ink">{result.execution.summary}</p>
                    </div>
                  ) : null}

                  {result.warnings.length > 0 ? (
                    <div className="flex flex-col gap-3">
                      {result.warnings.map((warning) => (
                        <StatusMessage key={warning} tone="warning" message={warning} />
                      ))}
                    </div>
                  ) : null}

                  <div className="grid gap-4 sm:grid-cols-3">
                    <ResultMetric label="Input tokens" value={formatNumber(result.governance.estimatedInputTokens)} />
                    <ResultMetric label="Output tokens" value={formatNumber(result.governance.estimatedOutputTokens)} />
                    <ResultMetric label="Est. cost" value={formatCurrencyEUR(result.governance.estimatedCostEUR)} />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <EntityList title="Employees" items={result.matches.employees} />
                    <EntityList title="Companies" items={result.matches.companies} />
                  </div>

                  <div className="rounded-[1.5rem] border border-slate-200 bg-[#f8fbff] p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-steel">Outcome</p>
                    <p className="mt-3 text-sm leading-7 text-ink">{result.decision.reason}</p>
                  </div>
                </div>
              ) : (
                <div className="rounded-[1.5rem] border border-dashed border-slate-200 bg-[#fbfdff] px-5 py-8 text-center text-sm text-slate-600">
                  Choose an example or paste a request to get started.
                </div>
              )}
            </SectionCard>

            <JsonPanel
              title="Structured details"
              value={result?.structuredExtraction ?? null}
              emptyMessage="Structured extraction will appear here after the first run."
            />
          </div>
        </div>
      </div>

      <ProcessingWorkflowModal
        isOpen={isWorkflowModalOpen}
        onClose={() => setIsWorkflowModalOpen(false)}
        workflowSteps={workflowSteps}
        result={result}
        error={workflowError}
        isSubmitting={isSubmitting}
        isConfirming={isConfirming}
        onConfirm={() => {
          void handleConfirm();
        }}
      />
    </>
  );
}

type ResultMetricProps = {
  label: string;
  value: string;
};

function ResultMetric({ label, value }: ResultMetricProps) {
  return (
    <div className="rounded-[1.5rem] border border-slate-200 bg-[#f8fbff] p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-steel">{label}</p>
      <p className="mt-3 break-all text-lg font-semibold text-ink">{value}</p>
    </div>
  );
}

type EntityListProps = {
  title: string;
  items: string[];
};

function EntityList({ title, items }: EntityListProps) {
  return (
    <div className="rounded-[1.5rem] border border-slate-200 bg-[#f8fbff] p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-steel">{title}</p>
      {items.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map((item) => (
            <li
              key={item}
              className="rounded-full bg-white px-3 py-1 text-sm font-medium text-ink ring-1 ring-black/10"
            >
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-steel">No matches returned.</p>
      )}
    </div>
  );
}
