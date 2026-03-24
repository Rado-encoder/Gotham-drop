import { z } from "zod";

export const nonEmptyStringSchema = z.string().trim().min(1);

export const requestIdResponseSchema = z.object({
  requestId: nonEmptyStringSchema
});

export const notImplementedResponseSchema = z.object({
  status: z.literal("not_implemented"),
  message: nonEmptyStringSchema
});

export type NotImplementedResponse = z.infer<typeof notImplementedResponseSchema>;
