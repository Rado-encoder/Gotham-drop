import cors from "cors";
import express from "express";

import { corsOptions } from "./config/cors";
import { env } from "./config/env";
import { errorHandlerMiddleware } from "./middlewares/error-handler.middleware";
import { loggingMiddleware } from "./middlewares/logging.middleware";
import { notFoundMiddleware } from "./middlewares/not-found.middleware";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { userIdentityMiddleware } from "./middlewares/user-identity.middleware";
import { adminRouter } from "./routes/admin.routes";
import { feedbackRouter } from "./routes/feedback.routes";
import { healthRouter } from "./routes/health.routes";
import { referenceRouter } from "./routes/reference.routes";
import { runsRouter } from "./routes/runs.routes";

export const app = express();

app.disable("x-powered-by");

app.use(requestIdMiddleware);
app.use(loggingMiddleware);
app.use(cors(corsOptions));
app.use(express.json({ limit: env.REQUEST_BODY_LIMIT }));
app.use(userIdentityMiddleware);

app.get("/", (_request, response) => {
  response.json({
    name: "gotham-drop-backend",
    status: "up",
    environment: env.NODE_ENV
  });
});

app.use("/api/health", healthRouter);
app.use("/api/reference", referenceRouter);
app.use("/api/runs", runsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/feedback", feedbackRouter);

app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);
