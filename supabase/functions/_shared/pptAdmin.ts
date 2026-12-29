// UDBHAV 2K27 — PPT Submission Management, admin only (called by admin-api).
// Evaluation and scoring stay in evaluation.ts and read the same rows.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, fileResponse, jsonResponse } from "./cors.ts";
import { fetchAll } from "./db.ts";
import {
  driveConfigured,
  DriveError,
  ensureFolder,
  openDriveFile,
} from "./drive.ts";
import {
  closedReason,
  paymentState,
  pptSettings,
  type PptSettings,
} from "./pptSubmission.ts";

interface TeamRow {
  id: string;
  team_id: string;
  team_name: string;
  domain_id: string;
}
interface SubmissionRow {
  team_id: string;
  drive_file_id: string | null;
  file_name: string | null;
  external_url: string | null;
  file_size: number | null;
  submitted_at: string;
  evaluation_status: string;
}

const publicSettings = (s: PptSettings) => ({
  visible: s.visible,
  open: s.open,
  deadline: s.deadline,
  resubmission: s.resubmission,
  /** What a team experiences right now, deadline included. */
  accepting: s.visible && !closedReason(s),
  closedReason: closedReason(s),
  drive: {
    configured: driveConfigured(),
    connected: driveConfigured() && Boolean(s.folderId),
    folderUrl: s.folderId
      ? `https://drive.google.com/drive/folders/${encodeURIComponent(s.folderId)}`
      : null,
  },
});

/** Every team with its PPT, and the totals, from the rows as they are now. */
async function list(admin: SupabaseClient): Promise<Response> {
  const [settings, teams, payments, submissions, versions] = await Promise.all([
    pptSettings(admin),
    fetchAll<TeamRow>((a, b) =>
      admin
        .from("teams")
        .select("id, team_id, team_name, domain_id")
        .order("team_id")
        .range(a, b),
    ),
    fetchAll<{ team_id: string; payment_status: string }>((a, b) =>
      admin
        .from("payments")
        .select("team_id, payment_status")
        .eq("round", 1)
        .order("id")
        .range(a, b),
    ),
    fetchAll<SubmissionRow>((a, b) =>
      admin
        .from("ppt_submissions")
        .select(
          "team_id, drive_file_id, file_name, external_url, file_size, submitted_at, evaluation_status",
        )
        .order("team_id")
        .range(a, b),
    ),
    fetchAll<{ team_ref: string }>((a, b) =>
      admin
        .from("ppt_submission_versions")
        .select("team_ref")
        .eq("status", "replaced")
        .order("id")
        .range(a, b),
    ),
  ]);
  const failed =
    teams.error ?? payments.error ?? submissions.error ?? versions.error;
  if (failed) throw new Error(`ppt list: ${failed.message}`);

  const paid = new Map(payments.data.map((p) => [p.team_id, p.payment_status]));
  const sent = new Map(submissions.data.map((s) => [s.team_id, s]));
  const earlier = new Map<string, number>();
  for (const v of versions.data)
    earlier.set(v.team_ref, (earlier.get(v.team_ref) ?? 0) + 1);

  const rows = teams.data.map((t) => {
    const s = sent.get(t.id);
    const payment = paymentState(paid.get(t.id));
    const replaced = earlier.get(t.id) ?? 0;
    return {
      id: t.id,
      teamId: t.team_id,
      teamName: t.team_name,
      domainId: t.domain_id,
      paymentStatus: payment,
      status: s
        ? replaced
          ? "resubmitted"
          : "submitted"
        : payment === "approved"
          ? "not_submitted"
          : "payment_not_approved",
      submission: s
        ? {
            fileName: s.file_name ?? s.external_url,
            fileSize: s.file_size,
            submittedAt: s.submitted_at,
            source: s.drive_file_id ? "team" : "organiser",
            isLink: Boolean(s.external_url),
            driveUrl: s.drive_file_id
              ? `https://drive.google.com/file/d/${encodeURIComponent(s.drive_file_id)}/view`
              : null,
            evaluationStatus: s.evaluation_status,
            earlierVersions: replaced,
          }
        : null,
    };
  });

  const eligible = rows.filter((r) => r.paymentStatus === "approved");
  const received = rows.filter((r) => r.submission);
  const done = eligible.filter((r) => r.submission).length;
  return jsonResponse({
    ok: true,
    settings: publicSettings(settings),
    rows,
    summary: {
      eligible: eligible.length,
      submitted: received.length,
      eligibleSubmitted: done,
      /** Received, evaluation not completed. */
      pending: received.filter(
        (r) => r.submission!.evaluationStatus !== "completed",
      ).length,
      notSubmitted: eligible.length - done,
      blocked: rows.length - eligible.length,
      completion: eligible.length
        ? Math.round((done / eligible.length) * 1000) / 10
        : null,
      domains: [...new Set(rows.map((r) => r.domainId))].sort().map((id) => ({
        domainId: id,
        eligible: eligible.filter((r) => r.domainId === id).length,
        submitted: received.filter((r) => r.domainId === id).length,
      })),
    },
  });
}

async function saveSettings(
  admin: SupabaseClient,
  actor: Actor,
  body: Record<string, unknown>,
): Promise<Response> {
  const before = await pptSettings(admin);
  const values: Record<string, unknown> = {};
  for (const [key, column] of [
    ["open", "ppt_submission_open"],
    ["resubmission", "ppt_resubmission_allowed"],
  ] as const) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "boolean")
      return errorResponse(`${key} must be true or false.`, 422);
    values[column] = body[key];
  }
  if (body.deadline !== undefined) {
    const text = typeof body.deadline === "string" ? body.deadline : "";
    // A time without a zone would be read as the server's, not as IST.
    const zoned = /^\d{4}-\d\d-\d\dT\d\d:\d\d.*(?:Z|[+-]\d\d:\d\d)$/.test(text);
    if (body.deadline !== null && (!zoned || Number.isNaN(Date.parse(text))))
      return errorResponse("Enter a valid deadline.", 422);
    values.ppt_submission_deadline =
      body.deadline === null ? null : new Date(text).toISOString();
  }
  if (!Object.keys(values).length)
    return errorResponse("Nothing to change.", 422);
  if (values.ppt_submission_open && !(driveConfigured() && before.folderId))
    return errorResponse(
      "Connect Google Drive before you open the submission window.",
      409,
    );
  const { error } = await admin
    .from("homepage_feature")
    .upsert({ id: 1, ...values, updated_by: actor.id }, { onConflict: "id" });
  if (error) return errorResponse("Could not save the settings.", 500);
  const after = await pptSettings(admin);
  const summary = (s: PptSettings) => ({
    window: s.open ? "open" : "closed",
    deadline: s.deadline,
    resubmission: s.resubmission,
  });
  if (JSON.stringify(summary(before)) !== JSON.stringify(summary(after)))
    await writeAudit(
      admin,
      actor,
      "ppt_submission_settings_changed",
      "homepage_feature",
      "1",
      { previous: summary(before), next: summary(after) },
    );
  return jsonResponse({ ok: true, settings: publicSettings(after) });
}

async function connectDrive(
  admin: SupabaseClient,
  actor: Actor,
): Promise<Response> {
  const before = await pptSettings(admin);
  let folderId: string;
  try {
    folderId = await ensureFolder(before.folderId);
  } catch (err) {
    console.error("drive check failed", err);
    return errorResponse(
      err instanceof DriveError ? err.message : "Google Drive did not answer.",
      409,
    );
  }
  if (folderId !== before.folderId) {
    const { error } = await admin
      .from("homepage_feature")
      .upsert(
        { id: 1, ppt_drive_folder_id: folderId, updated_by: actor.id },
        { onConflict: "id" },
      );
    if (error) return errorResponse("Could not save the Drive folder.", 500);
    await writeAudit(
      admin,
      actor,
      "ppt_drive_folder_created",
      "homepage_feature",
      "1",
    );
  }
  return jsonResponse({
    ok: true,
    settings: publicSettings({ ...before, folderId }),
  });
}

/** An earlier version, or the current one, kept in ppt_submission_versions. */
async function versionFile(
  admin: SupabaseClient,
  actor: Actor,
  id: unknown,
): Promise<Response> {
  const { data: v, error } = await admin
    .from("ppt_submission_versions")
    .select("team_ref, team_id, version, drive_file_id, file_path")
    .eq("id", typeof id === "string" ? id : "")
    .maybeSingle();
  if (error || !v || !(v.drive_file_id || v.file_path))
    return errorResponse("File not found.", 404);
  const file = await openPpt(admin, v);
  if (file instanceof Response) return file;
  await writeAudit(
    admin,
    actor,
    "ppt_downloaded",
    "ppt_submissions",
    v.team_ref,
    {
      teamRef: v.team_ref,
      details: { team_id: v.team_id, version: v.version },
    },
  );
  return fileResponse(file);
}

/** The stored file of a submission, wherever it is, or the refusal. */
export async function openPpt(
  admin: SupabaseClient,
  row: { drive_file_id?: string | null; file_path?: string | null },
): Promise<ReadableStream<Uint8Array> | Response> {
  if (row.drive_file_id) {
    try {
      return await openDriveFile(row.drive_file_id);
    } catch (err) {
      console.error("drive download failed", err);
      return errorResponse(
        err instanceof DriveError
          ? err.message
          : "Google Drive did not answer.",
        502,
      );
    }
  }
  const { data, error } = await admin.storage
    .from("ppt-submissions")
    .download(row.file_path!);
  return error || !data
    ? errorResponse("Could not open the PPT.", 500)
    : data.stream();
}

export async function handlePptAdminAction(
  admin: SupabaseClient,
  actor: Actor,
  body: Record<string, unknown>,
): Promise<Response> {
  switch (body.action) {
    case "ppt_submissions_list":
      return await list(admin);
    case "ppt_submission_settings":
      return await saveSettings(admin, actor, body);
    case "ppt_drive_connect":
      return await connectDrive(admin, actor);
    case "ppt_submission_versions": {
      const { data, error } = await admin
        .from("ppt_submission_versions")
        .select(
          "id, version, team_name, domain_id, file_name, file_size, external_url, status, submitted_at, replaced_at",
        )
        .eq("team_ref", typeof body.teamId === "string" ? body.teamId : "")
        .order("version", { ascending: false });
      if (error) return errorResponse("Could not load the versions.", 500);
      return jsonResponse({ ok: true, versions: data });
    }
    case "ppt_version_file":
      return await versionFile(admin, actor, body.versionId);
  }
  return errorResponse("Unknown action.", 400);
}
