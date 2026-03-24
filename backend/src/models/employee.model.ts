import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from "mongoose";

const employeeSchema = new Schema(
  {
    employeeId: {
      type: String,
      required: true,
      trim: true
    },
    companyId: {
      type: String,
      required: true,
      trim: true
    },
    fullName: {
      type: String,
      required: true,
      trim: true
    },
    role: {
      type: String,
      trim: true,
      default: null
    },
    department: {
      type: String,
      trim: true,
      default: null
    },
    startDate: {
      type: Date,
      default: null
    },
    annualSalaryEUR: {
      type: Number,
      min: 0,
      default: null
    },
    lastCompensationEffectiveDate: {
      type: Date,
      default: null
    },
    lastBonusEUR: {
      type: Number,
      min: 0,
      default: null
    },
    lastBonusEffectiveDate: {
      type: Date,
      default: null
    },
    employmentStatus: {
      type: String,
      trim: true,
      default: "active"
    },
    employmentType: {
      type: String,
      trim: true,
      default: "employee"
    },
    endDate: {
      type: Date,
      default: null
    },
    workEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: null
    }
  },
  {
    collection: "employees",
    timestamps: true
  }
);

employeeSchema.index({ employeeId: 1 }, { unique: true });
employeeSchema.index({ companyId: 1 });
employeeSchema.index({ fullName: 1 });
employeeSchema.index({ companyId: 1, fullName: 1 });
employeeSchema.index({ workEmail: 1 }, { sparse: true });

export type Employee = InferSchemaType<typeof employeeSchema>;
export type EmployeeDocument = HydratedDocument<Employee>;

export const EmployeeModel: Model<Employee> =
  (models.Employee as Model<Employee> | undefined) ?? model<Employee>("Employee", employeeSchema);
