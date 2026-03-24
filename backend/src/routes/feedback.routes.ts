import { Router } from "express";

import { createFeedbackController } from "../controllers/feedback.controller";
import { validateRequest } from "../middlewares/validation.middleware";
import { userHeadersSchema } from "../validators/auth.validators";
import { feedbackBodySchema } from "../validators/feedback.validators";

export const feedbackRouter = Router();

feedbackRouter.post("/", validateRequest({ headers: userHeadersSchema, body: feedbackBodySchema }), createFeedbackController);
