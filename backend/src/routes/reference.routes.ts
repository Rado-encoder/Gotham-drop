import { Router } from "express";

import { getCompaniesController, getEmployeesController } from "../controllers/reference.controller";
import { validateRequest } from "../middlewares/validation.middleware";
import { companiesQuerySchema, employeesQuerySchema } from "../validators/reference.validators";

export const referenceRouter = Router();

referenceRouter.get("/companies", validateRequest({ query: companiesQuerySchema }), getCompaniesController);
referenceRouter.get("/employees", validateRequest({ query: employeesQuerySchema }), getEmployeesController);
