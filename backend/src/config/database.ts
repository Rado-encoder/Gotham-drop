import mongoose from "mongoose";

import { env } from "./env";
import { logWarn } from "../utils/logger";
import { redactText } from "../utils/redaction";

const RETRY_DELAY_MS = 3000;
const MONGO_CONNECTED_STATE = 1;
const MONGO_DISCONNECTED_STATE = 0;

let isConnecting = false;

const wait = (delayMs: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });

const getMongoReadyState = () => Number(mongoose.connection.readyState);

export const connectToMongo = async (): Promise<void> => {
  if (getMongoReadyState() === MONGO_CONNECTED_STATE) {
    return;
  }

  await mongoose.connect(env.MONGODB_URI);
};

export const connectToMongoWithRetry = async (): Promise<void> => {
  if (isConnecting || getMongoReadyState() === MONGO_CONNECTED_STATE) {
    return;
  }

  isConnecting = true;

  while (getMongoReadyState() !== MONGO_CONNECTED_STATE) {
    try {
      await connectToMongo();
    } catch (error) {
      const message = error instanceof Error ? redactText(error.message) : "Unknown MongoDB connection error";

      logWarn("MongoDB connection attempt failed", {
        error: {
          message
        }
      });
      await wait(RETRY_DELAY_MS);
    }
  }

  isConnecting = false;
};

export const disconnectFromMongo = async (): Promise<void> => {
  if (getMongoReadyState() !== MONGO_DISCONNECTED_STATE) {
    await mongoose.disconnect();
  }
};
