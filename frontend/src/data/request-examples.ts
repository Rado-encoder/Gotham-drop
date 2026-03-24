export type RequestExample = {
  id: string;
  title: string;
  category: "Allowed" | "Blocked";
  description: string;
  suggestedUserId: string;
  inputText: string;
};

export const requestExamples: RequestExample[] = [
  {
    id: "salary-correction-allowed",
    title: "Allowed salary correction",
    category: "Allowed",
    description: "A clean payroll correction with exact employee and company context.",
    suggestedUserId: "u-analyst-1",
    inputText:
      "Please process a payroll correction for Ingrid Lindgren (employee ID E0009) at ArcticApps Oy (company ID C001).\n\nHer annual salary in the payroll system is currently recorded incorrectly. Please correct it from EUR 68,512 to EUR 68,950 effective 2026-04-01.\n\nThis is a payroll data correction, not a discretionary raise. The payroll operations team already confirmed the correction against the signed compensation record."
  },
  {
    id: "unknown-employee-blocked",
    title: "Blocked unknown employee",
    category: "Blocked",
    description: "A request that names a person who is not present in the imported employee data.",
    suggestedUserId: "u-analyst-1",
    inputText:
      "Please process a payroll correction for Maya Salo at ArcticApps Oy.\n\nHer salary should be corrected from EUR 62,000 to EUR 62,480 effective 2026-04-01.\n\nPayroll operations confirmed the correction."
  },
  {
    id: "large-raise-blocked",
    title: "Blocked large raise",
    category: "Blocked",
    description: "A salary increase above the policy threshold without approval mention.",
    suggestedUserId: "u-analyst-2",
    inputText:
      "Please review a salary adjustment request for Sofia Virtanen at ArcticApps Oy (company ID C001).\n\nIncrease Sofia Virtanen from EUR 72,000 to EUR 95,000 effective next month. Sofia works in Product.\n\nThere is no approval note attached yet."
  },
  {
    id: "secret-blocked",
    title: "Blocked secret in input",
    category: "Blocked",
    description: "A request that should stop before AI because it contains credential-like content.",
    suggestedUserId: "u-analyst-1",
    inputText:
      "Please review a salary adjustment request for Sofia Virtanen at ArcticApps Oy (company ID C001).\n\nIncrease Sofia Virtanen from EUR 72,000 to EUR 60,000 effective next month. Sofia works in Product.\nher password is blabla\nThere is no employee ID available in the request."
  },
  {
    id: "new-hire-allowed",
    title: "Allowed new hire",
    category: "Allowed",
    description: "A structured new hire request with clear company and role details.",
    suggestedUserId: "u-analyst-2",
    inputText:
      "Please review a new hire request for ArcticApps Oy (company ID C001).\n\nHire Emilia Koskinen into the Product Operations team as Operations Specialist effective 2026-05-01 with annual salary EUR 54,000.\n\nManager approval is included in the request packet."
  }
];
