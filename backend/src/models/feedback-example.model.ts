import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from "mongoose";

import { finalDecisions, requestTypes } from "./shared";

const feedbackExampleSchema = new Schema(
  {
    requestType: {
      type: String,
      enum: requestTypes,
      required: true
    },
    inputPreviewRedacted: {
      type: String,
      required: true,
      trim: true
    },
    correctedExtraction: {
      type: Schema.Types.Mixed,
      required: true
    },
    correctedDecision: {
      type: String,
      enum: finalDecisions,
      required: true
    },
    createdByUserId: {
      type: String,
      required: true,
      trim: true
    }
  },
  {
    collection: "feedback_examples",
    timestamps: true
  }
);

feedbackExampleSchema.index({ requestType: 1, createdAt: -1 });
feedbackExampleSchema.index({ createdByUserId: 1, createdAt: -1 });
feedbackExampleSchema.index({ correctedDecision: 1, createdAt: -1 });

export type FeedbackExample = InferSchemaType<typeof feedbackExampleSchema>;
export type FeedbackExampleDocument = HydratedDocument<FeedbackExample>;

export const FeedbackExampleModel: Model<FeedbackExample> =
  (models.FeedbackExample as Model<FeedbackExample> | undefined) ??
  model<FeedbackExample>("FeedbackExample", feedbackExampleSchema);
