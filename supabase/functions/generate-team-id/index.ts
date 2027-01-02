// UDBHAV 2K27 — generate-team-id Edge Function
// Public registration helper that reserves a unique, collision-safe Team ID the
// moment the team enters its Team Details (before final submission).
//
// - The ID format is the existing UDB27-T-#### sequence (backed by the
//   team_id_seq sequence and the UNIQUE constraint on teams.team_id).
// - A reserved ID is stored in team_id_reservations with a random claim token.
//   The token is required later when the registration is created, so nobody can
//   hijack (or reuse) an ID they did not reserve. Same version of ID is never
//   handed to a second team: the sequence + unique key make collisions
//   impossible, and the INSERT + retry loop handles any race safely.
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
/** Reservation lifetime in hours. Unclaimed reservations cannot be reused. */
const RESERVATION_HOURS = 24 * 7;
/** Team ID format shared with the database CHECK constraint. */
const TEAM_ID_RE = /^UDB27-T-[0-9]{4,}$/;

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
  const expiresAt = new Date(
    Date.now() + RESERVATION_HOURS * 60 * 60 * 1000,
  ).toISOString();

  let teamCode: string | null = null;
  let lastError: unknown = null;

  // Collision-safe allocation: sequence + UNIQUE(team_id) + retry.
  for (let attempt = 0; attempt < 8; attempt++) {
    const { data: seqData, error: seqError } =
      await supabase.rpc("next_team_id");
    if (seqError || !seqData) {
      lastError = seqError;
      break;
    }
    const candidate = String(seqData).toUpperCase();
    if (!TEAM_ID_RE.test(candidate)) {
      lastError = new Error("Malformed sequence value");
      continue;
    }

    const { error: insertError } = await supabase
      .from("team_id_reservations")
      .insert({
        team_id: candidate,
        claim_token: claimToken,
        team_name: teamName,
        team_size: teamSize,
        expires_at: expiresAt,
      });

    if (!insertError) {
      teamCode = candidate;
      break;
    }
    // Unique violation on team_id (reservation exists) → try the next sequence
    // value. Any other error is unexpected; stop and report it.
    const message = insertError.message ?? "";
    if (!message.toLowerCase().includes("duplicate key")) {
      lastError = insertError;
      break;
    }
  }

  if (!teamCode) {
    console.error("team id allocation failed", lastError);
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
