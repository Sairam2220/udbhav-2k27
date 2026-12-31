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

/** The caller has no working sign-in: no token, or one that is not accepted. */
class SignInRequired extends Error {}

/**
 * Verify the bearer JWT with Supabase Auth and return its user. Throws
 * SignInRequired when the token is missing, invalid, expired or its session has
 * ended, and another error when Supabase Auth could not check it. Neither may
 * look like a signed-in user without the role.
 */
export async function getAuthUser(
  req: Request,
): Promise<{ id: string; email: string; token: string }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) throw new SignInRequired("no token");
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    },
  );
  const { data, error } = await userClient.auth.getUser();
  if (error) {
    const reason = `${error.status} ${error.code ?? ""} ${error.message}`;
    // A refused API key is our configuration, not the caller's sign-in.
    const refused =
      [400, 401, 403, 404].includes(error.status ?? 0) &&
      !/api key/i.test(error.message);
    if (refused) throw new SignInRequired(reason);
    throw new Error(`AUTH_CHECK_FAILED: ${reason}`);
  }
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

/** The response when a role check above throws: 401 to sign in again, or 500. */
export function authFailure(source: string, err: unknown, message: string) {
  if (err instanceof SignInRequired) {
    console.warn(`${source}: sign-in refused`, err.message);
    return errorResponse("Your sign-in has ended. Please sign in again.", 401);
  }
  console.error(`${source} auth error`, err);
  return errorResponse(message, 500);
}

export function forbidden(message = "Forbidden") {
  return errorResponse(message, 403);
}

export { handleOptions, jsonResponse, errorResponse };
