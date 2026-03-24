import { Router } from "express";

import { confirmRunController, getRunController, processRunController } from "../controllers/runs.controller";
import { validateRequest } from "../middlewares/validation.middleware";
import { userHeadersSchema } from "../validators/auth.validators";
import {
  confirmRunBodySchema,
  processRunBodySchema,
  runParamsSchema
} from "../validators/runs.validators";

export const runsRouter = Router();

runsRouter.post(
  "/process",
  validateRequest({ headers: userHeadersSchema, body: processRunBodySchema }),
  processRunController
);
runsRouter.post(
  "/:runId/confirm",
  validateRequest({ headers: userHeadersSchema, params: runParamsSchema, body: confirmRunBodySchema }),
  confirmRunController
);
runsRouter.get("/:runId", validateRequest({ headers: userHeadersSchema, params: runParamsSchema }), getRunController);
