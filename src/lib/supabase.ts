import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const env = import.meta.env as Record<string, string | undefined>;

export const SUPABASE_URL = (env["VITE_SUPABASE_URL"] ?? "").trim();
export const SUPABASE_ANON_KEY = (env["VITE_SUPABASE_ANON_KEY"] ?? "").trim();

/** True when the frontend has been configured with a Supabase project. */
export const isSupabaseConfigured =
  SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;

/**
 * Browser Supabase client — uses ONLY the public anon key. Never holds the
 * service role key. Sensitive writes go through Edge Functions.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

/** Read a Vite env value trimmed, returning null when empty. */
export function readEnv(name: string): string | null {
  const raw = env[name];
  return raw && raw.trim() !== "" ? raw.trim() : null;
}
