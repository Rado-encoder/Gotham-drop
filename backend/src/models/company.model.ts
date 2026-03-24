import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from "mongoose";

const companySchema = new Schema(
  {
    companyId: {
      type: String,
      required: true,
      trim: true
    },
    companyName: {
      type: String,
      required: true,
      trim: true
    },
    industry: {
      type: String,
      trim: true,
      default: null
    },
    country: {
      type: String,
      trim: true,
      default: null
    },
    currentHeadcount: {
      type: Number,
      min: 0,
      default: null
    }
  },
  {
    collection: "companies",
    timestamps: true
  }
);

companySchema.index({ companyId: 1 }, { unique: true });
companySchema.index({ companyName: 1 });
companySchema.index({ country: 1, industry: 1 });

export type Company = InferSchemaType<typeof companySchema>;
export type CompanyDocument = HydratedDocument<Company>;

export const CompanyModel: Model<Company> =
  (models.Company as Model<Company> | undefined) ?? model<Company>("Company", companySchema);
