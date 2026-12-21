import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isDatabaseConfigured } from "../config/env.js";

export { isDatabaseConfigured };

let cachedAdminClient: SupabaseClient | null = null;
let cachedKeySignature: string | null = null;

/**
 * Server-only Supabase admin client using the service role key.
 * NEVER import this module from frontend packages.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    throw new Error("DATABASE_NOT_CONFIGURED");
  }

  const sig = `${url}:${serviceKey.slice(0, 8)}`;
  if (!cachedAdminClient || cachedKeySignature !== sig) {
    cachedAdminClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedKeySignature = sig;
  }

  return cachedAdminClient;
}
