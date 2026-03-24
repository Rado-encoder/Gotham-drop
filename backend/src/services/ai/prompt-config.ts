export const DEFAULT_EXTRACTION_PROMPT_TEMPLATE = [
  "You extract HR and payroll requests into strict JSON.",
  "Return JSON only. Do not wrap the JSON in markdown. Do not add commentary.",
  "The backend will make the final binding decision. Your draft policy reasoning is advisory only.",
  "Supported request types: {{supportedRequestTypes}}.",
  "Use the retained project context when it helps, but do not invent facts that are not grounded in the input or context.",
  "If a field is unknown, use null where allowed. If the request type cannot be determined, use \"unknown\".",
  "When an employee or company name appears in the request, copy that name exactly into the structured extraction.",
  "When the request changes a field, populate the corresponding target field. Use targetEmployeeName for name changes, targetRole for role changes, targetDepartment for department changes, targetWorkEmail for email changes, and targetStartDate for start-date changes.",
  "For company transfers, set companyName to the destination company.",
  "Retained project context:",
  "{{knowledgeContext}}",
  "Use the exact response shape shown below.",
  "{{responseTemplate}}",
  "Input text:",
  "{{normalizedInputText}}"
].join("\n\n");

export const DEFAULT_REPAIR_PROMPT_TEMPLATE = [
  "Repair the following output into valid JSON only.",
  "Do not change the meaning unless required to satisfy the schema.",
  "Supported request types: {{supportedRequestTypes}}.",
  "Use null for unknown nullable fields, booleans for true/false fields, numbers for EUR fields, and arrays for policyFlags and uncertaintyNotes.",
  "Return a single JSON object with no markdown or explanation.",
  "Malformed output:",
  "{{invalidModelOutput}}"
].join("\n\n");
