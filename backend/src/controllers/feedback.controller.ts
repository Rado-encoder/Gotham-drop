import type { RequestHandler } from "express";

import { resolveActiveUser } from "../services/user-resolution.service";
import { createFeedbackExample } from "../services/feedback.service";
import { asyncHandler } from "../utils/async-handler";
import { sendValidatedJson } from "../utils/response";
import { feedbackResponseSchema, type FeedbackBody } from "../validators/feedback.validators";

export const createFeedbackController: RequestHandler = asyncHandler(async (request, response) => {
  const user = await resolveActiveUser(request.userIdentity.userId);
  const payload = await createFeedbackExample(user, request.body as FeedbackBody);
  sendValidatedJson(response, 201, feedbackResponseSchema, payload);
});
