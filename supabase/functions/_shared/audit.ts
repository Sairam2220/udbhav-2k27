// UDBHAV 2K27 — audit trail for the actions of all three roles.
// Payment and registration status changes are recorded by database triggers
// (migration 0009); everything else is recorded here. The table is append-only.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";

export interface Actor {
  id: string;
  email: string;
  role: "admin" | "lab_tech_lead" | "payment_verifier";
}

export interface AuditOptions {
  details?: unknown;
  previous?: unknown;
  next?: unknown;
  /** teams.id, so the entry appears in that team's activity timeline. */
  teamRef?: string | null;
}

export async function writeAudit(
  admin: SupabaseClient,
  actor: Actor,
  action: string,
  entity: string,
  entityId: string | null,
  options: AuditOptions = {},
): Promise<{ ok: boolean }> {
  const { error } = await admin.from("audit_log").insert({
    actor_user_id: actor.id,
    actor_email: actor.email,
    actor_role: actor.role,
    action,
    entity,
    entity_id: entityId,
    details: options.details ?? null,
    previous_value: options.previous ?? null,
    new_value: options.next ?? null,
    team_ref: options.teamRef ?? null,
  });
  if (error) console.error("audit_log insert failed", action, error.message);
  return { ok: !error };
}

/** Sessions this instance already recorded, to avoid a write per request. */
const recorded = new Set<string>();

/**
 * Record a sign-in the first time a session is used. The key comes from the
 * verified JWT, so the browser cannot skip or forge the entry.
 */
export async function recordSignIn(
  admin: SupabaseClient,
  actor: Actor,
  token: string,
): Promise<void> {
  let key: string;
  try {
    const part = token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(part));
    key = `${actor.role}:${actor.id}:${claims.session_id ?? claims.iat}`;
  } catch {
    return;
  }
  if (recorded.has(key)) return;
  const { error } = await admin.from("audit_log").upsert(
    {
      actor_user_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: "signed_in",
      entity: "auth",
      entity_id: actor.id,
      session_key: key,
    },
    { onConflict: "session_key", ignoreDuplicates: true },
  );
  if (error) console.error("sign-in audit failed", error.message);
  else recorded.add(key);
}
