import type { WorkflowStepStatus } from "../../models";

export const PROCESSING_WORKFLOW_STEP_DEFINITIONS = [
  { key: "request_received", label: "Request received" },
  { key: "pre_ai_governance", label: "Pre-AI governance" },
  { key: "ai_extraction", label: "AI extraction" },
  { key: "entity_resolution", label: "Entity resolution" },
  { key: "policy_evaluation", label: "Policy evaluation" },
  { key: "confirmation", label: "User confirmation" },
  { key: "apply_changes", label: "Apply changes" }
] as const;

export type WorkflowStepKey = (typeof PROCESSING_WORKFLOW_STEP_DEFINITIONS)[number]["key"];

export type WorkflowStepRecord = {
  key: WorkflowStepKey;
  label: string;
  status: WorkflowStepStatus;
  message: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
};

export const createInitialWorkflowSteps = (): WorkflowStepRecord[] =>
  PROCESSING_WORKFLOW_STEP_DEFINITIONS.map((step) => ({
    key: step.key,
    label: step.label,
    status: "pending",
    message: null,
    startedAt: null,
    completedAt: null
  }));

const updateStep = (
  steps: WorkflowStepRecord[],
  stepKey: WorkflowStepKey,
  nextStatus: WorkflowStepStatus,
  message: string | null
) =>
  steps.map((step) =>
    step.key === stepKey
      ? {
          ...step,
          status: nextStatus,
          message,
          startedAt: step.startedAt ?? new Date(),
          completedAt:
            nextStatus === "in_progress" || nextStatus === "awaiting_confirmation" ? null : new Date()
        }
      : step
  );

export const markWorkflowStepInProgress = (
  steps: WorkflowStepRecord[],
  stepKey: WorkflowStepKey,
  message: string
) => updateStep(steps, stepKey, "in_progress", message);

export const markWorkflowStepSucceeded = (
  steps: WorkflowStepRecord[],
  stepKey: WorkflowStepKey,
  message: string
) => updateStep(steps, stepKey, "succeeded", message);

export const markWorkflowStepBlocked = (
  steps: WorkflowStepRecord[],
  stepKey: WorkflowStepKey,
  message: string
) => updateStep(steps, stepKey, "blocked", message);

export const markWorkflowStepFailed = (
  steps: WorkflowStepRecord[],
  stepKey: WorkflowStepKey,
  message: string
) => updateStep(steps, stepKey, "failed", message);

export const markWorkflowStepAwaitingConfirmation = (
  steps: WorkflowStepRecord[],
  message: string
) => updateStep(steps, "confirmation", "awaiting_confirmation", message);
