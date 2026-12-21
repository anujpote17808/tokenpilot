import { getSupabaseAdmin, isDatabaseConfigured } from "../database/supabase.js";
import { hashIpForRateLimit } from "../utils/tokens.js";

export interface RateLimitOptions {
  namespace: string;
  identifier: string;
  maxRequests: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Uses Postgres RPC `check_rate_limit` when Supabase is configured (survives restarts/replicas),
 * and a process-local bucket strictly for non-DB execution/testing.
 */
const memoryBuckets = new Map<string, number>();

export async function checkRateLimit(opts: RateLimitOptions): Promise<RateLimitResult> {
  const nowSec = Math.floor(Date.now() / 1000);
  const windowStartSec = Math.floor(nowSec / opts.windowSeconds) * opts.windowSeconds;
  const retryAfterSeconds = Math.max(1, windowStartSec + opts.windowSeconds - nowSec);
  const hashedId = hashIpForRateLimit(opts.identifier);
  const bucketKey = `${opts.namespace}:${hashedId}`;

  if (isDatabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.rpc("check_rate_limit", {
        p_bucket_key: bucketKey,
        p_window_start: new Date(windowStartSec * 1000).toISOString(),
        p_max_requests: opts.maxRequests,
      });
      if (!error && typeof data === "boolean") {
        return { allowed: data, retryAfterSeconds };
      }
    } catch {
      // Fall through to process-local limiter so transient DB errors don't bypass protection
    }
  }

  const memKey = `${bucketKey}:${windowStartSec}`;
  const current = (memoryBuckets.get(memKey) ?? 0) + 1;
  memoryBuckets.set(memKey, current);

  if (memoryBuckets.size > 500) {
    const oldestAllowed = windowStartSec - opts.windowSeconds;
    for (const key of memoryBuckets.keys()) {
      const suffix = Number(key.split(":").pop());
      if (Number.isFinite(suffix) && suffix < oldestAllowed) {
        memoryBuckets.delete(key);
      }
    }
  }

  return {
    allowed: current <= opts.maxRequests,
    retryAfterSeconds,
  };
}

export function resetMemoryRateLimitsForTests(): void {
  memoryBuckets.clear();
}
