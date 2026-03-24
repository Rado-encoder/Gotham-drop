import { app } from "./app";
import { connectToMongoWithRetry, disconnectFromMongo } from "./config/database";
import { env } from "./config/env";
import { logInfo, logWarn } from "./utils/logger";

const server = app.listen(env.PORT, () => {
  logInfo("Backend listening", {
    port: env.PORT,
    environment: env.NODE_ENV
  });
});

void connectToMongoWithRetry();

const shutdown = async (signal: string) => {
  logWarn("Shutdown signal received", { signal });

  server.close(async () => {
    await disconnectFromMongo();
    process.exit(0);
  });
};

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
