import type {
  AIIntakeResponse,
  ApiErrorCode,
  ApiErrorResponse,
  CreateReportRequest,
  CreateReportResponse,
  GetReportResponse,
  GetShareReportResponse,
  HealthResponse,
  PriceAlertRequest,
  PriceAlertResponse,
  PricingCatalogResponse,
  SaveReportRequest,
  SaveReportResponse,
} from "@tokenpilot/shared";

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode | "NETWORK_ERROR" | "TIMEOUT" | "INVALID_RESPONSE",
    message: string,
    public readonly requestId?: string
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export interface RequestOptions {
  timeoutMs?: number;
  retries?: number;
  cookieHeader?: string;
}

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Resolves the Fastify backend base URL.
 * - Browser requests use NEXT_PUBLIC_API_URL when configured, otherwise "" (same-origin
 *   rewrite via Next.js `/api/*` proxy so HttpOnly cookies remain first-party).
 * - Server Component requests require an absolute URL (INTERNAL_API_URL -> NEXT_PUBLIC_API_URL
 *   -> http://127.0.0.1:4000).
 */
export function getApiBaseUrl(): string {
  const isServer = typeof window === "undefined";
  if (isServer) {
    return (
      process.env.INTERNAL_API_URL?.trim() ||
      process.env.NEXT_PUBLIC_API_URL?.trim() ||
      "http://127.0.0.1:4000"
    ).replace(/\/$/, "");
  }
  const publicUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  return publicUrl ? publicUrl.replace(/\/$/, "") : "";
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  options: RequestOptions = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = init.method === "GET" ? (options.retries ?? 1) : 0;
  const url = `${getApiBaseUrl()}${path}`;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers = new Headers(init.headers);
      if (init.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      if (options.cookieHeader) {
        headers.set("Cookie", options.cookieHeader);
      }

      const res = await fetch(url, {
        ...init,
        headers,
        credentials: typeof window === "undefined" ? undefined : "include",
        cache: "no-store",
        signal: controller.signal,
      });

      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }

      if (!res.ok) {
        const errBody = (payload ?? {}) as Partial<ApiErrorResponse>;
        const error = new ApiClientError(
          res.status,
          errBody.code ?? "INTERNAL_ERROR",
          errBody.error ??
            (res.status >= 500
              ? "The API returned an unexpected server error. Please try again."
              : "Request failed. Please review your input and try again."),
          errBody.requestId
        );
        // Only retry safe GET requests on transient 502/503/504 errors
        if (
          attempt < maxRetries &&
          (res.status === 502 || res.status === 503 || res.status === 504)
        ) {
          lastError = error;
          continue;
        }
        throw error;
      }

      if (payload === null || typeof payload !== "object") {
        throw new ApiClientError(
          res.status,
          "INVALID_RESPONSE",
          "Server returned an invalid response payload."
        );
      }

      return payload as T;
    } catch (err) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      if (err instanceof Error && err.name === "AbortError") {
        lastError = new ApiClientError(
          408,
          "TIMEOUT",
          "Request timed out while contacting the TokenPilot API."
        );
      } else {
        lastError = new ApiClientError(
          0,
          "NETWORK_ERROR",
          "Network error reaching the TokenPilot API. Please try again."
        );
      }
      if (attempt >= maxRetries) {
        throw lastError;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new ApiClientError(0, "NETWORK_ERROR", "Unable to complete API request.");
}

export const apiClient = {
  getHealth(options?: RequestOptions) {
    return requestJson<HealthResponse>("/api/health", { method: "GET" }, options);
  },

  getPricing(options?: RequestOptions) {
    return requestJson<PricingCatalogResponse>(
      "/api/pricing",
      { method: "GET" },
      options
    );
  },

  extractIntake(description: string, options?: RequestOptions) {
    return requestJson<AIIntakeResponse>(
      "/api/intake",
      {
        method: "POST",
        body: JSON.stringify({ description }),
      },
      { timeoutMs: 20_000, ...options }
    );
  },

  createReport(payload: CreateReportRequest, options?: RequestOptions) {
    return requestJson<CreateReportResponse>(
      "/api/reports",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      options
    );
  },

  getReportById(id: string, accessToken?: string, options?: RequestOptions) {
    const query = accessToken ? `?token=${encodeURIComponent(accessToken)}` : "";
    return requestJson<GetReportResponse>(
      `/api/reports/${encodeURIComponent(id)}${query}`,
      { method: "GET" },
      options
    );
  },

  saveReport(id: string, payload: SaveReportRequest, options?: RequestOptions) {
    return requestJson<SaveReportResponse>(
      `/api/reports/${encodeURIComponent(id)}/save`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      options
    );
  },

  getPublicShareReport(slug: string, options?: RequestOptions) {
    return requestJson<GetShareReportResponse>(
      `/api/share/${encodeURIComponent(slug)}`,
      { method: "GET" },
      options
    );
  },

  subscribePriceAlert(payload: PriceAlertRequest, options?: RequestOptions) {
    return requestJson<PriceAlertResponse>(
      "/api/alerts",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      options
    );
  },
};
