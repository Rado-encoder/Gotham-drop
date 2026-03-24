import { PolicyEventModel, type PolicyAction, type PolicyControlType } from "../../models";

export type GovernanceEventInput = {
  controlType: PolicyControlType;
  eventType: string;
  action: PolicyAction;
  reason: string;
  metadata?: Record<string, unknown> | null;
};

export const recordGovernanceEvents = async (runId: string, events: GovernanceEventInput[]) => {
  if (events.length === 0) {
    return;
  }

  await PolicyEventModel.insertMany(
    events.map((event) => ({
      runId,
      controlType: event.controlType,
      eventType: event.eventType,
      action: event.action,
      reason: event.reason,
      metadata: event.metadata ?? null
    }))
  );
};

export const getBlockedEventReasons = (events: GovernanceEventInput[]) =>
  Array.from(new Set(events.filter((event) => event.action === "block").map((event) => event.reason)));
