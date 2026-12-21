import crypto from "node:crypto";

const SLUG_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function generatePublicSlug(length = 12): string {
  const randomBytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    const byte = randomBytes[i] ?? 0;
    out += SLUG_ALPHABET[byte % SLUG_ALPHABET.length];
  }
  return out;
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function getSessionSecret(): string {
  const secret = process.env.APP_SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV !== "production") {
    return "dev-only-tokenpilot-ephemeral-session-secret";
  }
  throw new Error("APP_SESSION_SECRET environment variable must be configured in production.");
}

let ephemeralRateLimitSalt: string | null = null;
let warnedMissingRateLimitSalt = false;

function getRateLimitSalt(): string {
  const configuredSalt = process.env.IP_HASH_SALT?.trim();
  if (configuredSalt) return configuredSalt;

  const configuredSecret = process.env.APP_SESSION_SECRET?.trim();
  if (configuredSecret && configuredSecret.length >= 16) return configuredSecret;

  if (process.env.NODE_ENV !== "production") {
    return getSessionSecret();
  }

  // Stateless preview and missing-key fallback routes still require salted daily IP hashing
  // without crashing when APP_SESSION_SECRET / IP_HASH_SALT are not provisioned.
  if (!ephemeralRateLimitSalt) {
    ephemeralRateLimitSalt = crypto.randomBytes(32).toString("hex");
  }
  if (!warnedMissingRateLimitSalt) {
    warnedMissingRateLimitSalt = true;
    console.warn(
      "[TokenPilot API] Neither IP_HASH_SALT nor APP_SESSION_SECRET is configured; using an ephemeral per-process CSPRNG salt for rate-limit IP hashing."
    );
  }
  return ephemeralRateLimitSalt;
}

export function hashIpForRateLimit(ip: string): string {
  const salt = getRateLimitSalt();
  const utcDay = new Date().toISOString().slice(0, 10);
  return sha256Hex(`${utcDay}:${salt}:${ip}`).slice(0, 24);
}

export function extractClientIp(
  headers: Record<string, string | string[] | undefined>,
  fallbackIp?: string
): string {
  const forwarded = headers["x-forwarded-for"];
  const rawForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (rawForwarded) {
    const first = rawForwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers["x-real-ip"];
  const rawRealIp = Array.isArray(realIp) ? realIp[0] : realIp;
  if (rawRealIp?.trim()) return rawRealIp.trim();
  return fallbackIp || "unknown";
}

export function sanitizePublicLabel(input: string): string {
  return input
    .trim()
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted]")
    .replace(/https?:\/\/\S+/gi, "[redacted]")
    .slice(0, 80);
}
