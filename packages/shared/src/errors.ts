export const API_ERROR_CODES = [
  "INVALID_REQUEST",
  "INVALID_ID",
  "INVALID_SLUG",
  "VALIDATION_ERROR",
  "INPUT_TOO_LARGE",
  "CALCULATION_ERROR",
  "RATE_LIMITED",
  "UNAUTHORIZED",
  "TOKEN_EXPIRED",
  "NOT_FOUND",
  "DATABASE_NOT_CONFIGURED",
  "DATABASE_ERROR",
  "SAVE_FAILED",
  "ALERT_FAILED",
  "MISSING_API_KEY",
  "BUDGET_EXHAUSTED",
  "PROVIDER_TIMEOUT",
  "INVALID_JSON",
  "SCHEMA_MISMATCH",
  "PROVIDER_ERROR",
  "INTERNAL_ERROR",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErrorResponse {
  code: ApiErrorCode;
  error: string;
  requestId?: string;
  issues?: Array<{ path: string; message: string }>;
}
