import { requestTypes } from "../../models";
import { DEFAULT_EXTRACTION_PROMPT_TEMPLATE, DEFAULT_REPAIR_PROMPT_TEMPLATE } from "./prompt-config";

type PromptContext = {
  normalizedInputText: string;
  knowledgeContext?: string;
  promptTemplate?: string;
};

const renderTemplate = (template: string, variables: Record<string, string>) =>
  Object.entries(variables).reduce(
    (currentValue, [key, value]) => currentValue.replaceAll(`{{${key}}}`, value),
    template
  );

export const buildExtractionPrompt = ({
  normalizedInputText,
  knowledgeContext = "No retained project context is available yet.",
  promptTemplate = DEFAULT_EXTRACTION_PROMPT_TEMPLATE
}: PromptContext): string => {
  const responseTemplate = {
    summary: "Concise summary",
    structuredExtraction: {
      requestType: requestTypes[0],
      employeeName: "Aino Backman",
      employeeEmail: "aino.backman@example.com",
      companyName: "ArcticApps Oy",
      department: "Product",
      targetEmployeeName: null,
      targetRole: "Senior Product Manager",
      targetDepartment: "People Operations",
      targetWorkEmail: "aino.backman@arcticapps.example",
      targetStartDate: null,
      requestedAction: "increase salary",
      effectiveDate: "2026-04-01",
      currentSalaryEUR: 109426,
      proposedSalaryEUR: 118000,
      proposedBonusEUR: null,
      managerApprovalMentioned: true,
      justification: "expanded scope and retention risk",
      sensitiveDataPresent: true,
      policyFlags: ["salary_change", "pii_present"],
      uncertaintyNotes: []
    },
    draftPolicyDecision: "allowed",
    draftPolicyReason: "Draft only. The backend will make the final binding decision.",
    uncertaintyNotes: [],
    confidence: 0.82
  };

  return renderTemplate(promptTemplate, {
    supportedRequestTypes: requestTypes.join(", "),
    responseTemplate: JSON.stringify(responseTemplate, null, 2),
    knowledgeContext,
    normalizedInputText
  });
};

export const buildRepairPrompt = (
  invalidModelOutput: string,
  promptTemplate = DEFAULT_REPAIR_PROMPT_TEMPLATE
): string =>
  renderTemplate(promptTemplate, {
    supportedRequestTypes: requestTypes.join(", "),
    invalidModelOutput
  });
