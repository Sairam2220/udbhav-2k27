// UDBHAV 2K27 — Payment Verifier accounts. Called from admin-api only, after
// the caller has been confirmed as an admin.
//
// Nobody types or sees a password here: the verifier gets a one-time link by
// email and sets their own. The link is never logged or returned.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, jsonResponse } from "./cors.ts";
import { fetchAll } from "./db.ts";
import { sendNotification, SITE_URL, verifierAccessEmail } from "./email.ts";

const COLUMNS =
  "id, user_id, email, full_name, is_active, deactivated_at, revoked_at, invited_at, accepted_at, last_login_at, created_at";
/** Long enough to outlast the event; lifted again by a new invitation. */
const BAN = "87600h";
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

/** Email a one-time link. The account is created with the first invitation. */
async function sendLink(
  admin: SupabaseClient,
  actor: Actor,
  to: { email: string; name: string },
  invitation: boolean,
  newAccount: boolean,
): Promise<{ userId: string | null; error: string | null }> {
  const { data, error } = newAccount
    ? await admin.auth.admin.generateLink({
        type: "invite",
        email: to.email,
        options: { data: { role: "payment_verifier", full_name: to.name } },
      })
    : await admin.auth.admin.generateLink({
        type: "recovery",
        email: to.email,
      });
  if (error || !data.user || !data.properties?.hashed_token)
    return {
      userId: null,
      error: error?.message ?? "Could not create a link.",
    };
  const link = `${SITE_URL}/verifier/set-password#token=${encodeURIComponent(data.properties.hashed_token)}&type=${newAccount ? "invite" : "recovery"}`;
  const sent = await sendNotification({
    admin,
    actor,
    emailType: invitation ? "verifier_invitation" : "verifier_access_reset",
    teamRowId: null,
    teamCode: null,
    recipientEmail: to.email,
    recipientName: to.name,
    ...verifierAccessEmail({ name: to.name, link, invitation }),
    dedupeKey: `verifier:${crypto.randomUUID()}`,
  });
  return {
    userId: data.user.id,
    error: sent.status === "sent" ? null : (sent.error ?? "Email not sent."),
  };
}

export async function handleVerifierAction(
  admin: SupabaseClient,
  actor: Actor,
  body: Record<string, unknown>,
): Promise<Response> {
  const action = s(body.action);

  if (action === "verifiers_list") {
    const [verifiers, payments, activity] = await Promise.all([
      admin
        .from("payment_verifiers")
        .select(COLUMNS)
        .order("created_at", { ascending: false }),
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
          .eq("actor_role", "payment_verifier")
          .order("id")
          .range(from, to),
      ),
    ]);
    if (verifiers.error || payments.error || activity.error)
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

  if (action === "verifier_invite") {
    const email = s(body.email).toLowerCase();
    const name = s(body.fullName);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      return errorResponse("Enter a valid email address.", 422);
    if (name.length < 2 || name.length > 120)
      return errorResponse("Enter the person's full name.", 422);
    // One account has one role.
    const [verifier, lead, adminUser] = await Promise.all(
      ["payment_verifiers", "lab_tech_leads", "admin_users"].map((table) =>
        admin
          .from(table)
          .select("email")
          .ilike("email", email.replace(/[%_\\]/g, "\\$&"))
          .limit(1),
      ),
    );
    if (verifier!.error || lead!.error || adminUser!.error)
      return errorResponse("Could not check this email address.", 500);
    if (verifier!.data.length)
      return errorResponse(
        "This person is already a Payment Verifier. Send them a new link instead.",
        409,
      );
    if (lead!.data.length || adminUser!.data.length)
      return errorResponse(
        "This email already has another role. Use a different email address.",
        409,
      );
    const { data: row, error } = await admin
      .from("payment_verifiers")
      .insert({ email, full_name: name, invited_by: actor.id })
      .select(COLUMNS)
      .single();
    if (error) return errorResponse("Could not save the invitation.", 500);
    const link = await sendLink(admin, actor, { email, name }, true, true);
    if (!link.userId) {
      // Nothing was created or emailed, so the empty row is taken back.
      await admin.from("payment_verifiers").delete().eq("id", row.id);
      return errorResponse(
        /already|exists|registered/i.test(link.error ?? "")
          ? "This email already has an account. Use a different email address."
          : `Could not create the invitation: ${link.error}`,
        400,
      );
    }
    const { error: linkError } = await admin
      .from("payment_verifiers")
      .update({ user_id: link.userId })
      .eq("id", row.id);
    if (linkError) return errorResponse("Could not save the account.", 500);
    await writeAudit(
      admin,
      actor,
      "verifier_invited",
      "payment_verifiers",
      row.id,
      { details: { email, email_sent: !link.error, error: link.error } },
    );
    return jsonResponse({ ok: true, emailError: link.error });
  }

  const { data, error } = await admin
    .from("payment_verifiers")
    .select(COLUMNS)
    .eq("id", s(body.id))
    .maybeSingle();
  if (error || !data) return errorResponse("Payment Verifier not found.", 404);
  const verifier = data as unknown as VerifierRow;
  const save = async (
    changes: Record<string, unknown>,
    name: string,
    details: Record<string, unknown> = {},
  ) => {
    const { error } = await admin
      .from("payment_verifiers")
      .update(changes)
      .eq("id", verifier.id);
    if (error) return errorResponse("Could not save the change.", 500);
    await writeAudit(admin, actor, name, "payment_verifiers", verifier.id, {
      details: { email: verifier.email, ...details },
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
          "Access was revoked. Send a new invitation instead.",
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

    case "verifier_revoke": {
      // The row is closed first, so access ends even if Auth does not answer.
      const problem = await save(
        { is_active: false, revoked_at: new Date().toISOString() },
        "verifier_revoked",
      );
      if (problem) return problem;
      if (verifier.user_id) {
        const { error } = await admin.auth.admin.updateUserById(
          verifier.user_id,
          { ban_duration: BAN },
        );
        if (error) console.error("verifier ban failed", error.message);
      }
      return jsonResponse({ ok: true });
    }

    case "verifier_send_link": {
      if (!verifier.is_active && !verifier.revoked_at)
        return errorResponse("Activate this account first.", 409);
      if (verifier.revoked_at && verifier.user_id) {
        const { error } = await admin.auth.admin.updateUserById(
          verifier.user_id,
          { ban_duration: "none" },
        );
        if (error) return errorResponse("Could not restore the account.", 500);
      }
      const invitation = !verifier.accepted_at || Boolean(verifier.revoked_at);
      const link = await sendLink(
        admin,
        actor,
        { email: verifier.email, name: verifier.full_name },
        invitation,
        !verifier.user_id,
      );
      if (!link.userId)
        return errorResponse(`Could not create a link: ${link.error}`, 502);
      const problem = await save(
        {
          user_id: link.userId,
          is_active: true,
          deactivated_at: null,
          revoked_at: null,
          ...(invitation ? { invited_at: new Date().toISOString() } : {}),
        },
        invitation ? "verifier_invited" : "verifier_access_reset",
        { email_sent: !link.error, error: link.error },
      );
      return problem ?? jsonResponse({ ok: true, emailError: link.error });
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
