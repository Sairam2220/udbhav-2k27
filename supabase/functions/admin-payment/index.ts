// UDBHAV 2K27 — admin-payment Edge Function
// Admin-only payment actions. Verifies the caller's Supabase Auth JWT and
// confirms their user id exists in public.admin_users before allowing any
// status change or signed screenshot URL. Status changes use the service role
// and trigger the corresponding n8n notification (idempotent via email_events),
// then email the Team Leader (logged/retried via public.email_logs).
//
// Actions (POST JSON):
//   { action: "approve", paymentId }
//   { action: "reject",  paymentId, reason? }
//   { action: "screenshot_url", paymentId }

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import { triggerN8nEvent } from "../_shared/n8n.ts";
import {
  paymentApprovedEmail,
  paymentRejectedEmail,
  sendNotification,
} from "../_shared/email.ts";

const BUCKET = "payment-screenshots";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return errorResponse("Unauthorized", 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

  // Verify the caller's JWT using an anon-key client.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return errorResponse("Unauthorized", 401);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  // Confirm admin allow-list membership (never trust the client).
  const { data: adminRow, error: adminLookupError } = await admin
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (adminLookupError) {
    // A backend/privilege failure must not look like "not an admin".
    console.error("admin_users lookup failed", adminLookupError.message);
    return errorResponse("Could not verify admin access.", 500);
  }
  if (!adminRow) {
    return errorResponse("Forbidden: admin access required.", 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const action = String(body.action ?? "");
  const paymentId = String(body.paymentId ?? "");
  if (!paymentId) return errorResponse("paymentId is required.", 400);

  const { data: payment, error: payError } = await admin
    .from("payments")
    .select(
      "id, team_id, transaction_id, screenshot_path, payment_status, amount, round",
    )
    .eq("id", paymentId)
    .maybeSingle();
  if (payError || !payment) return errorResponse("Payment not found.", 404);

  if (action === "screenshot_url") {
    if (!payment.screenshot_path) {
      return errorResponse("No screenshot on file.", 404);
    }
    const { data: signed, error: signError } = await admin.storage
      .from(BUCKET)
      .createSignedUrl(payment.screenshot_path, 60 * 10);
    if (signError || !signed) {
      return errorResponse("Could not create signed URL.", 500);
    }
    return jsonResponse({ ok: true, url: signed.signedUrl, expiresIn: 600 });
  }

  if (action !== "approve" && action !== "reject") {
    return errorResponse("Unknown action.", 400);
  }

  if (
    payment.payment_status === "approved" ||
    payment.payment_status === "rejected"
  ) {
    return errorResponse("Payment has already been finalized.", 409);
  }

  const isRound2 = payment.round === 2;
  const newStatus = action === "approve" ? "approved" : "rejected";
  const registrationStatus = action === "approve" ? "confirmed" : "rejected";
  const reason =
    action === "reject" && typeof body.reason === "string" && body.reason.trim()
      ? body.reason.trim().slice(0, 500)
      : null;

  // The status filter makes this an atomic claim: when two admins decide at the
  // same moment only one update matches a row, the other gets a 409.
  const { data: claimedRows, error: updatePayError } = await admin
    .from("payments")
    .update({
      payment_status: newStatus,
      rejection_reason: reason,
      reviewed_by: userData.user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", paymentId)
    .in("payment_status", ["pending", "under_review"])
    .select("id");
  if (updatePayError) {
    console.error("payment update failed", updatePayError);
    return errorResponse("Could not update payment.", 500);
  }
  if (!claimedRows || claimedRows.length === 0) {
    return errorResponse("Payment has already been finalized.", 409);
  }

  // Only the Round 1 payment decides the registration. A Round 2 decision
  // leaves a confirmed registration as it is.
  const { error: updateTeamError } = isRound2
    ? { error: null }
    : await admin
        .from("teams")
        .update({ registration_status: registrationStatus })
        .eq("id", payment.team_id);
  if (updateTeamError) {
    console.error("team update failed", updateTeamError);
    // Release the decision so the admin can retry; otherwise the payment would
    // be final while the team stays pending forever.
    const { error: revertError } = await admin
      .from("payments")
      .update({
        payment_status: payment.payment_status,
        rejection_reason: null,
        reviewed_by: null,
        reviewed_at: null,
      })
      .eq("id", paymentId);
    if (revertError) console.error("payment revert failed", revertError);
    return errorResponse("Could not update registration status.", 500);
  }

  // Trigger the matching n8n notification (idempotent, server-side only).
  const { data: team } = await admin
    .from("teams")
    .select(
      "id, team_id, team_name, team_size, registration_status, domain_id, problem_statement_id",
    )
    .eq("id", payment.team_id)
    .maybeSingle();
  const { data: leader } = await admin
    .from("team_members")
    .select("full_name, email, whatsapp_mobile_number")
    .eq("team_id", payment.team_id)
    .eq("member_number", 1)
    .maybeSingle();

  if (team && leader) {
    await triggerN8nEvent(
      admin,
      team.id,
      isRound2
        ? // A rejected Round 2 payment can be resubmitted, so each decided
          // transaction is its own event.
          `round2_payment_${newStatus}:${payment.transaction_id}`
        : `payment_${newStatus}`,
      {
        teamId: team.team_id,
        teamName: team.team_name,
        domainId: team.domain_id,
        problemStatementId: team.problem_statement_id,
        paymentStatus: newStatus,
        leader: {
          fullName: leader.full_name,
          email: leader.email,
          whatsappMobileNumber: leader.whatsapp_mobile_number ?? null,
        },
      },
    );

    // Payment decision email to the Team Leader. Email problems never fail
    // the payment update: failures are logged to email_logs for retry.
    try {
      const emailData = {
        leaderName: leader.full_name,
        teamName: team.team_name,
        teamCode: team.team_id,
        round: isRound2 ? (2 as const) : (1 as const),
        teamSize: Number(team.team_size),
        amount: payment.amount != null ? Number(payment.amount) : null,
        transactionId: payment.transaction_id,
        rejectionReason: reason,
      };
      const template =
        action === "approve"
          ? paymentApprovedEmail(emailData)
          : paymentRejectedEmail(emailData);
      await sendNotification({
        admin,
        emailType:
          action === "approve" ? "payment_approved" : "payment_rejected",
        teamRowId: team.id,
        teamCode: team.team_id,
        paymentId: paymentId,
        recipientEmail: leader.email,
        recipientName: leader.full_name,
        subject: template.subject,
        html: template.html,
        text: template.text,
        // One notification per payment decision type per payment.
        dedupeKey: isRound2
          ? `payment:${paymentId}:${payment.transaction_id}`
          : `payment:${paymentId}`,
      });
    } catch (err) {
      console.error("payment decision email error", err);
    }
  }

  return jsonResponse({
    ok: true,
    paymentStatus: newStatus,
    registrationStatus: team?.registration_status ?? registrationStatus,
  });
});
