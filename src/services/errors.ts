import { describeFirebaseError, type SignInMethod } from "@/lib/auth-errors";

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export function errorMessage(error: unknown, method?: SignInMethod): string {
  if (error instanceof AppError) return error.message;
  return describeFirebaseError(error, method);
}
