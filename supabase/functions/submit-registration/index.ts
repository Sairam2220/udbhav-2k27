// UDBHAV 2K27 — submit-registration Edge Function
// Public registration entry point. Validates the full payload server-side
// (never trusting the client), uploads the payment screenshot to the private
// bucket, persists team + members + payment atomically via the register_team
// RPC and triggers the registration-submitted n8n notification.
//
// Env (Supabase secrets):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto-provided)
//   N8N_WEBHOOK_URL, N8N_WEBHOOK_SECRET (optional — automation disabled if unset)
//   GMAIL_USERNAME, GMAIL_APP_PASSWORD (registration confirmation email)

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import { triggerN8nEvent } from "../_shared/n8n.ts";
import {
  registrationConfirmationEmail,
  sendNotification,
} from "../_shared/email.ts";
import {
  readScreenshot,
  removeScreenshot,
  storeScreenshot,
} from "../_shared/screenshot.ts";
import {
  REGISTRATION_CLOSED_MESSAGE,
  registrationClosed,
  validateRegistration,
} from "../_shared/validation.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);
  if (registrationClosed()) {
    return errorResponse(REGISTRATION_CLOSED_MESSAGE, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const result = validateRegistration(body);
  if (!result.ok || !result.normalized) {
    return errorResponse("Validation failed.", 422, result.errors);
  }
  const payload = result.normalized;

  const screenshot = readScreenshot(body.payment);
  if (!screenshot.ok) {
    return errorResponse("Validation failed.", 422, [screenshot.error]);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const screenshotPath = await storeScreenshot(supabase, screenshot);
  if (!screenshotPath) {
    return errorResponse("Could not store payment screenshot.", 500);
  }

  // Prefer the Team ID reserved before submission (claim token from
  // generate-team-id). Only a token that still points at an unused, unexpired
  // reservation is forwarded to the RPC. A stale/used/unknown token (e.g. left
  // in the browser after a previous submission or after the reservation
  // expired) is ignored so the RPC allocates a fresh collision-safe Team ID
  // instead of failing the whole registration.
  let claimToken: string | null = payload.team.claimToken ?? null;
  if (claimToken) {
    const { data: reservation } = await supabase
      .from("team_id_reservations")
      .select("team_id")
      .eq("claim_token", claimToken)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (!reservation) {
      claimToken = null;
    }
  }

  const registerArgs = (token: string | null) => ({
    p_team_name: payload.team.teamName,
    p_team_size: payload.team.teamSize,
    p_first_year_team: payload.team.firstYearTeam,
    p_domain_id: payload.team.domainId,
    p_problem_statement_id: payload.team.problemStatementId,
    p_members: payload.members,
    p_transaction_id: payload.payment.transactionId,
    p_screenshot_path: screenshotPath,
    p_amount: payload.payment.amount,
    p_claim_token: token,
  });

  let { data: rpcData, error: rpcError } = await supabase.rpc(
    "register_team",
    registerArgs(claimToken),
  );

  // Race: the reservation was consumed/expired between the check above and the
  // RPC. Retry once without the claim so a fresh Team ID is generated instead
  // of failing the registration.
  if (
    rpcError &&
    claimToken &&
    (rpcError.message ?? "").includes("TEAM_ID_RESERVATION_INVALID")
  ) {
    ({ data: rpcData, error: rpcError } = await supabase.rpc(
      "register_team",
      registerArgs(null),
    ));
  }

  if (rpcError || !rpcData || rpcData.length === 0) {
    // Roll back the orphaned screenshot.
    await removeScreenshot(supabase, screenshotPath);
    console.error("register_team rpc failed", rpcError);
    const msg = rpcError?.message ?? "";
    if (msg.includes("duplicate key") && msg.includes("transaction_id")) {
      return errorResponse(
        "This payment transaction ID has already been used.",
        409,
      );
    }
    if (msg.includes("TEAM_MEMBER_COUNT_MISMATCH")) {
      return errorResponse("Team member count does not match team size.", 422);
    }
    if (msg.includes("FIRST_YEAR_TEAM_INVALID")) {
      return errorResponse(
        "1st Year teams require every member to be in 1st Year.",
        422,
      );
    }
    if (msg.includes("MEMBER_YEAR_INVALID")) {
      return errorResponse(
        "Team members must be in 2nd, 3rd or 4th Year.",
        422,
      );
    }
    return errorResponse("Could not save registration.", 500);
  }

  const row = rpcData[0] as { team_row_id: string; team_code: string };
  const leader = payload.members.find((m) => m.memberNumber === 1)!;

  await triggerN8nEvent(supabase, row.team_row_id, "registration_submitted", {
    teamId: row.team_code,
    teamName: payload.team.teamName,
    domainId: payload.team.domainId,
    problemStatementId: payload.team.problemStatementId,
    paymentStatus: "under_review",
    leader: {
      fullName: leader.fullName,
      email: leader.email,
      whatsappMobileNumber: leader.whatsappMobileNumber ?? null,
    },
  });

  // Registration confirmation email — sent only AFTER the DB insert succeeded.
  // Email problems never fail the registration: failures are logged to
  // email_logs (status "failed") and can be retried from the Admin Panel.
  try {
    const payment = await supabase
      .from("payments")
      .select("id, amount, transaction_id")
      .eq("team_id", row.team_row_id)
      .eq("round", 1)
      .maybeSingle();
    const template = registrationConfirmationEmail({
      leaderName: leader.fullName,
      teamName: payload.team.teamName,
      teamCode: row.team_code,
      teamSize: payload.team.teamSize,
      domainId: payload.team.domainId,
      problemStatementId: payload.team.problemStatementId,
      amount: payment.data?.amount != null ? Number(payment.data.amount) : null,
      transactionId:
        payment.data?.transaction_id ?? payload.payment.transactionId,
    });
    await sendNotification({
      admin: supabase,
      emailType: "registration_confirmation",
      teamRowId: row.team_row_id,
      teamCode: row.team_code,
      paymentId: payment.data?.id ?? null,
      recipientEmail: leader.email,
      recipientName: leader.fullName,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });
  } catch (err) {
    // Never block or roll back a successful registration because of email.
    console.error("registration confirmation email error", err);
  }

  return jsonResponse({
    ok: true,
    teamId: row.team_code,
    paymentStatus: "under_review",
    registrationStatus: "pending_payment",
  });
});
