import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Each setting is read by its full name. Using import.meta.env as a whole would
// put every VITE_ setting of the build machine into the public files.
export const SUPABASE_URL = (
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? ""
).trim();
export const SUPABASE_ANON_KEY = (
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? ""
).trim();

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
