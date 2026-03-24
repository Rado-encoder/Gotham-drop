import { FilterQuery } from "mongoose";

import { CompanyModel, EmployeeModel, type Company, type Employee } from "../models";
import type { EmployeesQuery } from "../validators/reference.validators";

type CompanyReferenceItem = {
  companyId: string;
  companyName: string;
  industry: string | null;
  country: string | null;
  currentHeadcount: number | null;
};

type EmployeeReferenceItem = {
  employeeId: string;
  companyId: string;
  fullName: string;
  role: string | null;
  department: string | null;
  startDate: string | null;
  annualSalaryEUR: number | null;
  workEmail: string | null;
};

const mapCompany = (company: Company): CompanyReferenceItem => ({
  companyId: company.companyId,
  companyName: company.companyName,
  industry: company.industry ?? null,
  country: company.country ?? null,
  currentHeadcount: company.currentHeadcount ?? null
});

const mapEmployee = (employee: Employee): EmployeeReferenceItem => ({
  employeeId: employee.employeeId,
  companyId: employee.companyId,
  fullName: employee.fullName,
  role: employee.role ?? null,
  department: employee.department ?? null,
  startDate: employee.startDate ? employee.startDate.toISOString() : null,
  annualSalaryEUR: employee.annualSalaryEUR ?? null,
  workEmail: employee.workEmail ?? null
});

export const listCompanies = async (): Promise<CompanyReferenceItem[]> => {
  const companies = await CompanyModel.find(
    {},
    {
      _id: 0,
      companyId: 1,
      companyName: 1,
      industry: 1,
      country: 1,
      currentHeadcount: 1
    }
  )
    .sort({ companyName: 1 })
    .lean<Company[]>();

  return companies.map(mapCompany);
};

export const listEmployees = async (query: EmployeesQuery): Promise<EmployeeReferenceItem[]> => {
  const filter: FilterQuery<Employee> = {};

  if (query.companyId) {
    filter.companyId = query.companyId;
  }

  if (query.q) {
    filter.$or = [
      { fullName: { $regex: query.q, $options: "i" } },
      { employeeId: { $regex: query.q, $options: "i" } },
      { workEmail: { $regex: query.q, $options: "i" } }
    ];
  }

  const employees = await EmployeeModel.find(
    filter,
    {
      _id: 0,
      employeeId: 1,
      companyId: 1,
      fullName: 1,
      role: 1,
      department: 1,
      startDate: 1,
      annualSalaryEUR: 1,
      workEmail: 1
    }
  )
    .sort({ fullName: 1 })
    .lean<Employee[]>();

  return employees.map(mapEmployee);
};
