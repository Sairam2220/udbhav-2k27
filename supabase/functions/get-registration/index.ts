// UDBHAV 2K27 — get-registration Edge Function
// Public status lookup by Team ID + leader email, or by transaction ID (UTR) +
// leader email for a team that lost its Team ID. Returns only the team's own
// registration and payment status: no member details, phone numbers or emails.
// Used by the registration success screen and the Round 2 payment page.
//
// { action: "payment_status", teamId } is "Know Your Status" on the home page.
// Anyone may ask with only a Team ID, so it answers the team name and the
// Round 1 status and nothing else, and every request counts to a limit. It is
// always available: no admin setting is read here.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import {
  findTeamByLeader,
  round2Open,
  teamCodeByTransaction,
} from "../_shared/db.ts";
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
  if (!statusOnly && (!(body?.teamId || body?.transactionId) || !body?.email)) {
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
    });
  }

  const limited = await overLimit(supabase, req, "failed_lookup", {
    count: false,
  });
  if (limited) return limited;

  const teamId =
    body!.teamId ||
    (await teamCodeByTransaction(supabase, body!.transactionId));
  const team = await findTeamByLeader(supabase, teamId, body!.email);
  if (!team) {
    await overLimit(supabase, req, "failed_lookup");
    return errorResponse("Registration not found.", 404);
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
    payment: forRound(1),
    round2Payment: settings?.open ? forRound(2) : null,
    round2Payee:
      open && settings.upiId && settings.upiName
        ? { id: settings.upiId, name: settings.upiName }
        : null,
  });
}

Deno.serve(monitored("get-registration", handle));
