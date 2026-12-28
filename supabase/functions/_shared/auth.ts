// UDBHAV 2K27 — shared server-side auth helpers for Edge Functions.
// Every sensitive operation must verify the caller's Supabase Auth JWT and
// check the appropriate allow-list/role table (never trust the client).

import {
  createClient,
  type SupabaseClient,
} from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "./cors.ts";

export function serviceClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

/** Verify the bearer JWT and return the auth user, or null. */
export async function getAuthUser(
  req: Request,
): Promise<{ id: string; email: string; token: string } | null> {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    },
  );
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return {
    id: data.user.id,
    email: (data.user.email ?? "").toLowerCase(),
    token: authHeader.slice("Bearer ".length),
  };
}

/** Returns the admin row if the caller is an authorised admin, otherwise null. */
export async function requireAdmin(
  req: Request,
  admin: SupabaseClient,
): Promise<{ id: string; email: string } | null> {
  const user = await getAuthUser(req);
  if (!user) return null;
  const { data, error } = await admin
    .from("admin_users")
    .select("user_id, email")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    // Never silently turn a backend/privilege failure into "not an admin".
    console.error("requireAdmin: admin_users lookup failed", error.message);
    throw new Error("ADMIN_LOOKUP_FAILED");
  }
  if (!data) return null;
  return { id: user.id, email: (data.email ?? user.email).toLowerCase() };
}

export interface CoordinatorIdentity {
  id: string;
  userId: string;
  email: string;
  fullName: string;
}

/** Returns the coordinator row if the caller is an active coordinator, else null. */
export async function requireCoordinator(
  req: Request,
  admin: SupabaseClient,
): Promise<CoordinatorIdentity | null> {
  const user = await getAuthUser(req);
  if (!user) return null;
  const { data, error } = await admin
    .from("coordinators")
    .select("id, user_id, email, full_name, is_active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    console.error(
      "requireCoordinator: coordinators lookup failed",
      error.message,
    );
    throw new Error("COORDINATOR_LOOKUP_FAILED");
  }
  if (!data || !data.is_active) return null;
  return {
    id: data.id,
    userId: user.id,
    email: (data.email ?? user.email).toLowerCase(),
    fullName: data.full_name,
  };
}

/** Standard 401/403 responses so every function responds consistently. */
export function unauthorized(role: "admin" | "coordinator" | "user" = "user") {
  return errorResponse("Unauthorized", 401);
}

export function forbidden(message = "Forbidden") {
  return errorResponse(message, 403);
}

export { handleOptions, jsonResponse, errorResponse };
