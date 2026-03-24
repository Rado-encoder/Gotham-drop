import {
  IntegrationEventModel,
  type IntegrationStatus
} from "../models";

type IntegrationEventUpdate = {
  runId: string;
  status: IntegrationStatus;
  payloadPreviewRedacted?: string | null;
  responseCode?: number | null;
  errorMessageRedacted?: string | null;
};

const upsertSlackIntegrationEvent = async ({
  runId,
  status,
  payloadPreviewRedacted = null,
  responseCode = null,
  errorMessageRedacted = null
}: IntegrationEventUpdate) => {
  await IntegrationEventModel.findOneAndUpdate(
    { runId, integrationType: "slack" },
    {
      $set: {
        runId,
        integrationType: "slack",
        payloadPreviewRedacted,
        status,
        responseCode,
        errorMessageRedacted
      }
    },
    {
      upsert: true,
      new: true
    }
  );
};

export const recordPendingIntegrationEvent = async (
  runId: string,
  payloadPreviewRedacted: string
) =>
  upsertSlackIntegrationEvent({
    runId,
    status: "pending",
    payloadPreviewRedacted
  });

export const recordSentIntegrationEvent = async (
  runId: string,
  payloadPreviewRedacted: string,
  responseCode: number | null
) =>
  upsertSlackIntegrationEvent({
    runId,
    status: "sent",
    payloadPreviewRedacted,
    responseCode
  });

export const recordFailedIntegrationEvent = async (
  runId: string,
  payloadPreviewRedacted: string | null,
  responseCode: number | null,
  errorMessageRedacted: string
) =>
  upsertSlackIntegrationEvent({
    runId,
    status: "failed",
    payloadPreviewRedacted,
    responseCode,
    errorMessageRedacted
  });

export const recordSkippedIntegrationEvent = async (
  runId: string,
  payloadPreviewRedacted: string | null = null
) =>
  upsertSlackIntegrationEvent({
    runId,
    status: "skipped",
    payloadPreviewRedacted
  });
