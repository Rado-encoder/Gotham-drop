import { FeedbackExampleModel, type User } from "../models";
import { redactText } from "../utils/redaction";
import type { FeedbackBody } from "../validators/feedback.validators";

export const createFeedbackExample = async (user: User, input: FeedbackBody) => {
  const createdExample = await FeedbackExampleModel.create({
    requestType: input.requestType,
    inputPreviewRedacted: redactText(input.inputPreviewRedacted),
    correctedExtraction: input.correctedExtraction,
    correctedDecision: input.correctedDecision,
    createdByUserId: user.userId
  });

  return {
    status: "recorded" as const,
    feedbackId: String(createdExample._id),
    message: "Feedback example recorded for future local prompt context."
  };
};
