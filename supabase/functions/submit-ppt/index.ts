// UDBHAV 2K27 — submit-ppt Edge Function (public)
//   JSON { action: "window" }        — is submission open, and until when
//   JSON { action: "check", teamId, email } — may this team submit
//   multipart form: teamId, email, file     — submit the PPT
//
// The email must be the team leader's: Team IDs are easy to guess, so an ID
// alone must not let anyone submit for another team. A wrong ID and a wrong
// email get the same answer, and wrong attempts are limited.
//
// Closed completely while an admin hides PPT Submission. Only a team whose
// Round 1 payment is approved can submit: that is checked before the upload
// and again by submit_team_ppt() in the same transaction that saves it.
// A success is answered only after Google Drive confirmed the whole file.

import {
  errorResponse,
  handleOptions,
  jsonResponse,
  serviceClient,
} from "../_shared/auth.ts";
import { findTeamByLeader } from "../_shared/db.ts";
import {
  deleteFromDrive,
  DriveError,
  uploadToDrive,
} from "../_shared/drive.ts";
import { monitored } from "../_shared/events.ts";
import {
  isPowerPoint,
  PPT_TYPES,
  type PptExtension,
} from "../_shared/pptFile.ts";
import {
  closedReason,
  ELIGIBILITY_TEXT,
  MAX_PPT_BYTES,
  pptSettings,
  publicTeam,
  readTeamId,
  TEAM_NOT_FOUND,
} from "../_shared/pptSubmission.ts";
import { overLimit } from "../_shared/rateLimit.ts";

const HIDDEN = "PPT submission is not available right now.";
const NO_MATCH =
  "This Team ID and Team Captain email do not match. Please check both and try again.";
const ALREADY = "Your team has already submitted its PPT.";
const IN_EVALUATION =
  "Your PPT is already being evaluated, so it can no longer be replaced.";
const TOO_LARGE = "The file must be 25 MB or smaller.";
const NOT_PPT =
  "This is not a genuine PowerPoint file. Upload a .ppt or .pptx without a password or macros.";
/** Refusals of submit_team_ppt(). */
const REFUSED: Record<string, [string, number]> = {
  PPT_HIDDEN: [HIDDEN, 404],
  PPT_CLOSED: ["PPT submission is closed right now.", 403],
  TEAM_NOT_FOUND: [TEAM_NOT_FOUND, 404],
  PAYMENT_NOT_APPROVED: [
    "Your Round 1 payment is not approved. You cannot submit your PPT.",
    403,
  ],
  PPT_ALREADY_SUBMITTED: [ALREADY, 409],
  PPT_IN_EVALUATION: [IN_EVALUATION, 409],
};

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);
  const admin = serviceClient();
  const settings = await pptSettings(admin);
  if (!settings.visible) return errorResponse(HIDDEN, 404);
  const closed = closedReason(settings);

  const lookup = async (id: string) => {
    const { data, error } = await admin
      .from("ppt_submissions")
      .select("submitted_at, evaluation_status")
      .eq("team_id", id)
      .maybeSingle();
    if (error) throw new Error(`ppt_submissions: ${error.message}`);
    return data;
  };

  /** The team, only for its leader's email. Otherwise the answer to give. */
  const identify = async (teamId: unknown, email: unknown) => {
    const refused = await overLimit(admin, req, "failed_lookup", {
      count: false,
      required: true,
    });
    if (refused) return refused;
    const code = readTeamId(teamId);
    const team =
      code && (await findTeamByLeader(admin, code, email))
        ? await publicTeam(admin, code)
        : null;
    if (team) return team;
    return (
      (await overLimit(admin, req, "failed_lookup", { required: true })) ??
      errorResponse(NO_MATCH, 404)
    );
  };

  const type = req.headers.get("content-type") ?? "";
  if (!type.startsWith("multipart/form-data")) {
    const body = await req.json().catch(() => null);
    const window = {
      open: !closed,
      closedReason: closed,
      deadline: settings.deadline,
      maxBytes: MAX_PPT_BYTES,
    };
    if (body?.action === "window") return jsonResponse({ ok: true, ...window });
    if (body?.action !== "check") return errorResponse("Unknown action.", 400);
    const team = await identify(body.teamId, body.email);
    if (team instanceof Response) return team;
    const sent = await lookup(team.id);
    const locked =
      sent &&
      (sent.evaluation_status !== "not_started" ||
        team.shortlisted_at !== null);
    const eligible = team.payment === "approved";
    return jsonResponse({
      ok: true,
      ...window,
      teamId: team.team_id,
      teamName: team.team_name,
      domainId: team.domain_id,
      paymentStatus: team.payment,
      message: ELIGIBILITY_TEXT[team.payment],
      eligible,
      submittedAt: sent?.submitted_at ?? null,
      canSubmit:
        eligible && !closed && (!sent || (settings.resubmission && !locked)),
    });
  }

  if (closed) return errorResponse(closed, 403);
  const limited = await overLimit(admin, req, "ppt_upload", { required: true });
  if (limited) return limited;
  // A little more than the file itself, for the form around it.
  if (Number(req.headers.get("content-length") ?? 0) > MAX_PPT_BYTES + 100_000)
    return errorResponse(TOO_LARGE, 413);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File) || file.size === 0)
    return errorResponse("Choose your PPT file.", 422);
  if (file.size > MAX_PPT_BYTES) return errorResponse(TOO_LARGE, 413);

  const team = await identify(form.get("teamId"), form.get("email"));
  if (team instanceof Response) return team;
  if (team.payment !== "approved")
    return errorResponse(ELIGIBILITY_TEXT[team.payment], 403);
  const sent = await lookup(team.id);
  if (sent && !settings.resubmission) return errorResponse(ALREADY, 409);
  if (sent && (sent.evaluation_status !== "not_started" || team.shortlisted_at))
    return errorResponse(IN_EVALUATION, 409);

  const name =
    file.name
      .replace(/^.*[\\/]/, "")
      // deno-lint-ignore no-control-regex
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
      .trim()
      .slice(-180) || "presentation";
  const extension = /\.(pptx?)$/i.exec(name)?.[1]?.toLowerCase() as
    PptExtension | undefined;
  if (!extension) return errorResponse("Upload a .ppt or .pptx file.", 422);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!(await isPowerPoint(bytes, extension)))
    return errorResponse(NOT_PPT, 422);

  let driveId: string;
  try {
    driveId = await uploadToDrive(
      settings.folderId!,
      `${team.team_id} - ${name}`,
      PPT_TYPES[extension],
      bytes,
    );
  } catch (err) {
    console.error("drive upload failed", err);
    // The reason is recorded for the admins; the visitor gets a plain answer.
    await admin.from("system_events").insert({
      source: "submit-ppt",
      level: "error",
      message: `Google Drive: ${err instanceof DriveError ? err.message : "no answer"}`,
      status_code: 502,
    });
    return errorResponse(
      "Your PPT could not be stored, so it was not submitted. Please try again in a few minutes.",
      502,
    );
  }

  const { error } = await admin.rpc("submit_team_ppt", {
    p_team_code: team.team_id,
    p_drive_file_id: driveId,
    p_file_name: name,
    p_file_size: bytes.byteLength,
  });
  if (error) {
    const refusal = Object.entries(REFUSED).find(([key]) =>
      error.message.includes(key),
    )?.[1];
    if (!refusal) {
      // The answer may have been lost after saving, so look before deleting.
      const { data, error: unknown } = await admin
        .from("ppt_submission_versions")
        .select("id")
        .eq("drive_file_id", driveId)
        .maybeSingle();
      if (!data) {
        if (!unknown) await deleteFromDrive(driveId);
        else console.error("unclear submission, file kept", driveId);
        return errorResponse(
          "Your PPT could not be saved. Check your status before you try again.",
          500,
        );
      }
    } else {
      await deleteFromDrive(driveId);
      return errorResponse(...refusal);
    }
  }
  return jsonResponse({
    ok: true,
    teamId: team.team_id,
    submittedAt: (await lookup(team.id))?.submitted_at ?? null,
  });
}

Deno.serve(monitored("submit-ppt", handle));
