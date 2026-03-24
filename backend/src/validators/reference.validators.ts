import { z } from "zod";

export const companiesQuerySchema = z.object({}).strict();

export const companyResponseSchema = z.object({
  companyId: z.string().min(1),
  companyName: z.string().min(1),
  industry: z.string().nullable(),
  country: z.string().nullable(),
  currentHeadcount: z.number().nullable()
});

export const companiesResponseSchema = z.object({
  items: z.array(companyResponseSchema)
});

export const employeesQuerySchema = z
  .object({
    companyId: z.string().trim().min(1).optional(),
    q: z.string().trim().min(1).max(100).optional()
  })
  .strict();

export const employeeResponseSchema = z.object({
  employeeId: z.string().min(1),
  companyId: z.string().min(1),
  fullName: z.string().min(1),
  role: z.string().nullable(),
  department: z.string().nullable(),
  startDate: z.string().datetime().nullable(),
  annualSalaryEUR: z.number().nullable(),
  workEmail: z.string().email().nullable()
});

export const employeesResponseSchema = z.object({
  items: z.array(employeeResponseSchema)
});

export type CompaniesQuery = z.infer<typeof companiesQuerySchema>;
export type EmployeesQuery = z.infer<typeof employeesQuerySchema>;
