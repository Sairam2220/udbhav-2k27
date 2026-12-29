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
): Promise<{ id: string; email: string; token: string } | null> {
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
  return {
    id: user.id,
    email: (data.email ?? user.email).toLowerCase(),
    token: user.token,
  };
}

/** A Lab Lead / Tech Lead (lab_tech_leads table). */
export interface LeadIdentity {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  /** Domains an admin assigned; the only teams this lead may see. */
  domains: string[];
  token: string;
}

/** Returns the row if the caller is an active Lab Lead / Tech Lead, else null. */
export async function requireLead(
  req: Request,
  admin: SupabaseClient,
): Promise<LeadIdentity | null> {
  const user = await getAuthUser(req);
  if (!user) return null;
  const { data, error } = await admin
    .from("lab_tech_leads")
    .select("id, user_id, email, full_name, is_active, assigned_domains")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    console.error("requireLead: lab_tech_leads lookup failed", error.message);
    throw new Error("LEAD_LOOKUP_FAILED");
  }
  if (!data || !data.is_active) return null;
  return {
    id: data.id,
    userId: user.id,
    email: (data.email ?? user.email).toLowerCase(),
    fullName: data.full_name,
    domains: data.assigned_domains ?? [],
    token: user.token,
  };
}

/**
 * An admin or an active Payment Verifier: the only people who may see and
 * decide payments. Lab Leads / Tech Leads are neither.
 */
export async function requirePaymentReviewer(
  req: Request,
  admin: SupabaseClient,
): Promise<{
  id: string;
  email: string;
  token: string;
  role: "admin" | "payment_verifier";
  fullName: string | null;
} | null> {
  const user = await getAuthUser(req);
  if (!user) return null;
  const [adminRow, verifier] = await Promise.all([
    admin
      .from("admin_users")
      .select("email")
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("payment_verifiers")
      .select("email, full_name, is_active, revoked_at")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (adminRow.error || verifier.error) {
    console.error(
      "requirePaymentReviewer: lookup failed",
      (adminRow.error ?? verifier.error)!.message,
    );
    throw new Error("REVIEWER_LOOKUP_FAILED");
  }
  if (adminRow.data)
    return {
      ...user,
      email: (adminRow.data.email ?? user.email).toLowerCase(),
      role: "admin",
      fullName: null,
    };
  const v = verifier.data;
  if (!v || !v.is_active || v.revoked_at) return null;
  return {
    ...user,
    email: v.email.toLowerCase(),
    role: "payment_verifier",
    fullName: v.full_name,
  };
}

/** Standard 401/403 responses so every function responds consistently. */
export function unauthorized() {
  return errorResponse("Unauthorized", 401);
}

export function forbidden(message = "Forbidden") {
  return errorResponse(message, 403);
}

export { handleOptions, jsonResponse, errorResponse };
