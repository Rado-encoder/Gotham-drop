import { z } from "zod";

import { requestTypes } from "../models";
import { structuredExtractionSchema } from "./ai.validators";

export const feedbackBodySchema = z.object({
  requestType: z.enum(requestTypes),
  inputPreviewRedacted: z.string().trim().min(1).max(500),
  correctedExtraction: structuredExtractionSchema,
  correctedDecision: z.enum(["allowed", "blocked"])
});

export const feedbackResponseSchema = z.object({
  status: z.literal("recorded"),
  feedbackId: z.string().min(1),
  message: z.string().min(1)
});

export type FeedbackBody = z.infer<typeof feedbackBodySchema>;
