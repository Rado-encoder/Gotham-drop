import { env } from "../../config/env";

const INPUT_TOKENS_PER_CHARACTER = 1 / 4;
const MIN_OUTPUT_TARGET_TOKENS = 200;
const MAX_OUTPUT_TARGET_TOKENS = 600;
const OUTPUT_TARGET_RATIO = 0.6;
const EUR_PER_1K_INPUT_TOKENS = 0.0005;
const EUR_PER_1K_OUTPUT_TOKENS = 0.0015;

export const estimateInputTokens = (inputText: string): number =>
  Math.max(1, Math.ceil(inputText.length * INPUT_TOKENS_PER_CHARACTER));

export const estimateOutputTokensTarget = (inputTokens: number): number =>
  Math.max(
    MIN_OUTPUT_TARGET_TOKENS,
    Math.min(MAX_OUTPUT_TARGET_TOKENS, Math.ceil(inputTokens * OUTPUT_TARGET_RATIO))
  );

export const estimateEquivalentCostEUR = (inputTokens: number, outputTokens: number): number => {
  const uniformRate = env.DEFAULT_ESTIMATED_EUR_PER_1K_TOKENS;
  const inputRate = uniformRate ?? EUR_PER_1K_INPUT_TOKENS;
  const outputRate = uniformRate ?? EUR_PER_1K_OUTPUT_TOKENS;
  const inputCost = (inputTokens / 1000) * inputRate;
  const outputCost = (outputTokens / 1000) * outputRate;

  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000;
};
