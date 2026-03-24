import { z } from "zod";

import { requestTypes } from "../models";

const nullableTrimmedStringSchema = z.string().trim().min(1).nullable();
const nullableNonNegativeNumberSchema = z.number().nonnegative().nullable();

export const structuredExtractionSchema = z
  .object({
    requestType: z.enum(requestTypes),
    employeeName: nullableTrimmedStringSchema,
    employeeEmail: z.string().email().nullable(),
    companyName: nullableTrimmedStringSchema,
    department: nullableTrimmedStringSchema,
    targetEmployeeName: nullableTrimmedStringSchema,
    targetRole: nullableTrimmedStringSchema,
    targetDepartment: nullableTrimmedStringSchema,
    targetWorkEmail: z.string().email().nullable(),
    targetStartDate: z.string().datetime({ offset: true }).or(z.string().date()).nullable(),
    requestedAction: z.string().trim().min(1),
    effectiveDate: z.string().datetime({ offset: true }).or(z.string().date()).nullable(),
    currentSalaryEUR: nullableNonNegativeNumberSchema,
    proposedSalaryEUR: nullableNonNegativeNumberSchema,
    proposedBonusEUR: nullableNonNegativeNumberSchema,
    managerApprovalMentioned: z.boolean(),
    justification: nullableTrimmedStringSchema,
    sensitiveDataPresent: z.boolean(),
    policyFlags: z.array(z.string().trim().min(1)).max(20),
    uncertaintyNotes: z.array(z.string().trim().min(1)).max(20)
  })
  .strict();

export const modelOutputSchema = z
  .object({
    summary: z.string().trim().min(1),
    structuredExtraction: structuredExtractionSchema,
    draftPolicyDecision: z.enum(["allowed", "blocked"]).nullable(),
    draftPolicyReason: z.string().trim().min(1),
    uncertaintyNotes: z.array(z.string().trim().min(1)).max(20),
    confidence: z.number().min(0).max(1).nullable().default(null)
  })
  .strict();

export const modelOutputJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "summary",
    "structuredExtraction",
    "draftPolicyDecision",
    "draftPolicyReason",
    "uncertaintyNotes",
    "confidence"
  ],
  properties: {
    summary: {
      type: "string"
    },
    structuredExtraction: {
      type: "object",
      additionalProperties: false,
      required: [
        "requestType",
        "employeeName",
        "employeeEmail",
        "companyName",
        "department",
        "targetEmployeeName",
        "targetRole",
        "targetDepartment",
        "targetWorkEmail",
        "targetStartDate",
        "requestedAction",
        "effectiveDate",
        "currentSalaryEUR",
        "proposedSalaryEUR",
        "proposedBonusEUR",
        "managerApprovalMentioned",
        "justification",
        "sensitiveDataPresent",
        "policyFlags",
        "uncertaintyNotes"
      ],
      properties: {
        requestType: {
          type: "string",
          enum: requestTypes
        },
        employeeName: {
          type: ["string", "null"]
        },
        employeeEmail: {
          type: ["string", "null"]
        },
        companyName: {
          type: ["string", "null"]
        },
        department: {
          type: ["string", "null"]
        },
        targetEmployeeName: {
          type: ["string", "null"]
        },
        targetRole: {
          type: ["string", "null"]
        },
        targetDepartment: {
          type: ["string", "null"]
        },
        targetWorkEmail: {
          type: ["string", "null"]
        },
        targetStartDate: {
          type: ["string", "null"]
        },
        requestedAction: {
          type: "string"
        },
        effectiveDate: {
          type: ["string", "null"]
        },
        currentSalaryEUR: {
          type: ["number", "null"]
        },
        proposedSalaryEUR: {
          type: ["number", "null"]
        },
        proposedBonusEUR: {
          type: ["number", "null"]
        },
        managerApprovalMentioned: {
          type: "boolean"
        },
        justification: {
          type: ["string", "null"]
        },
        sensitiveDataPresent: {
          type: "boolean"
        },
        policyFlags: {
          type: "array",
          items: {
            type: "string"
          }
        },
        uncertaintyNotes: {
          type: "array",
          items: {
            type: "string"
          }
        }
      }
    },
    draftPolicyDecision: {
      type: ["string", "null"],
      enum: ["allowed", "blocked", null]
    },
    draftPolicyReason: {
      type: "string"
    },
    uncertaintyNotes: {
      type: "array",
      items: {
        type: "string"
      }
    },
    confidence: {
      type: ["number", "null"]
    }
  }
} as const;

export type StructuredExtraction = z.infer<typeof structuredExtractionSchema>;
export type ModelOutput = z.infer<typeof modelOutputSchema>;
