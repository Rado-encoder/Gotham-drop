import { Ollama } from "ollama";

import { AppError } from "../../utils/http-errors";
import { env } from "../../config/env";
import { logWarn } from "../../utils/logger";
import { redactText } from "../../utils/redaction";
import { type ModelOutput, modelOutputJsonSchema, modelOutputSchema } from "../../validators/ai.validators";
import { buildExtractionPrompt, buildRepairPrompt } from "./prompt-builder.service";
import { buildAdaptiveKnowledgeContext } from "./context-retrieval.service";

type OllamaGenerationResult = {
  output: ModelOutput;
  rawText: string;
  repaired: boolean;
};

const withTimeout = async <T>(operation: Promise<T>, timeoutMs: number): Promise<T> =>
  Promise.race([
    operation,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(
          new AppError({
            statusCode: 503,
            code: "OLLAMA_TIMEOUT",
            message: "Local AI runtime timed out"
          })
        );
      }, timeoutMs);
    })
  ]);

const stripMarkdownCodeFence = (value: string) => {
  const trimmed = value.trim();

  if (!trimmed.startsWith("```")) {
    return trimmed;
  }

  return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
};

const extractJsonCandidate = (rawText: string) => {
  const withoutFence = stripMarkdownCodeFence(rawText);

  if ((withoutFence.startsWith("{") && withoutFence.endsWith("}")) || (withoutFence.startsWith("[") && withoutFence.endsWith("]"))) {
    return withoutFence;
  }

  const firstBraceIndex = withoutFence.indexOf("{");
  const lastBraceIndex = withoutFence.lastIndexOf("}");

  if (firstBraceIndex >= 0 && lastBraceIndex > firstBraceIndex) {
    return withoutFence.slice(firstBraceIndex, lastBraceIndex + 1);
  }

  return withoutFence;
};

const coerceNullableString = (value: unknown) => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();

  if (!trimmed || trimmed.toLowerCase() === "null") {
    return null;
  }

  return trimmed;
};

const coerceNullableNumber = (value: unknown) => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();

  if (!trimmed || trimmed.toLowerCase() === "null") {
    return null;
  }

  const normalized = trimmed.replace(/[€,]/g, "");
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : value;
};

const coerceBoolean = (value: unknown) => {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value !== "string") {
    return value;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "true") {
    return true;
  }

  if (normalized === "false") {
    return false;
  }

  return value;
};

const coerceStringArray = (value: unknown) => {
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === "string" ? item.trim() : item)).filter(Boolean);
  }

  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();

  if (!trimmed || trimmed.toLowerCase() === "null") {
    return [];
  }

  return [trimmed];
};

const normalizeParsedOutput = (value: unknown): unknown => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const candidate = value as Record<string, unknown>;
  const extraction =
    candidate.structuredExtraction && typeof candidate.structuredExtraction === "object" && !Array.isArray(candidate.structuredExtraction)
      ? (candidate.structuredExtraction as Record<string, unknown>)
      : {};

  return {
    ...candidate,
    summary: typeof candidate.summary === "string" ? candidate.summary.trim() : candidate.summary,
    draftPolicyDecision:
      candidate.draftPolicyDecision === "allowed" || candidate.draftPolicyDecision === "blocked"
        ? candidate.draftPolicyDecision
        : candidate.draftPolicyDecision === "null"
          ? null
          : candidate.draftPolicyDecision,
    draftPolicyReason:
      typeof candidate.draftPolicyReason === "string" && candidate.draftPolicyReason.trim().length > 0
        ? candidate.draftPolicyReason.trim()
        : "Draft reasoning unavailable.",
    uncertaintyNotes: coerceStringArray(candidate.uncertaintyNotes),
    confidence: coerceNullableNumber(candidate.confidence),
    structuredExtraction: {
      ...extraction,
      employeeName: coerceNullableString(extraction.employeeName),
      employeeEmail: coerceNullableString(extraction.employeeEmail),
      companyName: coerceNullableString(extraction.companyName),
      department: coerceNullableString(extraction.department),
      targetEmployeeName: coerceNullableString(extraction.targetEmployeeName),
      targetRole: coerceNullableString(extraction.targetRole),
      targetDepartment: coerceNullableString(extraction.targetDepartment),
      targetWorkEmail: coerceNullableString(extraction.targetWorkEmail),
      targetStartDate: coerceNullableString(extraction.targetStartDate),
      requestedAction:
        typeof extraction.requestedAction === "string"
          ? extraction.requestedAction.trim()
          : extraction.requestedAction,
      effectiveDate: coerceNullableString(extraction.effectiveDate),
      currentSalaryEUR: coerceNullableNumber(extraction.currentSalaryEUR),
      proposedSalaryEUR: coerceNullableNumber(extraction.proposedSalaryEUR),
      proposedBonusEUR: coerceNullableNumber(extraction.proposedBonusEUR),
      managerApprovalMentioned: coerceBoolean(extraction.managerApprovalMentioned),
      justification: coerceNullableString(extraction.justification),
      sensitiveDataPresent: coerceBoolean(extraction.sensitiveDataPresent),
      policyFlags: coerceStringArray(extraction.policyFlags),
      uncertaintyNotes: coerceStringArray(extraction.uncertaintyNotes)
    }
  };
};

const parseModelOutput = (rawText: string): ModelOutput => {
  let parsedJson: unknown;

  try {
    parsedJson = JSON.parse(extractJsonCandidate(rawText));
  } catch {
    throw new AppError({
      statusCode: 502,
      code: "OLLAMA_INVALID_JSON",
      message: "Local AI runtime returned invalid JSON"
    });
  }

  const parsedOutput = modelOutputSchema.safeParse(normalizeParsedOutput(parsedJson));

  if (!parsedOutput.success) {
    throw new AppError({
      statusCode: 502,
      code: "OLLAMA_INVALID_SCHEMA",
      message: "Local AI runtime returned an invalid extraction payload",
      details: parsedOutput.error.flatten()
    });
  }

  const mergedUncertaintyNotes =
    parsedOutput.data.uncertaintyNotes.length > 0
      ? parsedOutput.data.uncertaintyNotes
      : parsedOutput.data.structuredExtraction.uncertaintyNotes;

  return {
    ...parsedOutput.data,
    structuredExtraction: {
      ...parsedOutput.data.structuredExtraction,
      uncertaintyNotes: mergedUncertaintyNotes
    },
    uncertaintyNotes: mergedUncertaintyNotes
  };
};

const generateText = async (prompt: string): Promise<string> => {
  const ollamaClient = new Ollama({
    host: env.OLLAMA_BASE_URL
  });

  try {
    const response = await withTimeout(
      ollamaClient.generate({
        model: env.OLLAMA_MODEL,
        prompt,
        stream: false,
        format: modelOutputJsonSchema,
        options: {
          temperature: 0
        }
      }),
      env.OLLAMA_TIMEOUT_MS
    );

    return response.response.trim();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error instanceof Error) {
      const normalizedMessage = error.message.toLowerCase();

      if (normalizedMessage.includes("model") && normalizedMessage.includes("not found")) {
        throw new AppError({
          statusCode: 503,
          code: "OLLAMA_MODEL_UNAVAILABLE",
          message: "Configured Ollama model is not available locally"
        });
      }
    }

    throw new AppError({
      statusCode: 503,
      code: "OLLAMA_UNAVAILABLE",
      message: "Local AI runtime is unavailable"
    });
  }
};

const repairMalformedOutput = async (invalidOutput: string): Promise<string> => {
  logWarn("Attempting Ollama repair pass", {
    preview: redactText(invalidOutput).slice(0, 400)
  });

  return generateText(buildRepairPrompt(invalidOutput));
};

export const generateExtractionWithOllama = async (
  normalizedInputText: string
): Promise<OllamaGenerationResult> => {
  const knowledgeContext = await buildAdaptiveKnowledgeContext();
  const initialRawText = await generateText(
    buildExtractionPrompt({
      normalizedInputText,
      knowledgeContext
    })
  );

  try {
    return {
      output: parseModelOutput(initialRawText),
      rawText: initialRawText,
      repaired: false
    };
  } catch (initialError) {
    const repairedRawText = await repairMalformedOutput(initialRawText);

    try {
      return {
        output: parseModelOutput(repairedRawText),
        rawText: repairedRawText,
        repaired: true
      };
    } catch {
      if (initialError instanceof AppError) {
        throw new AppError({
          statusCode: initialError.statusCode,
          code: `${initialError.code}_AFTER_REPAIR`,
          message: "Local AI output remained invalid after repair"
        });
      }

      throw new AppError({
        statusCode: 502,
        code: "OLLAMA_REPAIR_FAILED",
        message: "Local AI output remained invalid after repair"
      });
    }
  }
};
