// UDBHAV 2K27 — submit-registration Edge Function
// Public registration entry point. Validates the full payload server-side
// (never trusting the client), uploads the payment screenshot to the private
// bucket and persists team + members + payment atomically via the
// register_team RPC.
//
// { action: "check", teamName, members } only answers whether the team name or
// a student is already registered, so a team finds out before it pays. The
// database enforces the same rules again when the team is saved (0015).
//
// It sends no email. Payment emails go out only when an admin or a Payment
// Verifier clicks Send in the Payment Verification page (admin-payment).
//
// Env (Supabase secrets):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto-provided)

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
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
import {
  checkConflicts,
  findSameRegistration,
  STUDENT_TAKEN,
  studentConflicts,
  TEAM_NAME_TAKEN,
} from "../_shared/db.ts";
import { monitored } from "../_shared/events.ts";
import { overLimit } from "../_shared/rateLimit.ts";

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);
  if (registrationClosed()) {
    return errorResponse(REGISTRATION_CLOSED_MESSAGE, 403);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  if (body?.action === "check") {
    // Only answers that reveal a registered student or name are counted.
    const refused = await overLimit(supabase, req, "failed_lookup", {
      count: false,
    });
    if (refused) return refused;
    const found = await checkConflicts(supabase, body.teamName, body.members);
    if (found.teamNameTaken || found.members.length)
      await overLimit(supabase, req, "failed_lookup");
    return jsonResponse({ ok: true, ...found });
  }

  const limited = await overLimit(supabase, req, "submit");
  if (limited) return limited;

  const result = validateRegistration(body);
  if (!result.ok || !result.normalized) {
    return errorResponse("Validation failed.", 422, result.errors);
  }
  const payload = result.normalized;

  const screenshot = readScreenshot(body.payment);
  if (!screenshot.ok) {
    return errorResponse("Validation failed.", 422, [screenshot.error]);
  }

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
    const nameTaken = msg.includes("TEAM_NAME_TAKEN");
    const studentTaken = msg.includes("STUDENT_ALREADY_REGISTERED");
    const paymentUsed =
      msg.includes("duplicate key") && msg.includes("transaction_id");
    if (nameTaken || studentTaken || paymentUsed) {
      // The first answer may have been lost on the way: the same team sending
      // the same registration again gets the Team ID it already has.
      const saved = await findSameRegistration(
        supabase,
        payload.payment.transactionId,
        payload.members,
      );
      if (saved) return jsonResponse({ ok: true, ...saved });
      if (nameTaken) return errorResponse(TEAM_NAME_TAKEN, 409);
      if (studentTaken)
        return errorResponse(
          "A student is already registered in another team.",
          409,
          studentConflicts(rpcError?.details).map(
            (c) => `AVENGER-${c.memberNumber}: ${STUDENT_TAKEN[c.field]}`,
          ),
        );
      return errorResponse(
        "This payment transaction ID has already been used.",
        409,
      );
    }
    if (msg.includes("TEAM_MEMBER_COUNT_MISMATCH")) {
      return errorResponse("Avenger count does not match team size.", 422);
    }
    if (msg.includes("FIRST_YEAR_TEAM_INVALID")) {
      return errorResponse(
        "1st Year teams require every Avenger to be in 1st Year.",
        422,
      );
    }
    if (msg.includes("MEMBER_YEAR_INVALID")) {
      return errorResponse("Avengers must be in 2nd, 3rd or 4th Year.", 422);
    }
    return errorResponse("Could not save registration.", 500);
  }

  const row = rpcData[0] as { team_row_id: string; team_code: string };

  return jsonResponse({
    ok: true,
    teamId: row.team_code,
    paymentStatus: "under_review",
    registrationStatus: "pending_payment",
  });
}

Deno.serve(monitored("submit-registration", handle));
