import type { RequestHandler } from "express";

import { listCompanies, listEmployees } from "../services/reference.service";
import { asyncHandler } from "../utils/async-handler";
import { sendValidatedJson } from "../utils/response";
import {
  companiesResponseSchema,
  employeesResponseSchema,
  type EmployeesQuery
} from "../validators/reference.validators";

export const getCompaniesController: RequestHandler = asyncHandler(async (_request, response) => {
  const items = await listCompanies();
  sendValidatedJson(response, 200, companiesResponseSchema, { items });
});

export const getEmployeesController: RequestHandler = asyncHandler(async (request, response) => {
  const items = await listEmployees(request.query as EmployeesQuery);
  sendValidatedJson(response, 200, employeesResponseSchema, { items });
});
