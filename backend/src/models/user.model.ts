import { type HydratedDocument, type Model, model, models, Schema, type InferSchemaType } from "mongoose";

import { userRoles } from "./shared";

const userSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      trim: true
    },
    displayName: {
      type: String,
      required: true,
      trim: true
    },
    role: {
      type: String,
      enum: userRoles,
      required: true
    },
    dailyRequestLimit: {
      type: Number,
      required: true,
      min: 0
    },
    active: {
      type: Boolean,
      required: true,
      default: true
    }
  },
  {
    collection: "users",
    timestamps: true
  }
);

userSchema.index({ userId: 1 }, { unique: true });
userSchema.index({ role: 1, active: 1 });

export type User = InferSchemaType<typeof userSchema>;
export type UserDocument = HydratedDocument<User>;

export const UserModel: Model<User> =
  (models.User as Model<User> | undefined) ?? model<User>("User", userSchema);
