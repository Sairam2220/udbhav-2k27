// UDBHAV 2K27 — get-registration Edge Function
// Public lookup of a single registration by Team ID + leader email. Returns
// only the minimal status fields (never other teams' data). Used by the final
// review screen to confirm current payment/registration status.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const teamId = String(body.teamId ?? "")
    .trim()
    .toUpperCase();
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  if (!teamId || !email) {
    return errorResponse("teamId and email are required.", 400);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data: team } = await supabase
    .from("teams")
    .select(
      "id, team_id, team_name, team_size, first_year_team, domain_id, problem_statement_id, registration_status, created_at",
    )
    .eq("team_id", teamId)
    .maybeSingle();
  if (!team) return errorResponse("Registration not found.", 404);

  const { data: leader } = await supabase
    .from("team_members")
    .select("email")
    .eq("team_id", team.id)
    .eq("member_number", 1)
    .maybeSingle();
  if (!leader || leader.email.toLowerCase() !== email) {
    return errorResponse("Registration not found.", 404);
  }

  const { data: members } = await supabase
    .from("team_members")
    .select(
      "member_number, full_name, year_of_study, branch, registration_number, email, college_type, college_name, whatsapp_mobile_number, alternate_mobile_number",
    )
    .eq("team_id", team.id)
    .order("member_number", { ascending: true });

  const { data: payment } = await supabase
    .from("payments")
    .select(
      "transaction_id, amount, payment_status, rejection_reason, created_at",
    )
    .eq("team_id", team.id)
    .maybeSingle();

  return jsonResponse({
    ok: true,
    team: {
      teamId: team.team_id,
      teamName: team.team_name,
      teamSize: team.team_size,
      firstYearTeam: team.first_year_team,
      domainId: team.domain_id,
      problemStatementId: team.problem_statement_id,
      registrationStatus: team.registration_status,
      createdAt: team.created_at,
    },
    members: (members ?? []).map((m) => ({
      memberNumber: m.member_number,
      fullName: m.full_name,
      yearOfStudy: m.year_of_study,
      branch: m.branch,
      registrationNumber: m.registration_number,
      email: m.email,
      collegeType: m.college_type,
      collegeName: m.college_name ?? "",
      // Mobile numbers only ever returned for AVENGER-1.
      whatsappMobileNumber:
        m.member_number === 1 ? m.whatsapp_mobile_number : null,
      alternateMobileNumber:
        m.member_number === 1 ? m.alternate_mobile_number : null,
    })),
    payment: payment
      ? {
          transactionId: payment.transaction_id,
          amount: payment.amount,
          paymentStatus: payment.payment_status,
          rejectionReason: payment.rejection_reason,
        }
      : null,
  });
});
