import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from "mongoose";

import { finalDecisions } from "./shared";

const extractionResultSchema = new Schema(
  {
    runId: {
      type: String,
      required: true,
      trim: true
    },
    summary: {
      type: String,
      required: true,
      trim: true
    },
    structuredExtraction: {
      type: Schema.Types.Mixed,
      required: true
    },
    employeeMatchIds: {
      type: [String],
      required: true,
      default: []
    },
    companyMatchIds: {
      type: [String],
      required: true,
      default: []
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: null
    },
    policyDraftDecision: {
      type: String,
      enum: finalDecisions,
      default: null
    },
    policyDraftReason: {
      type: String,
      trim: true,
      default: null
    }
  },
  {
    collection: "extraction_results",
    timestamps: true
  }
);

extractionResultSchema.index({ runId: 1 }, { unique: true });
extractionResultSchema.index({ employeeMatchIds: 1 });
extractionResultSchema.index({ companyMatchIds: 1 });
extractionResultSchema.index({ policyDraftDecision: 1, createdAt: -1 });

export type ExtractionResult = InferSchemaType<typeof extractionResultSchema>;
export type ExtractionResultDocument = HydratedDocument<ExtractionResult>;

export const ExtractionResultModel: Model<ExtractionResult> =
  (models.ExtractionResult as Model<ExtractionResult> | undefined) ??
  model<ExtractionResult>("ExtractionResult", extractionResultSchema);
