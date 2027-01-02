// UDBHAV 2K27 — get-registration Edge Function
// Public status lookup by Team ID + leader email, or by transaction ID (UTR) +
// leader email for a team that lost its Team ID. Returns only the team's own
// registration and payment status: no member details, phone numbers or emails.
// Used by the registration success screen and the Round 2 payment page.
//
// { action: "payment_status", teamId } is "Know Your Status" on the home page.
// Anyone may ask with only a Team ID, so it answers the team name and the
// Round 1 status and nothing else, and every request counts to a limit. Only
// when a correction is required it adds the reason and the organisers' phones.
// It is always available: no admin setting can close it.
//
// { correctionToken } is the private link of a "Correction required" email. It
// stands for the Team ID and email of that one team.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import {
  findTeamByLeader,
  round2Open,
  teamCodeByTransaction,
} from "../_shared/db.ts";
import {
  correctionPhones,
  LINK_NOT_VALID,
  teamByCorrectionToken,
} from "../_shared/corrections.ts";
import { round2Settings } from "../_shared/round2Settings.ts";
import { monitored } from "../_shared/events.ts";
import {
  publicTeam,
  readTeamId,
  STATUS_TEXT,
  TEAM_NOT_FOUND,
} from "../_shared/pptSubmission.ts";
import { overLimit } from "../_shared/rateLimit.ts";

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  let body: Record<string, unknown> | null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const statusOnly = body?.action === "payment_status";
  const token = body?.correctionToken;
  if (
    !statusOnly &&
    !token &&
    (!(body?.teamId || body?.transactionId) || !body?.email)
  ) {
    return errorResponse(
      "teamId (or transactionId) and email are required.",
      400,
    );
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  if (statusOnly) {
    const refused = await overLimit(supabase, req, "team_status", {
      required: true,
    });
    if (refused) return refused;
    const code = readTeamId(body!.teamId);
    const found = code && (await publicTeam(supabase, code));
    if (!found) return errorResponse(TEAM_NOT_FOUND, 404);
    return jsonResponse({
      ok: true,
      teamName: found.team_name,
      paymentStatus: found.payment,
      message: STATUS_TEXT[found.payment],
      ...(found.payment === "correction_required"
        ? {
            correction: {
              reason: found.correctionReason,
              phones: await correctionPhones(supabase),
            },
          }
        : {}),
    });
  }

  const limited = await overLimit(supabase, req, "failed_lookup", {
    count: false,
  });
  if (limited) return limited;

  const team = token
    ? (await teamByCorrectionToken(supabase, token))?.team
    : await findTeamByLeader(
        supabase,
        body!.teamId ||
          (await teamCodeByTransaction(supabase, body!.transactionId)),
        body!.email,
      );
  if (!team) {
    await overLimit(supabase, req, "failed_lookup");
    return token
      ? errorResponse(LINK_NOT_VALID, 410)
      : errorResponse("Registration not found.", 404);
  }

  const { data: payments, error } = await supabase
    .from("payments")
    .select("round, transaction_id, amount, payment_status, rejection_reason")
    .eq("team_id", team.id);
  if (error) return errorResponse("Could not load the payment status.", 500);

  const forRound = (round: number) => {
    const p = payments.find((row) => row.round === round);
    return p
      ? {
          transactionId: p.transaction_id,
          amount: p.amount,
          paymentStatus: p.payment_status,
          rejectionReason: p.rejection_reason,
        }
      : null;
  };

  // Until an admin opens Round 2 payments, a team learns nothing about them.
  const settings = await round2Settings(supabase);
  const open = settings?.open === true && (await round2Open(supabase, team));

  const shown = [forRound(1), settings?.open ? forRound(2) : null];

  return jsonResponse({
    ok: true,
    team: {
      teamId: team.team_id,
      teamName: team.team_name,
      teamSize: team.team_size,
      registrationStatus: team.registration_status,
      shortlisted: Boolean(team.shortlisted_at),
      round2Open: open,
    },
    payment: shown[0],
    round2Payment: shown[1],
    /** Only while a payment needs a correction. */
    correctionPhones: shown.some(
      (p) => p?.paymentStatus === "correction_requested",
    )
      ? await correctionPhones(supabase)
      : [],
    round2Payee:
      open && settings.upiId && settings.upiName
        ? { id: settings.upiId, name: settings.upiName }
        : null,
  });
}

Deno.serve(monitored("get-registration", handle));
