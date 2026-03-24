import { env } from "../../config/env";
import { redactText } from "../../utils/redaction";

export type NormalizedInput = {
  normalizedText: string;
  redactedPreview: string;
};

const collapseWhitespace = (value: string) => value.replace(/\s+/g, " ").trim();

export const normalizeInputText = (inputText: string): NormalizedInput => {
  const normalizedText = collapseWhitespace(inputText);
  const redactedPreview = redactText(normalizedText).slice(0, env.LOG_BODY_PREVIEW_LENGTH);

  return {
    normalizedText,
    redactedPreview
  };
};
