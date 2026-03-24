import { UserModel, type User } from "../models";
import { AppError } from "../utils/http-errors";

export const resolveActiveUser = async (userId: string | null): Promise<User> => {
  if (!userId) {
    throw new AppError({
      statusCode: 400,
      code: "MISSING_USER_ID",
      message: "x-user-id header is required for processing requests"
    });
  }

  const user = await UserModel.findOne({ userId }).lean<User | null>();

  if (!user) {
    throw new AppError({
      statusCode: 404,
      code: "USER_NOT_FOUND",
      message: "User was not found"
    });
  }

  if (!user.active) {
    throw new AppError({
      statusCode: 403,
      code: "USER_INACTIVE",
      message: "User is inactive"
    });
  }

  return user;
};
