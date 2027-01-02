// UDBHAV 2K27 — generate-team-id Edge Function
// Public registration helper that reserves a unique, collision-safe Team ID the
// moment the team enters its Team Details (before final submission).
//
// - reserve_team_id() in the database chooses the lowest free UDB27-T-#### from
//   1000 and stores it in team_id_reservations in one locked step, so two teams
//   can never get the same ID.
// - The ID is stored with a random claim token. The token is required later when
//   the registration is created, so nobody can take an ID they did not reserve.
// - The response exposes ONLY the human-readable Team ID + claim token. Internal
//   row ids (uuid) and raw sequences are never returned.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse, handleOptions, jsonResponse } from "../_shared/cors.ts";
import {
  REGISTRATION_CLOSED_MESSAGE,
  registrationClosed,
} from "../_shared/validation.ts";
import { monitored } from "../_shared/events.ts";
import { failedCaptcha } from "../_shared/captcha.ts";
import { overTotalLimit, overVisitorLimit } from "../_shared/rateLimit.ts";

const MAX_TEAM_NAME = 60;
/** A form that is not submitted within this time gives its ID back. */
const RESERVATION_HOURS = 24 * 7;

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);
  if (registrationClosed()) {
    return errorResponse(REGISTRATION_CLOSED_MESSAGE, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const teamName = String(body.teamName ?? "").trim();
  const teamSize = Number(body.teamSize);
  if (teamName.length < 2 || teamName.length > MAX_TEAM_NAME) {
    return errorResponse(
      "teamName: enter a team name between 2 and 60 characters.",
      422,
    );
  }
  if (![4, 5, 6].includes(teamSize)) {
    return errorResponse("teamSize: must be 4, 5 or 6.", 422);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  // The shared total is used up last, so refused requests cannot exhaust it.
  const refused =
    (await overVisitorLimit(supabase, req, "team_id")) ??
    (await failedCaptcha(req, body.captchaToken)) ??
    (await overTotalLimit(supabase, "team_id"));
  if (refused) return refused;

  const claimToken = randomToken();
  const { data: teamCode, error } = await supabase.rpc("reserve_team_id", {
    p_claim_token: claimToken,
    p_team_name: teamName,
    p_team_size: teamSize,
    p_hours: RESERVATION_HOURS,
  });

  if (!teamCode) {
    console.error("team id allocation failed", error);
    return errorResponse(
      "Could not generate a Team ID right now. Please try again.",
      500,
    );
  }

  // A form that was never submitted leaves nothing behind once its reserved ID
  // has expired. A failure here must not cost this visitor the new ID.
  const { error: cleanupError } = await supabase
    .from("team_id_reservations")
    .delete()
    .is("used_at", null)
    .lt("expires_at", new Date().toISOString());
  if (cleanupError) console.error("expired team ids", cleanupError.message);

  return jsonResponse({ ok: true, teamId: teamCode, claimToken });
}

Deno.serve(monitored("generate-team-id", handle));
