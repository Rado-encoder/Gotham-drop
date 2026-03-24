export type AppErrorOptions = {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
  exposeDetails?: boolean;
};

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;
  readonly exposeDetails: boolean;

  constructor({ statusCode, code, message, details, exposeDetails = false }: AppErrorOptions) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.exposeDetails = exposeDetails;
  }
}

export const isAppError = (error: unknown): error is AppError => error instanceof AppError;
