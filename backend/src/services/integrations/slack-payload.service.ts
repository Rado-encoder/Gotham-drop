import { redactText } from "../../utils/redaction";
import type { FinalDecision, User } from "../../models";

const MAX_FIELD_LENGTH = 240;

const sanitizeIdentifierField = (value: string): string =>
  value.replace(/\s+/g, " ").trim().slice(0, MAX_FIELD_LENGTH);

const sanitizeSlackField = (value: string): string =>
  redactText(value)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_FIELD_LENGTH);

const getActorLabel = (user: User): string =>
  sanitizeSlackField(user.displayName?.trim() || user.userId);

export type SlackNotificationInput = {
  runId: string;
  user: User;
  summary: string;
  finalDecision: FinalDecision;
  reason: string;
  timestamp: string;
};

export type SlackWebhookPayload = {
  text: string;
  blocks: Array<Record<string, unknown>>;
};

export const buildSlackNotificationPayload = (
  input: SlackNotificationInput
): {
  payload: SlackWebhookPayload;
  payloadPreviewRedacted: string;
} => {
  const actor = getActorLabel(input.user);
  const summary = sanitizeSlackField(input.summary);
  const reason = sanitizeSlackField(input.reason);
  const decision = input.finalDecision.toUpperCase();
  const runId = sanitizeIdentifierField(input.runId);
  const timestamp = sanitizeIdentifierField(input.timestamp);

  const payload: SlackWebhookPayload = {
    text: `GOTHAM DROP run ${runId} ${decision.toLowerCase()} for ${actor}.`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*GOTHAM DROP*\nRun \`${runId}\` finished with *${decision}*.`
        }
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*User*\n${actor}`
          },
          {
            type: "mrkdwn",
            text: `*Timestamp*\n${timestamp}`
          }
        ]
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Summary*\n${summary}`
        }
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Reason*\n${reason}`
        }
      }
    ]
  };

  return {
    payload,
    payloadPreviewRedacted: JSON.stringify({
      runId,
      user: actor,
      summary,
      finalDecision: input.finalDecision,
      reason,
      timestamp
    })
  };
};
