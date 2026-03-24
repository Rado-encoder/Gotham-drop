import { describe, expect, it } from "vitest";

import { detectCredentialLikeContent, redactText, redactValue } from "../src/utils/redaction";

describe("redaction utilities", () => {
  it("redacts emails, tokens, webhook URLs, and secrets from text", () => {
    const input =
      "Email jane.doe@example.com using Bearer abcdefghijklmnopqrstuvwxyz and password=supersecretvalue1234567890 via https://hooks.slack.com/services/T000/B000/SECRET. Her password is blabla";
    const redacted = redactText(input);

    expect(redacted).toContain("j***e@e***e.com");
    expect(redacted).toContain("Bearer [REDACTED_TOKEN]");
    expect(redacted).toContain("password=[REDACTED_SECRET]");
    expect(redacted).toContain("[REDACTED_WEBHOOK_URL]");
    expect(redacted).not.toContain("jane.doe@example.com");
    expect(redacted).not.toContain("supersecretvalue1234567890");
    expect(redacted).not.toContain("blabla");
  });

  it("redacts raw text fields and secret-like keys in structured values", () => {
    const redacted = redactValue({
      inputText: "Sensitive raw input",
      nested: {
        password: "secret123",
        contact: "jane.doe@example.com"
      }
    });

    expect(redacted).toEqual({
      inputText: "[REDACTED_RAW_TEXT length=19]",
      nested: {
        password: "[REDACTED_SECRET]",
        contact: "j***e@e***e.com"
      }
    });
  });

  it("detects credential-like patterns for governance checks", () => {
    const signals = detectCredentialLikeContent(
      "webhook=https://hooks.slack.com/services/T000/B000/SECRET token=supersecretvalue1234567890"
    );

    expect(signals).toContain("slack_webhook");
    expect(signals).toContain("assigned_secret");
  });

  it("detects natural-language secret disclosure patterns", () => {
    const signals = detectCredentialLikeContent("Please note her password is blabla for testing.");

    expect(signals).toContain("natural_language_secret");
  });
});
