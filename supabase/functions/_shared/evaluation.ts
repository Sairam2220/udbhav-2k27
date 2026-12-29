// UDBHAV 2K27 — Round 1 PPT submissions and their evaluation, shared by
// admin-api (every domain) and coordinator-api (the lead's assigned domains).

import { errorResponse, fileResponse, jsonResponse } from "./cors.ts";
import { openPpt } from "./pptAdmin.ts";
import { writeAudit, type Actor } from "./audit.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";

const BUCKET = "ppt-submissions";
const MAX_BYTES = 25 * 1024 * 1024;
const TYPES: Record<string, string> = {
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  pdf: "application/pdf",
};
export const SUBMISSION_COLUMNS =
  "team_id, file_name, file_size, external_url, submitted_at, recorded_by_email, evaluation_status, score, recommended, evaluation_notes, evaluated_by_email, evaluated_at";

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The real file type, from its first bytes. */
function hasSignature(bytes: Uint8Array, ext: string): boolean {
  const signatures: Record<string, number[]> = {
    pptx: [0x50, 0x4b, 0x03, 0x04],
    ppt: [0xd0, 0xcf, 0x11, 0xe0],
    pdf: [0x25, 0x50, 0x44, 0x46],
  };
  return signatures[ext]?.every((b, i) => bytes[i] === b) ?? false;
}

/**
 * Handle submission_save, submission_url, submission_file and evaluation_save.
 * `domains` limits
 * which teams the caller may touch; null means all of them.
 */
export async function handleEvaluationAction(
  admin: SupabaseClient,
  actor: Actor,
  domains: string[] | null,
  body: Record<string, unknown>,
): Promise<Response> {
  const { data: team, error: teamError } = await admin
    .from("teams")
    .select("id, team_id, domain_id, shortlisted_at")
    .eq("id", text(body.teamId))
    .maybeSingle();
  // The same answer for a team that does not exist and one in another domain.
  if (teamError || !team || (domains && !domains.includes(team.domain_id)))
    return errorResponse("Team not found.", 404);
  const { data: current, error: readError } = await admin
    .from("ppt_submissions")
    .select("*")
    .eq("team_id", team.id)
    .maybeSingle();
  if (readError) return errorResponse("Could not load the submission.", 500);

  if (body.action === "submission_url") {
    if (!current) return errorResponse("No PPT on file.", 404);
    // A PPT in Google Drive has no link to hand out: submission_file sends it.
    if (current.drive_file_id) return jsonResponse({ ok: true, url: null });
    if (!current.file_path)
      return jsonResponse({ ok: true, url: current.external_url });
    const { data: signed, error } = await admin.storage
      .from(BUCKET)
      .createSignedUrl(current.file_path, 600);
    if (error || !signed) return errorResponse("Could not open the PPT.", 500);
    return jsonResponse({ ok: true, url: signed.signedUrl });
  }

  if (body.action === "submission_file") {
    if (!current || !(current.drive_file_id || current.file_path))
      return errorResponse("No PPT file on record.", 404);
    const file = await openPpt(admin, current);
    if (file instanceof Response) return file;
    await writeAudit(
      admin,
      actor,
      "ppt_downloaded",
      "ppt_submissions",
      team.id,
      { teamRef: team.id, details: { team_id: team.team_id } },
    );
    return fileResponse(file);
  }

  if (body.action === "submission_save") {
    if (current?.evaluation_status === "completed")
      return errorResponse(
        "This PPT is already evaluated. Reopen the evaluation to replace it.",
        409,
      );
    const url = text(body.externalUrl);
    const base64 = text(body.fileBase64);
    const values: Record<string, unknown> = {
      team_id: team.id,
      recorded_by: actor.id,
      recorded_by_email: actor.email,
      submitted_at: new Date().toISOString(),
      file_path: null,
      file_name: null,
      file_size: null,
      external_url: null,
      // The team's own file stays in Drive and in ppt_submission_versions.
      ...(current?.drive_file_id ? { drive_file_id: null } : {}),
    };
    if (base64) {
      const name = text(body.fileName).slice(0, 200);
      const ext = /\.(pptx?|pdf)$/i.exec(name)?.[1]?.toLowerCase();
      if (!ext) return errorResponse("Upload a PPT, PPTX or PDF file.", 422);
      let bytes: Uint8Array;
      try {
        bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      } catch {
        return errorResponse("Invalid file data.", 422);
      }
      if (bytes.byteLength > MAX_BYTES)
        return errorResponse("The file must be 25 MB or smaller.", 422);
      if (!hasSignature(bytes, ext))
        return errorResponse("This is not a valid PPT, PPTX or PDF file.", 422);
      const path = `${team.team_id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await admin.storage
        .from(BUCKET)
        .upload(path, bytes, { contentType: TYPES[ext], upsert: false });
      if (error) return errorResponse("Could not store the PPT.", 500);
      Object.assign(values, {
        file_path: path,
        file_name: name,
        file_size: bytes.byteLength,
      });
    } else if (/^https:\/\/[^\s]+$/.test(url) && url.length <= 1000) {
      values.external_url = url;
    } else {
      return errorResponse("Upload a file or enter an https:// link.", 422);
    }
    const { data: saved, error } = await admin
      .from("ppt_submissions")
      .upsert(values, { onConflict: "team_id" })
      .select(SUBMISSION_COLUMNS)
      .single();
    if (error) {
      if (values.file_path)
        await admin.storage.from(BUCKET).remove([values.file_path as string]);
      return errorResponse("Could not save the submission.", 500);
    }
    if (current?.file_path)
      await admin.storage.from(BUCKET).remove([current.file_path]);
    await writeAudit(
      admin,
      actor,
      current ? "ppt_replaced" : "ppt_recorded",
      "ppt_submissions",
      team.id,
      {
        teamRef: team.id,
        details: { team_id: team.team_id },
        previous: current && {
          source: current.file_name ?? current.external_url,
        },
        next: { source: saved.file_name ?? saved.external_url },
      },
    );
    return jsonResponse({ ok: true, submission: saved });
  }

  if (body.action !== "evaluation_save")
    return errorResponse("Unknown action.", 400);
  if (!current)
    return errorResponse("Record the team's PPT before evaluating it.", 409);
  // The shortlist is an admin decision made on the lead's evaluation.
  if (actor.role !== "admin" && team.shortlisted_at)
    return errorResponse(
      "This team is already shortlisted, so its evaluation is locked.",
      409,
    );
  const status = text(body.status);
  const score = body.score == null || body.score === "" ? null : body.score;
  const recommended =
    typeof body.recommended === "boolean" ? body.recommended : null;
  if (!["not_started", "in_review", "completed"].includes(status))
    return errorResponse("Unknown evaluation status.", 422);
  if (
    score !== null &&
    (!Number.isInteger(score) || Number(score) < 0 || Number(score) > 100)
  )
    return errorResponse("The score must be a whole number, 0 to 100.", 422);
  if (status === "completed" && (score === null || recommended === null))
    return errorResponse(
      "Enter a score and a recommendation to complete the evaluation.",
      422,
    );
  const notes = text(body.notes).slice(0, 4000) || null;
  const { data: saved, error } = await admin
    .from("ppt_submissions")
    .update({
      evaluation_status: status,
      score,
      recommended,
      evaluation_notes: notes,
      evaluated_by: actor.id,
      evaluated_by_email: actor.email,
      evaluated_at: new Date().toISOString(),
    })
    .eq("team_id", team.id)
    .select(SUBMISSION_COLUMNS)
    .single();
  if (error) return errorResponse("Could not save the evaluation.", 500);
  const summary = (row: typeof saved) => ({
    status: row.evaluation_status,
    score: row.score,
    recommended: row.recommended,
  });
  await writeAudit(
    admin,
    actor,
    "evaluation_updated",
    "ppt_submissions",
    team.id,
    {
      teamRef: team.id,
      // The notes are confidential, so only the fact that they changed is kept.
      details: {
        team_id: team.team_id,
        notes_changed: notes !== current.evaluation_notes,
      },
      previous: summary(current),
      next: summary(saved),
    },
  );
  return jsonResponse({ ok: true, submission: saved });
}
