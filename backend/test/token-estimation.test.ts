import { describe, expect, it } from "vitest";

import {
  estimateEquivalentCostEUR,
  estimateInputTokens,
  estimateOutputTokensTarget
} from "../src/services/processing/token-estimation.service";

describe("token estimation", () => {
  it("enforces a minimum of one input token and rounds character estimates upward", () => {
    expect(estimateInputTokens("a")).toBe(1);
    expect(estimateInputTokens("123456789")).toBe(3);
  });

  it("caps output token targets within the configured bounds", () => {
    expect(estimateOutputTokensTarget(10)).toBe(200);
    expect(estimateOutputTokensTarget(2000)).toBe(600);
  });

  it("calculates rounded equivalent EUR cost from input and output token counts", () => {
    expect(estimateEquivalentCostEUR(250, 400)).toBe(0.000725);
  });
});
