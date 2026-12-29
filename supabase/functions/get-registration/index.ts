// UDBHAV 2K27 — get-registration Edge Function
// Public status lookup by Team ID + leader email. Returns only the team's own
// registration and payment status: no member details, phone numbers or emails.
// Used by the registration success screen and the Round 2 payment page.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import { findTeamByLeader } from "../_shared/db.ts";
import { monitored } from "../_shared/events.ts";

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  let body: Record<string, unknown> | null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if (!body?.teamId || !body?.email) {
    return errorResponse("teamId and email are required.", 400);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const team = await findTeamByLeader(supabase, body.teamId, body.email);
  if (!team) return errorResponse("Registration not found.", 404);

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

  return jsonResponse({
    ok: true,
    team: {
      teamId: team.team_id,
      teamName: team.team_name,
      teamSize: team.team_size,
      registrationStatus: team.registration_status,
      shortlisted: Boolean(team.shortlisted_at),
    },
    payment: forRound(1),
    round2Payment: forRound(2),
  });
}

Deno.serve(monitored("get-registration", handle));
