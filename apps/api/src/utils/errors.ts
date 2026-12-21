import type { ApiErrorCode } from "@tokenpilot/shared";

export class AppError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly httpStatus: number,
    public readonly issues?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = "AppError";
  }
}
