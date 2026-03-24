import type { RequestHandler } from "express";

import { resolveActiveUser } from "../services/user-resolution.service";
import { confirmRun, getRun, processRun } from "../services/runs.service";
import { asyncHandler } from "../utils/async-handler";
import { sendValidatedJson } from "../utils/response";
import {
  processRunResponseSchema,
  runDetailsResponseSchema,
  type ConfirmRunBody,
  type ProcessRunBody,
  type RunParams
} from "../validators/runs.validators";

export const processRunController: RequestHandler = asyncHandler(async (request, response) => {
  const user = await resolveActiveUser(request.userIdentity.userId);
  const payload = await processRun(user, request.body as ProcessRunBody);
  sendValidatedJson(response, 200, processRunResponseSchema, payload);
});

export const confirmRunController: RequestHandler = asyncHandler(async (request, response) => {
  const user = await resolveActiveUser(request.userIdentity.userId);
  const payload = await confirmRun(user, (request.params as RunParams).runId, request.body as ConfirmRunBody);
  sendValidatedJson(response, 200, processRunResponseSchema, payload);
});

export const getRunController: RequestHandler = asyncHandler(async (request, response) => {
  const user = await resolveActiveUser(request.userIdentity.userId);
  const payload = await getRun(user, (request.params as RunParams).runId);
  sendValidatedJson(response, 200, runDetailsResponseSchema, payload);
});
