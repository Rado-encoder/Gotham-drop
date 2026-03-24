import { z } from "zod";

export const dependencyStatusSchema = z.enum(["up", "down", "connecting"]);

export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  timestamp: z.string().datetime(),
  services: z.object({
    backend: z.object({
      status: z.literal("up")
    }),
    mongodb: z.object({
      status: dependencyStatusSchema
    }),
    ollama: z.object({
      status: dependencyStatusSchema,
      model: z.string().min(1)
    })
  })
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
