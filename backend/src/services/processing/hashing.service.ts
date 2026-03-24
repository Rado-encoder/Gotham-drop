import { createHash, randomBytes } from "node:crypto";

export const hashRawInput = (inputText: string): string =>
  createHash("sha256").update(inputText, "utf8").digest("hex");

export const createRunId = (): string => `run_${Date.now()}_${randomBytes(4).toString("hex")}`;
