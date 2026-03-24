import { z } from "zod";

import { notImplementedResponseSchema } from "./common.validators";

const workflowStepSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  status: z.enum([
    "pending",
    "in_progress",
    "succeeded",
    "failed",
    "blocked",
    "awaiting_confirmation"
  ]),
  message: z.string().nullable(),
  startedAt: z.string().datetime().nullable(),
  completedAt: z.string().datetime().nullable()
});

const executionOperationSchema = z.object({
  entityType: z.enum(["employee", "company"]),
  entityId: z.string().nullable(),
  action: z.string().min(1),
  title: z.string().min(1),
  changes: z.array(
    z.object({
      field: z.string().min(1),
      before: z.union([z.string(), z.number(), z.boolean(), z.null()]),
      after: z.union([z.string(), z.number(), z.boolean(), z.null()])
    })
  )
});

const executionSchema = z.object({
  status: z.enum(["not_started", "awaiting_confirmation", "applied", "failed"]),
  confirmationRequired: z.boolean(),
  summary: z.string().nullable(),
  operations: z.array(executionOperationSchema)
});

export const processRunHeadersSchema = z
  .object({
    "x-user-id": z.string().trim().min(1)
  })
  .passthrough();

export const processRunBodySchema = z.object({
  inputText: z.string().trim().min(1).max(10000),
  inputType: z.literal("text")
});

export const confirmRunBodySchema = z.object({
  confirm: z.literal(true)
});

export const processRunResponseSchema = z.object({
  runId: z.string(),
  status: z.enum(["awaiting_confirmation", "completed"]),
  summary: z.string(),
  structuredExtraction: z.record(z.unknown()),
  decision: z
    .object({
      finalDecision: z.enum(["allowed", "blocked"]),
      reason: z.string()
    }),
  matches: z.object({
    employees: z.array(z.string()),
    companies: z.array(z.string())
  }),
  governance: z.object({
    estimatedInputTokens: z.number().nonnegative(),
    estimatedOutputTokens: z.number().nonnegative(),
    estimatedCostEUR: z.number().nonnegative(),
    blockedEvents: z.array(z.string())
  }),
  execution: executionSchema,
  workflow: z.object({
    steps: z.array(workflowStepSchema)
  }),
  warnings: z.array(z.string()),
  message: z.string().min(1)
});

export const runParamsSchema = z.object({
  runId: z.string().trim().min(1)
});

export const runDetailsResponseSchema = z.object({
  runId: z.string(),
  status: z.string(),
  inputType: z.string(),
  triggeredByUserId: z.string(),
  requestType: z.string(),
  summary: z.string().nullable(),
  structuredExtraction: z.record(z.unknown()).nullable(),
  decision: z.object({
    finalDecision: z.enum(["allowed", "blocked"]).nullable(),
    reason: z.string().nullable()
  }),
  matches: z.object({
    employees: z.array(z.string()),
    companies: z.array(z.string())
  }),
  governance: z.object({
    estimatedInputTokens: z.number().nonnegative(),
    estimatedOutputTokens: z.number().nonnegative(),
    estimatedCostEUR: z.number().nonnegative(),
    processingMs: z.number().nonnegative().nullable(),
    blockedEvents: z.array(z.string())
  }),
  execution: executionSchema,
  workflow: z.object({
    steps: z.array(workflowStepSchema)
  }),
  integration: z.object({
    slack: z
      .object({
        status: z.enum(["pending", "sent", "failed", "skipped"]),
        responseCode: z.number().nullable(),
        errorMessageRedacted: z.string().nullable()
      })
      .nullable()
  }),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export const runNotImplementedResponseSchema = notImplementedResponseSchema.extend({
  runId: z.string()
});

export type ProcessRunBody = z.infer<typeof processRunBodySchema>;
export type ProcessRunResponse = z.infer<typeof processRunResponseSchema>;
export type RunParams = z.infer<typeof runParamsSchema>;
export type ConfirmRunBody = z.infer<typeof confirmRunBodySchema>;
