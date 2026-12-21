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
  const secret = process.env.APP_SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  // Ephemeral deterministic warning-free dev fallback only outside production
  if (process.env.NODE_ENV !== "production") {
    return "dev-only-tokenpilot-ephemeral-session-secret";
  }
  throw new Error("APP_SESSION_SECRET environment variable must be configured in production.");
}

export function hashIpForRateLimit(ip: string): string {
  const salt = process.env.IP_HASH_SALT ?? getSessionSecret();
  const utcDay = new Date().toISOString().slice(0, 10);
  return sha256Hex(`${utcDay}:${salt}:${ip}`).slice(0, 24);
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}

export function sanitizePublicLabel(input: string): string {
  // Strip email addresses and URLs so users do not accidentally leak PII on /share/[slug]
  return input
    .trim()
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted]")
    .replace(/https?:\/\/\S+/gi, "[redacted]")
    .slice(0, 80);
}

export const OWNER_COOKIE_NAME = "tp_owner_session";
