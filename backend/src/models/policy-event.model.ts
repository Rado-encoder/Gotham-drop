import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from "mongoose";

import { policyActions, policyControlTypes } from "./shared";

const policyEventSchema = new Schema(
  {
    runId: {
      type: String,
      required: true,
      trim: true
    },
    controlType: {
      type: String,
      enum: policyControlTypes,
      required: true
    },
    eventType: {
      type: String,
      required: true,
      trim: true
    },
    action: {
      type: String,
      enum: policyActions,
      required: true
    },
    reason: {
      type: String,
      required: true,
      trim: true
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: null
    }
  },
  {
    collection: "policy_events",
    timestamps: true
  }
);

policyEventSchema.index({ runId: 1, createdAt: -1 });
policyEventSchema.index({ action: 1, createdAt: -1 });
policyEventSchema.index({ controlType: 1, createdAt: -1 });

export type PolicyEvent = InferSchemaType<typeof policyEventSchema>;
export type PolicyEventDocument = HydratedDocument<PolicyEvent>;

export const PolicyEventModel: Model<PolicyEvent> =
  (models.PolicyEvent as Model<PolicyEvent> | undefined) ?? model<PolicyEvent>("PolicyEvent", policyEventSchema);
