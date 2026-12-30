// UDBHAV 2K27 — Payment Verifier accounts. Called from admin-api only, after
// the caller has been confirmed as an admin.
//
// Only admins add or remove verifiers, and nothing is emailed. Removing one
// closes the role only: the sign-in account may hold other roles.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { accountFor, resetPassword } from "./accounts.ts";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, jsonResponse } from "./cors.ts";
import { fetchAll } from "./db.ts";

const COLUMNS =
  "id, user_id, email, full_name, is_active, deactivated_at, revoked_at, invited_at, accepted_at, last_login_at, created_at";
const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

interface VerifierRow {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  is_active: boolean;
  revoked_at: string | null;
  accepted_at: string | null;
  [key: string]: unknown;
}

export async function handleVerifierAction(
  admin: SupabaseClient,
  actor: Actor,
  body: Record<string, unknown>,
): Promise<Response> {
  const action = s(body.action);

  if (action === "verifiers_list") {
    const verifiers = await admin
      .from("payment_verifiers")
      .select(COLUMNS)
      .order("created_at", { ascending: false });
    if (verifiers.error)
      return errorResponse("Could not load the Payment Verifiers.", 500);
    // Someone who is also an admin decides payments with admin rights.
    const userIds = verifiers.data.map((v) => v.user_id).filter(Boolean);
    const [payments, activity] = await Promise.all([
      fetchAll<{
        payment_status: string;
        verification_started_by: string | null;
      }>((from, to) =>
        admin
          .from("payments")
          .select("id, payment_status, verification_started_by")
          .in("payment_status", ["pending", "under_review"])
          .order("id")
          .range(from, to),
      ),
      fetchAll<{
        actor_user_id: string | null;
        action: string;
        created_at: string;
      }>((from, to) =>
        admin
          .from("audit_log")
          .select("id, actor_user_id, action, created_at")
          .in("actor_role", ["admin", "payment_verifier"])
          .in("actor_user_id", userIds)
          .order("id")
          .range(from, to),
      ),
    ]);
    if (payments.error || activity.error)
      return errorResponse("Could not load the Payment Verifiers.", 500);
    return jsonResponse({
      ok: true,
      waiting: payments.data.length,
      verifiers: verifiers.data.map((v) => {
        const own = activity.data.filter((a) => a.actor_user_id === v.user_id);
        const count = (...actions: string[]) =>
          own.filter((a) => actions.includes(a.action)).length;
        return {
          ...v,
          stats: {
            // Opened by this verifier and still without a decision.
            underReview: payments.data.filter(
              (p) => p.verification_started_by === v.user_id,
            ).length,
            verified: count("payment_approved"),
            rejected: count("payment_rejected"),
            corrections: count("payment_correction_requested"),
            emailsSent: count("email_sent", "email_resent"),
            lastActivity:
              own
                .map((a) => a.created_at)
                .sort()
                .pop() ?? null,
          },
        };
      }),
    });
  }

  if (action === "verifier_add") {
    const email = s(body.email).toLowerCase();
    const name = s(body.fullName);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      return errorResponse("Enter a valid email address.", 422);
    if (name.length < 2 || name.length > 120)
      return errorResponse("Enter the person's full name.", 422);
    // The email may already be an Admin or a Lab Lead / Tech Lead.
    const byEmail = await admin
      .from("payment_verifiers")
      .select(COLUMNS)
      .eq("email", email)
      .maybeSingle();
    if (byEmail.error)
      return errorResponse("Could not check this email address.", 500);
    const already = "This person is already a Payment Verifier.";
    let row = byEmail.data as unknown as VerifierRow | null;
    if (row?.user_id && !row.revoked_at) return errorResponse(already, 409);

    const account = await accountFor(admin, {
      email,
      fullName: name,
      password: typeof body.password === "string" ? body.password : "",
    });
    if ("response" in account) return account.response;
    if (!row) {
      // The same account, saved here under an earlier email address.
      const byUser = await admin
        .from("payment_verifiers")
        .select(COLUMNS)
        .eq("user_id", account.userId)
        .maybeSingle();
      if (byUser.error)
        return errorResponse("Could not check this email address.", 500);
      row = byUser.data as unknown as VerifierRow | null;
      if (row && !row.revoked_at) return errorResponse(already, 409);
    }

    const values = {
      user_id: account.userId,
      email,
      full_name: name,
      is_active: true,
      deactivated_at: null,
      revoked_at: null,
    };
    // Someone who was removed gets their old row back, with its history.
    const { data: saved, error } = await (
      row
        ? admin.from("payment_verifiers").update(values).eq("id", row.id)
        : admin
            .from("payment_verifiers")
            .insert({ ...values, invited_by: actor.id })
    )
      .select("id")
      .single();
    if (error) {
      // Only an account made a moment ago, for this row, is taken back.
      if (account.created) await admin.auth.admin.deleteUser(account.userId);
      return error.code === "23505"
        ? errorResponse(already, 409)
        : errorResponse("Could not save the Payment Verifier.", 500);
    }
    await writeAudit(
      admin,
      actor,
      "verifier_added",
      "payment_verifiers",
      saved.id,
      { details: { email, new_account: account.created } },
    );
    return jsonResponse({ ok: true, newAccount: account.created });
  }

  const { data, error } = await admin
    .from("payment_verifiers")
    .select(COLUMNS)
    .eq("id", s(body.id))
    .maybeSingle();
  if (error || !data) return errorResponse("Payment Verifier not found.", 404);
  const verifier = data as unknown as VerifierRow;
  const save = async (changes: Record<string, unknown>, name: string) => {
    const { error } = await admin
      .from("payment_verifiers")
      .update(changes)
      .eq("id", verifier.id);
    if (error) return errorResponse("Could not save the change.", 500);
    await writeAudit(admin, actor, name, "payment_verifiers", verifier.id, {
      details: { email: verifier.email },
      previous: Object.fromEntries(
        Object.keys(changes).map((k) => [k, verifier[k] ?? null]),
      ),
      next: changes,
    });
    return null;
  };

  switch (action) {
    case "verifier_update": {
      const active = body.isActive;
      if (typeof active !== "boolean")
        return errorResponse("isActive is required.", 400);
      if (verifier.revoked_at)
        return errorResponse(
          "This person was removed. Add them again instead.",
          409,
        );
      const problem = await save(
        {
          is_active: active,
          deactivated_at: active ? null : new Date().toISOString(),
        },
        active ? "verifier_activated" : "verifier_deactivated",
      );
      return problem ?? jsonResponse({ ok: true });
    }

    case "verifier_remove": {
      if (verifier.revoked_at) return jsonResponse({ ok: true });
      const problem = await save(
        { is_active: false, revoked_at: new Date().toISOString() },
        "verifier_removed",
      );
      return problem ?? jsonResponse({ ok: true });
    }

    case "verifier_reset": {
      if (!verifier.user_id || verifier.revoked_at)
        return errorResponse(
          "This person was removed. Add them again instead.",
          409,
        );
      const refused = await resetPassword(
        admin,
        actor.id,
        verifier.user_id,
        typeof body.password === "string" ? body.password : "",
      );
      if (refused) return refused;
      await writeAudit(
        admin,
        actor,
        "verifier_password_reset",
        "payment_verifiers",
        verifier.id,
        { details: { email: verifier.email } },
      );
      return jsonResponse({ ok: true });
    }

    case "verifier_activity": {
      const { data: entries, error } = await admin
        .from("audit_log")
        .select(
          "id, actor_email, actor_role, action, entity, entity_id, previous_value, new_value, details, created_at",
        )
        .eq("actor_user_id", verifier.user_id)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) return errorResponse("Could not load the activity.", 500);
      return jsonResponse({ ok: true, entries });
    }
  }
  return errorResponse("Unknown action.", 400);
}
