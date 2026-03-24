import mongoose from "mongoose";

import { env } from "../config/env";

type DependencyStatus = "up" | "down" | "connecting";

const mapMongoStatus = (): DependencyStatus => {
  switch (mongoose.connection.readyState) {
    case 1:
      return "up";
    case 2:
      return "connecting";
    default:
      return "down";
  }
};

const checkOllama = async (): Promise<DependencyStatus> => {
  try {
    const response = await fetch(`${env.OLLAMA_BASE_URL.replace(/\/$/, "")}/api/tags`, {
      signal: AbortSignal.timeout(env.OLLAMA_TIMEOUT_MS)
    });

    return response.ok ? "up" : "down";
  } catch {
    return "down";
  }
};

export const getHealthSnapshot = async () => {
  const mongoStatus = mapMongoStatus();
  const ollamaStatus = await checkOllama();
  const isHealthy = mongoStatus === "up" && ollamaStatus === "up";

  return {
    status: isHealthy ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    services: {
      backend: {
        status: "up"
      },
      mongodb: {
        status: mongoStatus
      },
      ollama: {
        status: ollamaStatus,
        model: env.OLLAMA_MODEL
      }
    }
  };
};
