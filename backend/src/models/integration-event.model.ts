import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from "mongoose";

import { integrationStatuses, integrationTypes } from "./shared";

const integrationEventSchema = new Schema(
  {
    runId: {
      type: String,
      required: true,
      trim: true
    },
    integrationType: {
      type: String,
      enum: integrationTypes,
      required: true
    },
    payloadPreviewRedacted: {
      type: String,
      trim: true,
      default: null
    },
    status: {
      type: String,
      enum: integrationStatuses,
      required: true
    },
    responseCode: {
      type: Number,
      min: 0,
      default: null
    },
    errorMessageRedacted: {
      type: String,
      trim: true,
      default: null
    }
  },
  {
    collection: "integration_events",
    timestamps: true
  }
);

integrationEventSchema.index({ runId: 1, integrationType: 1 }, { unique: true });
integrationEventSchema.index({ status: 1, createdAt: -1 });

export type IntegrationEvent = InferSchemaType<typeof integrationEventSchema>;
export type IntegrationEventDocument = HydratedDocument<IntegrationEvent>;

export const IntegrationEventModel: Model<IntegrationEvent> =
  (models.IntegrationEvent as Model<IntegrationEvent> | undefined) ??
  model<IntegrationEvent>("IntegrationEvent", integrationEventSchema);
