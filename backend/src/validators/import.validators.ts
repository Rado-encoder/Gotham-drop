import { z } from "zod";

const optionalTrimmedString = z.string().trim().min(1).nullable();

export const companyImportSchema = z.object({
  companyId: z.string().trim().min(1),
  companyName: z.string().trim().min(1),
  industry: optionalTrimmedString,
  country: optionalTrimmedString,
  currentHeadcount: z.number().int().nonnegative().nullable()
});

export const employeeImportSchema = z.object({
  employeeId: z.string().trim().min(1),
  companyId: z.string().trim().min(1),
  fullName: z.string().trim().min(1),
  role: optionalTrimmedString,
  department: optionalTrimmedString,
  startDate: z.date().nullable(),
  annualSalaryEUR: z.number().nonnegative().nullable(),
  workEmail: z.string().email().nullable()
});

export const seededUserSchema = z.object({
  userId: z.string().trim().min(1),
  displayName: z.string().trim().min(1),
  role: z.enum(["user", "admin"]),
  dailyRequestLimit: z.number().int().nonnegative(),
  active: z.boolean()
});

export type CompanyImportRecord = z.infer<typeof companyImportSchema>;
export type EmployeeImportRecord = z.infer<typeof employeeImportSchema>;
export type SeededUserRecord = z.infer<typeof seededUserSchema>;
