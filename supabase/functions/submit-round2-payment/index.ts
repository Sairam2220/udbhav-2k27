// UDBHAV 2K27 — submit-round2-payment Edge Function
// Public: a shortlisted team submits its Round 2 payment, ₹800 per member. The team
// is identified by Team ID + leader email, the same pair as get-registration.
// The amount always comes from the server; nothing the client sends changes it.
// A payment that needs a correction can be replaced, in Round 2 and (with
// { round: 1 }) in Round 1: the same payment row goes back to the queue, and its
// reviewer gets an email. The private link of the "Correction required" email
// ({ correctionToken }) stands for the Team ID, the email and the round. Any other
// state is final here.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import { findTeamByLeader, round2Open } from "../_shared/db.ts";
import {
  LINK_NOT_VALID,
  teamByCorrectionToken,
} from "../_shared/corrections.ts";
import { notifyResubmission } from "../_shared/paymentEmails.ts";
import { expectedAmount } from "../_shared/payments.ts";
import { round2PaymentsOpen } from "../_shared/round2Settings.ts";
import {
  readScreenshot,
  removeScreenshot,
  storeScreenshot,
} from "../_shared/screenshot.ts";
import {
  isValidTransactionId,
  normalizeTransactionId,
} from "../_shared/validation.ts";
import { monitored } from "../_shared/events.ts";
import { overLimit } from "../_shared/rateLimit.ts";

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const limited =
    (await overLimit(supabase, req, "submit")) ??
    (await overLimit(supabase, req, "failed_lookup", { count: false }));
  if (limited) return limited;

  let body: Record<string, unknown> | null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object") {
    return errorResponse("Invalid JSON body.", 400);
  }

  const link = body.correctionToken
    ? await teamByCorrectionToken(supabase, body.correctionToken)
    : null;
  const team = body.correctionToken
    ? link?.team
    : await findTeamByLeader(supabase, body.teamId, body.email);
  if (!team) {
    await overLimit(supabase, req, "failed_lookup");
    return body.correctionToken
      ? errorResponse(LINK_NOT_VALID, 410)
      : errorResponse("Registration not found.", 404);
  }
  const round = link?.round ?? (body.round === 1 ? 1 : 2);
  if (round === 2 && !(await round2PaymentsOpen(supabase)))
    return errorResponse("Round 2 payments are not open.", 403);
  if (round === 2 && !team.shortlisted_at) {
    return errorResponse(
      "This team has not been shortlisted for Round 2.",
      403,
    );
  }
  if (round === 2 && !(await round2Open(supabase, team))) {
    return errorResponse(
      "Round 2 opens after the Round 1 payment is verified, the evaluation is complete and the team is selected.",
      403,
    );
  }

  const payment = (body.payment ?? {}) as Record<string, unknown>;
  const transactionId =
    typeof payment.transactionId === "string"
      ? normalizeTransactionId(payment.transactionId)
      : "";
  if (!isValidTransactionId(transactionId)) {
    return errorResponse("Validation failed.", 422, [
      "transactionId: enter the UTR of your payment (12 digits for UPI).",
    ]);
  }
  const { data: existing, error: existingError } = await supabase
    .from("payments")
    .select(
      "id, payment_status, transaction_id, screenshot_path, reviewed_by, reviewed_by_email",
    )
    .eq("team_id", team.id)
    .eq("round", round)
    .maybeSingle();
  if (existingError) return errorResponse("Could not save the payment.", 500);
  const alreadySubmitted = `A Round ${round} payment was already submitted.`;
  if (
    existing ? existing.payment_status !== "correction_requested" : round === 1
  ) {
    return errorResponse(alreadySubmitted, 409);
  }

  // A correction may keep the first screenshot when the transaction ID changed.
  const keepsScreenshot =
    !payment.screenshotBase64 && existing?.screenshot_path;
  if (
    keepsScreenshot &&
    normalizeTransactionId(existing.transaction_id) === transactionId
  )
    return errorResponse("Validation failed.", 422, [
      "screenshot: change the transaction ID or upload a new screenshot.",
    ]);
  let screenshotPath: string | null = null;
  if (!keepsScreenshot) {
    const screenshot = readScreenshot(payment);
    if (!screenshot.ok)
      return errorResponse("Validation failed.", 422, [screenshot.error]);
    screenshotPath = await storeScreenshot(supabase, screenshot);
    if (!screenshotPath)
      return errorResponse("Could not store payment screenshot.", 500);
  }

  const amount = expectedAmount(round, team.team_size);
  // UNIQUE (team_id, round) and the status filter inside resubmit_payment()
  // keep double clicks harmless.
  const { data: saved, error } = existing
    ? await supabase.rpc("resubmit_payment", {
        p_team: team.id,
        p_round: round,
        p_transaction_id: transactionId,
        p_screenshot_path: screenshotPath ?? existing.screenshot_path,
      })
    : await supabase
        .from("payments")
        .insert({
          team_id: team.id,
          round: 2,
          transaction_id: transactionId,
          screenshot_path: screenshotPath,
          amount,
          payment_status: "under_review",
        })
        .select("id")
        .single();
  if (error || !saved) {
    if (screenshotPath) await removeScreenshot(supabase, screenshotPath);
    const message = error?.message ?? "";
    // Taken back between the check above and saving: the database refuses.
    if (message.includes("TEAM_NOT_SHORTLISTED"))
      return errorResponse("Round 2 is not open for this team.", 403);
    if (message.includes("transaction_id")) {
      return errorResponse(
        "This payment transaction ID has already been used.",
        409,
      );
    }
    if (!error || message.includes("payments_team_round_key")) {
      return errorResponse(alreadySubmitted, 409);
    }
    console.error("payment submission failed", error);
    return errorResponse("Could not save the payment.", 500);
  }

  if (existing)
    await notifyResubmission(
      supabase,
      {
        id: existing.id,
        round,
        transactionId,
        reviewedBy: existing.reviewed_by,
        reviewedByEmail: existing.reviewed_by_email,
      },
      team,
    );

  return jsonResponse({
    ok: true,
    teamId: team.team_id,
    round,
    amount,
    paymentStatus: "under_review",
  });
}

Deno.serve(monitored("submit-round2-payment", handle));
