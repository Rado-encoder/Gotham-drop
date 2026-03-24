import { env } from "../../config/env";
import type { FinalDecision, User } from "../../models";
import {
  recordFailedIntegrationEvent,
  recordPendingIntegrationEvent,
  recordSentIntegrationEvent,
  recordSkippedIntegrationEvent
} from "../integration-events.service";
import { logWarn } from "../../utils/logger";
import { redactText } from "../../utils/redaction";
import { buildSlackNotificationPayload } from "./slack-payload.service";

type SlackNotificationRequest = {
  runId: string;
  user: User;
  summary: string;
  finalDecision: FinalDecision;
  reason: string;
  timestamp: string;
};

const withTimeoutSignal = (timeoutMs: number) => AbortSignal.timeout(timeoutMs);

export const sendSlackNotification = async ({
  runId,
  user,
  summary,
  finalDecision,
  reason,
  timestamp
}: SlackNotificationRequest): Promise<void> => {
  const { payload, payloadPreviewRedacted } = buildSlackNotificationPayload({
    runId,
    user,
    summary,
    finalDecision,
    reason,
    timestamp
  });

  if (!env.SLACK_WEBHOOK_URL) {
    await recordSkippedIntegrationEvent(runId, payloadPreviewRedacted);
    return;
  }

  await recordPendingIntegrationEvent(runId, payloadPreviewRedacted);

  try {
    const response = await fetch(env.SLACK_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: withTimeoutSignal(env.OLLAMA_TIMEOUT_MS)
    });

    if (!response.ok) {
      const responseBody = await response.text();
      const errorMessage = `Slack webhook returned HTTP ${response.status}: ${redactText(responseBody).slice(0, 200)}`;

      await recordFailedIntegrationEvent(runId, payloadPreviewRedacted, response.status, errorMessage);
      logWarn("Slack webhook delivery failed", {
        runId,
        responseCode: response.status,
        errorMessage
      });
      return;
    }

    await recordSentIntegrationEvent(runId, payloadPreviewRedacted, response.status);
  } catch (error) {
    const errorMessage = redactText(error instanceof Error ? error.message : "Unknown Slack integration error");

    await recordFailedIntegrationEvent(runId, payloadPreviewRedacted, null, errorMessage);
    logWarn("Slack webhook delivery failed", {
      runId,
      errorMessage
    });
  }
};
