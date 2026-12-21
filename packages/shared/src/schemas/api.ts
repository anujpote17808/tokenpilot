import type {
  ModelPricingEntry,
  ReportCalculationResult,
  StoredPublicReport,
} from "../types/domain.js";
import type { AIIntakeResponse } from "../schemas/workload.js";

export interface HealthResponse {
  status: "ok";
  service: "tokenpilot-api";
  timestamp: string;
  capabilities: {
    database: "configured" | "missing_env";
    aiIntake: "configured" | "missing_env";
    email: "configured" | "missing_env";
  };
}

export interface ReadinessResponse {
  status: "ready" | "degraded";
  service: "tokenpilot-api";
  timestamp: string;
  checks: {
    catalogLoaded: boolean;
    modelCount: number;
    database: "configured" | "missing_env";
    aiIntake: "configured" | "missing_env";
    email: "configured" | "missing_env";
  };
}

export interface CreateReportResponse {
  persisted: boolean;
  id: string;
  publicSlug: string | null;
  calculation: ReportCalculationResult;
  notice?: string;
}

export interface SaveReportResponse {
  saved: boolean;
  duplicate: boolean;
  publicSlug: string;
  shareUrl: string;
  expiresAt: string;
  emailSent: boolean;
  emailStatus: string;
}

export interface PriceAlertResponse {
  subscribed: boolean;
  duplicate: boolean;
}

export interface PricingCatalogResponse {
  pricingSnapshotTag: string;
  verifiedAt: string;
  modelCount: number;
  providers: string[];
  models: ModelPricingEntry[];
}

export type GetReportResponse = StoredPublicReport;
export type GetShareReportResponse = StoredPublicReport;
export type IntakeApiResponse = AIIntakeResponse;
