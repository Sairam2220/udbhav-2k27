// UDBHAV 2K27 — submit-round2-payment Edge Function
// Public: a shortlisted team submits its fixed ₹800 Round 2 payment. The team
// is identified by Team ID + leader email, the same pair as get-registration.
// The amount always comes from the server; nothing the client sends changes it.
// A rejected Round 2 payment can be replaced; any other state is final here.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import { findTeamByLeader } from "../_shared/db.ts";
import {
  readScreenshot,
  removeScreenshot,
  storeScreenshot,
} from "../_shared/screenshot.ts";
import {
  ROUND_2_TEAM_FEE,
  isValidTransactionId,
} from "../_shared/validation.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  let body: Record<string, unknown> | null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object") {
    return errorResponse("Invalid JSON body.", 400);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const team = await findTeamByLeader(supabase, body.teamId, body.email);
  if (!team) return errorResponse("Registration not found.", 404);
  if (!team.shortlisted_at) {
    return errorResponse(
      "This team has not been shortlisted for Round 2.",
      403,
    );
  }

  const payment = (body.payment ?? {}) as Record<string, unknown>;
  const transactionId =
    typeof payment.transactionId === "string"
      ? payment.transactionId.trim()
      : "";
  if (!isValidTransactionId(transactionId)) {
    return errorResponse("Validation failed.", 422, [
      "transactionId: enter a valid payment transaction ID.",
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
    .eq("round", 2)
    .maybeSingle();
  if (existingError) return errorResponse("Could not save the payment.", 500);
  if (existing && existing.payment_status !== "rejected") {
    return errorResponse("A Round 2 payment was already submitted.", 409);
  }

  const screenshotPath = await storeScreenshot(supabase, screenshot);
  if (!screenshotPath) {
    return errorResponse("Could not store payment screenshot.", 500);
  }

  const values = {
    transaction_id: transactionId,
    screenshot_path: screenshotPath,
    amount: ROUND_2_TEAM_FEE,
    payment_status: "under_review",
    rejection_reason: null,
    reviewed_by: null,
    reviewed_at: null,
  };
  // UNIQUE (team_id, round) and the status filter keep double clicks harmless.
  const { data: saved, error } = existing
    ? await supabase
        .from("payments")
        .update(values)
        .eq("id", existing.id)
        .eq("payment_status", "rejected")
        .select("id")
    : await supabase
        .from("payments")
        .insert({ ...values, team_id: team.id, round: 2 })
        .select("id");
  if (error || !saved || saved.length === 0) {
    await removeScreenshot(supabase, screenshotPath);
    const message = error?.message ?? "";
    if (message.includes("transaction_id")) {
      return errorResponse(
        "This payment transaction ID has already been used.",
        409,
      );
    }
    if (!error || message.includes("payments_team_round_key")) {
      return errorResponse("A Round 2 payment was already submitted.", 409);
    }
    console.error("round 2 payment failed", error);
    return errorResponse("Could not save the payment.", 500);
  }

  return jsonResponse({
    ok: true,
    teamId: team.team_id,
    amount: ROUND_2_TEAM_FEE,
    paymentStatus: "under_review",
  });
});
