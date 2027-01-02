// UDBHAV 2K27 — submit-round2-payment Edge Function
// Public: a shortlisted team submits its Round 2 payment, ₹800 per member. The team
// is identified by Team ID + leader email, the same pair as get-registration.
// The amount always comes from the server; nothing the client sends changes it.
// A payment that was rejected or needs correction can be replaced, in Round 2
// and (with { round: 1 }) in Round 1. Any other state is final here.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import { findTeamByLeader, round2Open } from "../_shared/db.ts";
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

  const team = await findTeamByLeader(supabase, body.teamId, body.email);
  if (!team) {
    await overLimit(supabase, req, "failed_lookup");
    return errorResponse("Registration not found.", 404);
  }
  const round = body.round === 1 ? 1 : 2;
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
  const screenshot = readScreenshot(payment);
  if (!screenshot.ok) {
    return errorResponse("Validation failed.", 422, [screenshot.error]);
  }

  const { data: existing, error: existingError } = await supabase
    .from("payments")
    .select("id, payment_status")
    .eq("team_id", team.id)
    .eq("round", round)
    .maybeSingle();
  if (existingError) return errorResponse("Could not save the payment.", 500);
  const alreadySubmitted = `A Round ${round} payment was already submitted.`;
  if (
    existing
      ? !["rejected", "correction_requested"].includes(existing.payment_status)
      : round === 1
  ) {
    return errorResponse(alreadySubmitted, 409);
  }

  const screenshotPath = await storeScreenshot(supabase, screenshot);
  if (!screenshotPath) {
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
        p_screenshot_path: screenshotPath,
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
    await removeScreenshot(supabase, screenshotPath);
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

  return jsonResponse({
    ok: true,
    teamId: team.team_id,
    round,
    amount,
    paymentStatus: "under_review",
  });
}

Deno.serve(monitored("submit-round2-payment", handle));
