// UDBHAV 2K27 — one team with its history, for admins and for the leads of the
// team's domain. Leads never receive contact details or payment data.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, jsonResponse } from "./cors.ts";
import { SUBMISSION_COLUMNS } from "./evaluation.ts";
import { registrationStage } from "./metrics.ts";

const LEAD_ENTITIES = ["teams", "ppt_submissions", "team_tasks"];

export async function teamDetails(
  admin: SupabaseClient,
  teamId: string,
  domains: string[] | null,
): Promise<Response> {
  const { data: team, error } = await admin
    .from("teams")
    .select(
      "id, team_id, team_name, team_size, first_year_team, domain_id, problem_statement_id, registration_status, shortlisted_at, created_at",
    )
    .eq("id", teamId)
    .maybeSingle();
  if (error || !team || (domains && !domains.includes(team.domain_id)))
    return errorResponse("Team not found.", 404);

  const memberColumns = domains
    ? "member_number, full_name, year_of_study, branch, college_type, college_name"
    : "member_number, full_name, year_of_study, branch, registration_number, email, college_type, college_name, tshirt_size, whatsapp_mobile_number, alternate_mobile_number";
  let history = admin
    .from("audit_log")
    .select(
      "id, actor_email, actor_role, action, entity, previous_value, new_value, details, created_at",
    )
    .eq("team_ref", team.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (domains) history = history.in("entity", LEAD_ENTITIES);

  const [members, payments, submission, timeline] = await Promise.all([
    admin
      .from("team_members")
      .select(memberColumns)
      .eq("team_id", team.id)
      .order("member_number"),
    admin
      .from("payments")
      .select(
        "id, round, transaction_id, amount, payment_status, rejection_reason, submitted_at, verification_started_at, reviewed_at, created_at",
      )
      .eq("team_id", team.id)
      .order("round"),
    admin
      .from("ppt_submissions")
      .select(SUBMISSION_COLUMNS)
      .eq("team_id", team.id)
      .maybeSingle(),
    history,
  ]);
  if (members.error || payments.error || submission.error || timeline.error)
    return errorResponse("Could not load the team.", 500);

  const complete = members.data.length === team.team_size;
  return jsonResponse({
    ok: true,
    team: {
      ...team,
      complete,
      stage: registrationStage(
        team,
        complete,
        payments.data.find((p) => p.round === 1),
      ),
    },
    members: members.data,
    payments: domains ? [] : payments.data,
    submission: submission.data,
    timeline: timeline.data,
  });
}
