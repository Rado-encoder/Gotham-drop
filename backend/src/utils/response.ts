import type { Response } from "express";
import type { ZodTypeAny } from "zod";

export const sendValidatedJson = <TSchema extends ZodTypeAny>(
  response: Response,
  statusCode: number,
  schema: TSchema,
  payload: unknown
) => {
  const validatedPayload = schema.parse(payload);
  response.status(statusCode).json(validatedPayload);
};
