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
import { registrationConfirmationEmail, sendNotification } from "../_shared/email.ts";
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_SCREENSHOT_BYTES,
  validateRegistration,
} from "../_shared/validation.ts";

const BUCKET = "payment-screenshots";

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function safeExt(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

function randomId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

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

  // Screenshot: uploaded as base64 in `payment.screenshotBase64` with mime type.
  const rawPayment = (body.payment ?? {}) as Record<string, unknown>;
  const screenshotBase64 =
    typeof rawPayment.screenshotBase64 === "string"
      ? rawPayment.screenshotBase64
      : "";
  const screenshotMime =
    typeof rawPayment.screenshotMime === "string"
      ? rawPayment.screenshotMime
      : "";

  if (!screenshotBase64) {
    return errorResponse("Validation failed.", 422, [
      "screenshot: payment screenshot is required.",
    ]);
  }
  if (
    !ACCEPTED_IMAGE_TYPES.includes(
      screenshotMime as (typeof ACCEPTED_IMAGE_TYPES)[number],
    )
  ) {
    return errorResponse("Validation failed.", 422, [
      "screenshot: unsupported image type (PNG, JPEG or WebP only).",
    ]);
  }

  let fileBytes: Uint8Array;
  try {
    fileBytes = base64ToBytes(screenshotBase64);
  } catch {
    return errorResponse("Validation failed.", 422, [
      "screenshot: invalid image data.",
    ]);
  }
  if (fileBytes.byteLength > MAX_SCREENSHOT_BYTES) {
    return errorResponse("Validation failed.", 422, [
      "screenshot: image must be 5 MB or smaller.",
    ]);
  }
  if (fileBytes.byteLength === 0) {
    return errorResponse("Validation failed.", 422, [
      "screenshot: empty file.",
    ]);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  // Store screenshot at a safe, collision-proof path (never uses user input).
  const screenshotPath = `registrations/${new Date().toISOString().slice(0, 10)}/${randomId()}.${safeExt(screenshotMime)}`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(screenshotPath, fileBytes, {
      contentType: screenshotMime,
      upsert: false,
    });
  if (uploadError) {
    console.error("screenshot upload failed", uploadError);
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
    await supabase.storage.from(BUCKET).remove([screenshotPath]);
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
      .maybeSingle();
    const template = registrationConfirmationEmail({
      leaderName: leader.fullName,
      teamName: payload.team.teamName,
      teamCode: row.team_code,
      teamSize: payload.team.teamSize,
      domainId: payload.team.domainId,
      problemStatementId: payload.team.problemStatementId,
      amount:
        payment.data?.amount != null ? Number(payment.data.amount) : null,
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
