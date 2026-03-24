import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from "mongoose";

import { executionStatuses, finalDecisions, requestTypes, workflowStepStatuses } from "./shared";

const workflowStepSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true
    },
    label: {
      type: String,
      required: true,
      trim: true
    },
    status: {
      type: String,
      enum: workflowStepStatuses,
      required: true,
      default: "pending"
    },
    message: {
      type: String,
      trim: true,
      default: null
    },
    startedAt: {
      type: Date,
      default: null
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  {
    _id: false
  }
);

const processingRunSchema = new Schema(
  {
    runId: {
      type: String,
      required: true,
      trim: true
    },
    triggeredByUserId: {
      type: String,
      required: true,
      trim: true
    },
    inputType: {
      type: String,
      required: true,
      trim: true
    },
    rawInputHash: {
      type: String,
      required: true,
      trim: true
    },
    redactedInputPreview: {
      type: String,
      required: true,
      trim: true
    },
    requestType: {
      type: String,
      enum: requestTypes,
      required: true,
      default: "unknown"
    },
    status: {
      type: String,
      required: true,
      trim: true
    },
    modelName: {
      type: String,
      trim: true,
      default: null
    },
    modelProvider: {
      type: String,
      trim: true,
      default: null
    },
    runtimePath: {
      type: String,
      trim: true,
      default: null
    },
    estimatedInputTokens: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    estimatedOutputTokens: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    estimatedCostEUR: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    processingMs: {
      type: Number,
      min: 0,
      default: null
    },
    finalDecision: {
      type: String,
      enum: finalDecisions,
      default: null
    },
    decisionReason: {
      type: String,
      trim: true,
      default: null
    },
    errorCode: {
      type: String,
      trim: true,
      default: null
    },
    errorMessageRedacted: {
      type: String,
      trim: true,
      default: null
    },
    workflowSteps: {
      type: [workflowStepSchema],
      default: []
    },
    confirmationRequired: {
      type: Boolean,
      required: true,
      default: false
    },
    executionStatus: {
      type: String,
      enum: executionStatuses,
      required: true,
      default: "not_started"
    },
    executionPreview: {
      type: Schema.Types.Mixed,
      default: null
    },
    appliedOperations: {
      type: Schema.Types.Mixed,
      default: null
    },
    confirmedByUserId: {
      type: String,
      trim: true,
      default: null
    },
    confirmedAt: {
      type: Date,
      default: null
    },
    executedAt: {
      type: Date,
      default: null
    }
  },
  {
    collection: "processing_runs",
    timestamps: true
  }
);

processingRunSchema.index({ runId: 1 }, { unique: true });
processingRunSchema.index({ triggeredByUserId: 1, createdAt: -1 });
processingRunSchema.index({ status: 1, createdAt: -1 });
processingRunSchema.index({ finalDecision: 1, createdAt: -1 });
processingRunSchema.index({ requestType: 1, createdAt: -1 });

export type ProcessingRun = InferSchemaType<typeof processingRunSchema>;
export type ProcessingRunDocument = HydratedDocument<ProcessingRun>;

export const ProcessingRunModel: Model<ProcessingRun> =
  (models.ProcessingRun as Model<ProcessingRun> | undefined) ??
  model<ProcessingRun>("ProcessingRun", processingRunSchema);
