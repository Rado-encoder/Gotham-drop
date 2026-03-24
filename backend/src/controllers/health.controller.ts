import type { RequestHandler } from "express";

import { getHealthSnapshot } from "../services/health.service";
import { asyncHandler } from "../utils/async-handler";
import { sendValidatedJson } from "../utils/response";
import { healthResponseSchema } from "../validators/health.validators";

export const getHealthController: RequestHandler = asyncHandler(async (_request, response) => {
  const snapshot = await getHealthSnapshot();
  const statusCode = snapshot.status === "ok" ? 200 : 503;

  sendValidatedJson(response, statusCode, healthResponseSchema, snapshot);
});
