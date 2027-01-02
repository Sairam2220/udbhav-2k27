// UDBHAV 2K27 — admin-api Edge Function
// Single privileged gateway for the Admin Panel. Verifies the caller's
// Supabase Auth JWT and confirms admin allow-list membership before doing any
// work. Uses the service role internally; the service role key never reaches
// the browser.
//
// Actions (POST JSON, { action }):
//   overview              — dashboard metrics (counting rules: metrics.ts)
//   analytics             — filtered analytics
//   export                — teams, members, payments and PPT submissions
//   team_details          — one team with its history
//   team_shortlist        — add / remove a team on the Round 2 shortlist
//   submission_save, submission_url, submission_file, evaluation_save
//                         — PPT & evaluation
//   ppt_submissions_list, ppt_submission_settings, ppt_drive_connect,
//   ppt_submission_versions, ppt_version_file — PPT Submission Management
//   team_tasks_list, team_task_save (edit only), team_task_delete,
//   team_task_history     — Hackathon Task Board of every domain
//   home_button_visibility — show or hide Sample PPT / Hackathon Task Board /
//                         PPT Submission
//   operations            — technical status and recent errors
//   report                — build a CSV report (audited)
//   export_logged         — record a CSV made from a filtered table
//   coordinators_list     — list Lab Lead / Tech Lead accounts
//   coordinator_create    — lab_tech_leads row; auth user only for a new email
//   coordinator_update    — rename / activate / deactivate
//   coordinator_reset     — new password for a Lab Lead / Tech Lead
//   verifiers_list, verifier_add, verifier_update, verifier_remove,
//   verifier_reset, verifier_activity — Payment Verifier accounts
//   ppt_list              — list sample PPT records
//   ppt_upload            — create a new draft record + upload file (base64)
//   ppt_update            — edit title / description / dates / status actions
//   ppt_delete            — delete record (+ file)
//   ppt_download_url      — signed URL for admin preview
//   tasks_list            — all tasks + history summary
//   task_create           — admin creates a task directly (auto-approved)
//   task_update           — edit a task (title/etc.)
//   task_review           — approve / reject with reason
//   task_delete           — delete a task
//   task_attachment_url   — signed URL for a task attachment (admin)
//   feature_get           — read homepage feature config + resolution
//   feature_set           — select sample_ppt / tasks / none
//   audit_list            — audit log with filters

import { DOMAIN_IDS } from "../_shared/problemStatements.ts";
import { publishPrivacyPolicy } from "../_shared/privacyPolicy.ts";
import { saveWhatsAppLinks } from "../_shared/whatsappLinks.ts";
import {
  readRound2Settings,
  saveRound2Settings,
} from "../_shared/round2Settings.ts";
import {
  authFailure,
  errorResponse,
  forbidden,
  handleOptions,
  jsonResponse,
  requireAdmin,
  serviceClient,
} from "../_shared/auth.ts";
import { accountFor, resetPassword } from "../_shared/accounts.ts";
import { recordSignIn, writeAudit, type Actor } from "../_shared/audit.ts";
import { fetchAll, todayInIndia } from "../_shared/db.ts";
import {
  handleEvaluationAction,
  SUBMISSION_COLUMNS,
} from "../_shared/evaluation.ts";
import { monitored } from "../_shared/events.ts";
import {
  buildAnalytics,
  buildMetrics,
  loadDataset,
  openDrafts,
  readFilters,
  registrationStage,
  type ReservationRow,
} from "../_shared/metrics.ts";
import { loadOperations } from "../_shared/operations.ts";
import { normalizeTransactionId, paymentChecks } from "../_shared/payments.ts";
import {
  buildReport,
  REPORT_TYPES,
  type ReportType,
} from "../_shared/reports.ts";
import { handlePptAdminAction } from "../_shared/pptAdmin.ts";
import { teamDetails } from "../_shared/teams.ts";
import { homeButtons, setHomeButton } from "../_shared/homeButtons.ts";
import { handleTeamTaskAction } from "../_shared/teamTasks.ts";
import { handleVerifierAction } from "../_shared/verifiers.ts";

const PPT_BUCKET = "sample-ppt";
const TASK_BUCKET = "task-attachments";
const MAX_PPT_BYTES = 25 * 1024 * 1024;
const MAX_TASK_BYTES = 15 * 1024 * 1024;
const PPT_TYPES = [
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-powerpoint",
  "application/pdf",
  "application/octet-stream", // some browsers send this for .pptx
];
const TASK_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-powerpoint",
  "text/plain",
];

function b64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
function randomId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function safeExt(name: string, fallback: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name ?? "");
  return m ? m[1]!.toLowerCase() : fallback;
}
const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
function isoOrNull(v: unknown): string | null {
  const str = s(v);
  if (!str) return null;
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function dateOrNull(v: unknown): string | null {
  const str = s(v);
  if (!str) return null;
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

const audit = (
  admin: ReturnType<typeof serviceClient>,
  actor: Actor,
  action: string,
  entity: string,
  entityId: string | null,
  details: unknown = null,
) => writeAudit(admin, actor, action, entity, entityId, { details });

/** Public-visibility resolution for the homepage feature slot (shared logic). */
async function resolveFeature(admin: ReturnType<typeof serviceClient>) {
  const nowIso = new Date().toISOString();
  const today = todayInIndia();

  const { data: cfg } = await admin
    .from("homepage_feature")
    .select("selected_feature, fallback_to_other, updated_at")
    .eq("id", 1)
    .maybeSingle();
  const selected = (cfg?.selected_feature ?? "none") as
    "sample_ppt" | "tasks" | "none";
  const fallback = Boolean(cfg?.fallback_to_other ?? true);

  const { data: ppts } = await admin
    .from("sample_ppt")
    .select("id, title, description, status, publish_start, publish_end")
    .order("created_at", { ascending: false });
  const pptAvailable = (ppts ?? []).some(
    (p) =>
      p.status === "published" &&
      (!p.publish_start || p.publish_start <= nowIso) &&
      (!p.publish_end || p.publish_end >= nowIso),
  );

  const { data: tasks } = await admin
    .from("tasks")
    .select("id, status, start_date, end_date");
  const taskAvailable = (tasks ?? []).some(
    (t) =>
      (t.status === "approved" || t.status === "published") &&
      (!t.start_date || t.start_date <= today) &&
      (!t.end_date || t.end_date >= today),
  );

  const available = { sample_ppt: pptAvailable, tasks: taskAvailable };
  // The Sample PPT switch hides its button everywhere, this slot included.
  const pptShown = pptAvailable && (await homeButtons(admin)).samplePpt;
  let resolved: "sample_ppt" | "tasks" | "none" = "none";
  if (selected === "sample_ppt") {
    if (pptShown) resolved = "sample_ppt";
    else if (fallback && taskAvailable) resolved = "tasks";
  } else if (selected === "tasks") {
    if (taskAvailable) resolved = "tasks";
    else if (fallback && pptShown) resolved = "sample_ppt";
  }
  return {
    selected_feature: selected,
    fallback_to_other: fallback,
    available,
    resolved,
    updated_at: cfg?.updated_at ?? null,
  };
}

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const admin = serviceClient();
  let caller: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    caller = await requireAdmin(req, admin);
  } catch (err) {
    return authFailure("admin-api", err, "Could not verify admin access.");
  }
  if (!caller) return forbidden("Admin access required.");
  const actor: Actor = { id: caller.id, email: caller.email, role: "admin" };
  await recordSignIn(admin, actor, caller.token);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }
  const action = s(body.action);

  try {
    switch (action) {
      /* ---------------- overview / analytics / export ---------------- */
      case "overview":
        return jsonResponse({
          ok: true,
          metrics: buildMetrics(await loadDataset(admin)),
        });

      case "analytics":
        return jsonResponse({
          ok: true,
          analytics: buildAnalytics(
            await loadDataset(admin),
            readFilters(body.filters),
          ),
        });

      case "operations":
        return jsonResponse({
          ok: true,
          ...(await loadOperations(admin, req)),
        });

      case "team_details":
        return await teamDetails(admin, s(body.teamId), null);

      case "submission_save":
      case "submission_url":
      case "submission_file":
      case "evaluation_save":
        return await handleEvaluationAction(admin, actor, null, body);

      case "team_tasks_list":
      case "team_task_save":
      case "team_task_delete":
      case "team_task_history":
        return await handleTeamTaskAction(admin, actor, null, body);

      case "ppt_submissions_list":
      case "ppt_submission_settings":
      case "ppt_drive_connect":
      case "ppt_submission_versions":
      case "ppt_version_file":
        return await handlePptAdminAction(admin, actor, body);

      case "home_button_visibility":
        return await setHomeButton(admin, actor, body.button, body.visible);

      case "round2_settings":
        return await readRound2Settings(admin);

      case "round2_settings_save":
        return await saveRound2Settings(admin, actor, body);

      case "whatsapp_links_save":
        return await saveWhatsAppLinks(admin, actor, body);

      case "privacy_policy_publish":
        return await publishPrivacyPolicy(admin, actor, body);

      case "report": {
        const type = s(body.type) as ReportType;
        if (!REPORT_TYPES.includes(type))
          return errorResponse("Unknown report.", 422);
        const range = readFilters(body.filters);
        const report = await buildReport(admin, type, range);
        await audit(admin, actor, "report_exported", "reports", type, {
          rows: report.rows.length,
          from: range.from,
          to: range.to,
        });
        return jsonResponse({ ok: true, ...report });
      }

      case "export_logged": {
        await audit(
          admin,
          actor,
          "table_exported",
          "reports",
          s(body.name).slice(0, 80),
          { rows: Number(body.rows) || 0 },
        );
        return jsonResponse({ ok: true });
      }

      case "export": {
        const [teamsRes, membersRes, paymentsRes, pptRes, draftsRes] =
          await Promise.all([
            fetchAll((a, b) =>
              admin
                .from("teams")
                .select(
                  "id, team_id, team_name, team_size, domain_id, problem_statement_id, registration_status, shortlisted_at, created_at",
                )
                .order("created_at", { ascending: false })
                .order("id")
                .range(a, b),
            ),
            fetchAll((a, b) =>
              admin
                .from("team_members")
                .select("*")
                .order("member_number", { ascending: true })
                .order("id")
                .range(a, b),
            ),
            fetchAll((a, b) =>
              admin
                .from("payments")
                .select(
                  "id, team_id, round, transaction_id, screenshot_path, amount, payment_status, rejection_reason, reviewed_at, submitted_at, verification_started_at, received_amount, received_on, created_at",
                )
                .order("id")
                .range(a, b),
            ),
            fetchAll((a, b) =>
              admin
                .from("ppt_submissions")
                .select(SUBMISSION_COLUMNS)
                .order("team_id")
                .range(a, b),
            ),
            fetchAll<ReservationRow>((a, b) =>
              admin
                .from("team_id_reservations")
                .select(
                  "team_id, team_name, team_size, created_at, expires_at, used_at",
                )
                .is("used_at", null)
                .order("team_id")
                .range(a, b),
            ),
          ]);
        if (
          teamsRes.error ||
          membersRes.error ||
          paymentsRes.error ||
          pptRes.error ||
          draftsRes.error
        ) {
          return errorResponse("Could not export data.", 500);
        }
        const memberCount = new Map<string, number>();
        for (const m of membersRes.data)
          memberCount.set(m.team_id, (memberCount.get(m.team_id) ?? 0) + 1);
        const teamById = new Map(teamsRes.data.map((t) => [t.id, t]));
        const round1 = new Map(
          paymentsRes.data
            .filter((p) => p.round === 1)
            .map((p) => [p.team_id, p]),
        );
        const sameTransaction = new Map<string, typeof paymentsRes.data>();
        for (const p of paymentsRes.data) {
          const key = normalizeTransactionId(p.transaction_id);
          sameTransaction.set(key, [...(sameTransaction.get(key) ?? []), p]);
        }
        return jsonResponse({
          ok: true,
          teams: teamsRes.data.map((t) => {
            const complete = memberCount.get(t.id) === t.team_size;
            return {
              ...t,
              complete,
              stage: registrationStage(t, complete, round1.get(t.id)),
            };
          }),
          members: membersRes.data,
          payments: paymentsRes.data.map((p) => ({
            ...p,
            warnings: paymentChecks({
              payment: p,
              team: teamById.get(p.team_id),
              memberCount: memberCount.get(p.team_id) ?? 0,
              duplicates: sameTransaction
                .get(normalizeTransactionId(p.transaction_id))!
                .filter((other) => other.id !== p.id)
                .map((other) => teamById.get(other.team_id)?.team_id ?? "—"),
            }).filter((c) => c.status !== "pass"),
          })),
          submissions: pptRes.data,
          // Started on the website but never submitted.
          drafts: openDrafts({
            reservations: draftsRes.data,
            teams: teamsRes.data,
          }),
        });
      }

      /* ---------------- Round 2 shortlist ---------------- */
      case "team_shortlist": {
        const id = s(body.id);
        if (!id || typeof body.shortlisted !== "boolean")
          return errorResponse("id and shortlisted are required.", 400);
        if (!body.shortlisted) {
          const { data: paid, error: paidErr } = await admin
            .from("payments")
            .select("id")
            .eq("team_id", id)
            .eq("round", 2)
            .maybeSingle();
          if (paidErr) return errorResponse("Could not update the team.", 500);
          if (paid)
            return errorResponse(
              "This team already submitted a Round 2 payment.",
              409,
            );
        }
        if (body.shortlisted) {
          const { data: ppt, error: pptErr } = await admin
            .from("ppt_submissions")
            .select("evaluation_status")
            .eq("team_id", id)
            .maybeSingle();
          if (pptErr) return errorResponse("Could not update the team.", 500);
          if (ppt?.evaluation_status !== "completed") {
            const { data: known } = await admin
              .from("teams")
              .select("registration_status")
              .eq("id", id)
              .maybeSingle();
            if (known?.registration_status === "confirmed")
              return errorResponse(
                "Complete the team's Round 1 evaluation before shortlisting it.",
                409,
              );
          }
        }
        // Only a team whose Round 1 payment is approved can be shortlisted.
        const { data, error } = await admin
          .from("teams")
          .update({
            shortlisted_at: body.shortlisted ? new Date().toISOString() : null,
          })
          .eq("id", id)
          .eq("registration_status", "confirmed")
          .select("id, team_id, shortlisted_at")
          .maybeSingle();
        if (error) return errorResponse("Could not update the team.", 500);
        if (!data)
          return errorResponse(
            "Approve the team's Round 1 payment before shortlisting it.",
            409,
          );
        await writeAudit(
          admin,
          actor,
          body.shortlisted ? "team_shortlisted" : "team_shortlist_removed",
          "teams",
          id,
          {
            teamRef: id,
            details: { team_id: data.team_id },
            previous: { shortlisted: !body.shortlisted },
            next: { shortlisted: body.shortlisted },
          },
        );
        return jsonResponse({ ok: true, team: data });
      }

      /* ---------------- Lab Leads / Tech Leads (lab_tech_leads table) ---------------- */
      case "coordinators_list": {
        const { data, error } = await admin
          .from("lab_tech_leads")
          .select(
            "id, user_id, email, full_name, phone, is_active, assigned_domains, created_at, last_login_at, deactivated_at",
          )
          .order("created_at", { ascending: false });
        if (error)
          return errorResponse("Could not load Lab Leads / Tech Leads.", 500);
        return jsonResponse({ ok: true, coordinators: data ?? [] });
      }

      case "coordinator_create": {
        const email = s(body.email).toLowerCase();
        const fullName = s(body.fullName);
        const phone = s(body.phone);
        const password = s(body.password);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
          return errorResponse("Invalid email.", 422);
        if (fullName.length < 2)
          return errorResponse("Full name is required.", 422);
        // The email may already be an Admin or a Payment Verifier.
        const already = "This person is already a Lab Lead / Tech Lead.";
        const { data: lead, error: leadErr } = await admin
          .from("lab_tech_leads")
          .select("id")
          .eq("email", email)
          .maybeSingle();
        if (leadErr)
          return errorResponse("Could not check this email address.", 500);
        if (lead) return errorResponse(already, 409);
        const account = await accountFor(admin, { email, fullName, password });
        if ("response" in account) return account.response;
        const { data: row, error: rowErr } = await admin
          .from("lab_tech_leads")
          .insert({
            user_id: account.userId,
            email,
            full_name: fullName,
            phone: phone || null,
            created_by: actor.id,
          })
          .select(
            "id, user_id, email, full_name, phone, is_active, assigned_domains, created_at",
          )
          .single();
        if (rowErr) {
          // Only an account made a moment ago, for this row, is taken back.
          if (account.created)
            await admin.auth.admin.deleteUser(account.userId);
          if (rowErr.code === "23505") return errorResponse(already, 409);
          return errorResponse("Could not save the Lab Lead / Tech Lead.", 500);
        }
        await audit(admin, actor, "lead_created", "lab_tech_leads", row.id, {
          email,
          new_account: account.created,
        });
        return jsonResponse({
          ok: true,
          coordinator: row,
          newAccount: account.created,
        });
      }

      case "coordinator_update": {
        const id = s(body.id);
        if (!id) return errorResponse("id is required.", 400);
        const updates: Record<string, unknown> = {};
        if (typeof body.fullName === "string")
          updates.full_name = s(body.fullName);
        if (typeof body.phone === "string")
          updates.phone = s(body.phone) || null;
        if (typeof body.isActive === "boolean") {
          updates.is_active = body.isActive;
          updates.deactivated_at = body.isActive
            ? null
            : new Date().toISOString();
        }
        if (body.assignedDomains !== undefined) {
          const list = body.assignedDomains;
          if (
            !Array.isArray(list) ||
            !list.every((d) => typeof d === "string" && DOMAIN_IDS.includes(d))
          )
            return errorResponse("Unknown domain.", 422);
          updates.assigned_domains = [...new Set(list)];
        }
        if (Object.keys(updates).length === 0)
          return errorResponse("Nothing to update.", 400);
        const columns = Object.keys(updates);
        const { data: before } = await admin
          .from("lab_tech_leads")
          .select("email, full_name, phone, is_active, assigned_domains")
          .eq("id", id)
          .maybeSingle();
        if (!before)
          return errorResponse("Lab Lead / Tech Lead not found.", 404);
        const { data, error } = await admin
          .from("lab_tech_leads")
          .update(updates)
          .eq("id", id)
          .select(
            "id, user_id, email, full_name, phone, is_active, assigned_domains, created_at, deactivated_at",
          )
          .single();
        if (error)
          return errorResponse(
            "Could not update the Lab Lead / Tech Lead.",
            500,
          );
        await writeAudit(admin, actor, "lead_updated", "lab_tech_leads", id, {
          details: { email: before.email },
          previous: Object.fromEntries(
            Object.entries(before).filter(([key]) => columns.includes(key)),
          ),
          next: Object.fromEntries(
            Object.entries(updates).filter(([key]) => key in before),
          ),
        });
        return jsonResponse({ ok: true, coordinator: data });
      }

      case "coordinator_reset": {
        const id = s(body.id);
        const password = s(body.password);
        if (!id) return errorResponse("id is required.", 400);
        const { data: row } = await admin
          .from("lab_tech_leads")
          .select("user_id")
          .eq("id", id)
          .maybeSingle();
        if (!row?.user_id)
          return errorResponse("Lab Lead / Tech Lead account not found.", 404);
        const refused = await resetPassword(
          admin,
          actor.id,
          row.user_id,
          password,
        );
        if (refused) return refused;
        await audit(admin, actor, "lead_password_reset", "lab_tech_leads", id);
        return jsonResponse({ ok: true });
      }

      /* ---------------- Payment Verifiers ---------------- */
      case "verifiers_list":
      case "verifier_add":
      case "verifier_update":
      case "verifier_remove":
      case "verifier_reset":
      case "verifier_activity":
        return await handleVerifierAction(admin, actor, body);

      /* ---------------- sample PPT ---------------- */
      case "ppt_list": {
        const { data, error } = await admin
          .from("sample_ppt")
          .select("*")
          .order("created_at", { ascending: false });
        if (error) return errorResponse("Could not load PPT records.", 500);
        const nowIso = new Date().toISOString();
        return jsonResponse({
          ok: true,
          now: nowIso,
          items: (data ?? []).map((p) => ({
            ...p,
            publiclyActive:
              p.status === "published" &&
              (!p.publish_start || p.publish_start <= nowIso) &&
              (!p.publish_end || p.publish_end >= nowIso),
          })),
        });
      }

      case "ppt_upload": {
        const title = s(body.title);
        const description = s(body.description);
        const fileName = s(body.fileName);
        const fileMime = s(body.fileMime);
        const fileBase64 = s(body.fileBase64);
        const publishStart = isoOrNull(body.publishStart);
        const publishEnd = isoOrNull(body.publishEnd);
        if (title.length < 2) return errorResponse("Title is required.", 422);
        if (!fileName || !fileBase64)
          return errorResponse("A PPT file is required.", 422);
        if (
          !PPT_TYPES.includes(fileMime) &&
          !/\.(pptx?|pdf)$/i.test(fileName)
        ) {
          return errorResponse(
            "Unsupported file type (PPT, PPTX or PDF only).",
            422,
          );
        }
        if (publishStart && publishEnd && publishEnd <= publishStart) {
          return errorResponse(
            "Publishing end date must be after start date.",
            422,
          );
        }
        let bytes: Uint8Array;
        try {
          bytes = b64ToBytes(fileBase64);
        } catch {
          return errorResponse("Invalid file data.", 422);
        }
        if (bytes.byteLength === 0) return errorResponse("Empty file.", 422);
        if (bytes.byteLength > MAX_PPT_BYTES)
          return errorResponse("File must be 25 MB or smaller.", 422);

        const ext = safeExt(fileName, "pptx");
        const path = `ppt/${new Date().toISOString().slice(0, 10)}/${randomId()}.${ext}`;
        const { error: upErr } = await admin.storage
          .from(PPT_BUCKET)
          .upload(path, bytes, {
            contentType: fileMime || "application/octet-stream",
            upsert: false,
          });
        if (upErr) return errorResponse("Could not store the file.", 500);

        const { data: row, error: rowErr } = await admin
          .from("sample_ppt")
          .insert({
            title,
            description,
            file_path: path,
            file_name: fileName,
            file_mime: fileMime || "application/octet-stream",
            file_size: bytes.byteLength,
            status: "draft",
            publish_start: publishStart,
            publish_end: publishEnd,
            uploaded_by: actor.id,
          })
          .select("*")
          .single();
        if (rowErr) {
          await admin.storage.from(PPT_BUCKET).remove([path]);
          return errorResponse("Could not save PPT record.", 500);
        }
        await audit(admin, actor, "ppt_uploaded", "sample_ppt", row.id, {
          title,
        });
        return jsonResponse({ ok: true, item: row });
      }

      case "ppt_update": {
        const id = s(body.id);
        if (!id) return errorResponse("id is required.", 400);
        const { data: existing } = await admin
          .from("sample_ppt")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        if (!existing) return errorResponse("PPT not found.", 404);

        const updates: Record<string, unknown> = {};
        if (typeof body.title === "string") updates.title = s(body.title);
        if (typeof body.description === "string")
          updates.description = s(body.description);
        if (body.publishStart !== undefined)
          updates.publish_start = isoOrNull(body.publishStart);
        if (body.publishEnd !== undefined)
          updates.publish_end = isoOrNull(body.publishEnd);

        const op = s(body.operation);
        const nowIso = new Date().toISOString();
        if (op === "approve") {
          updates.status = "approved";
          updates.approved_by = actor.id;
          updates.approved_at = nowIso;
        } else if (op === "publish") {
          updates.status = "published";
          updates.published_at = nowIso;
          if (!updates.approved_at && !existing.approved_at) {
            updates.approved_by = actor.id;
            updates.approved_at = nowIso;
          }
        } else if (op === "deactivate") {
          updates.status = "deactivated";
          updates.deactivated_at = nowIso;
        } else if (op === "draft") {
          updates.status = "draft";
          updates.deactivated_at = null;
        }

        // Optional replacement file
        if (body.replaceFileBase64) {
          const fileName = s(body.replaceFileName) || existing.file_name;
          const fileMime = s(body.replaceFileMime) || existing.file_mime;
          if (
            !PPT_TYPES.includes(fileMime) &&
            !/\.(pptx?|pdf)$/i.test(fileName)
          ) {
            return errorResponse(
              "Unsupported file type (PPT, PPTX or PDF only).",
              422,
            );
          }
          let bytes: Uint8Array;
          try {
            bytes = b64ToBytes(s(body.replaceFileBase64));
          } catch {
            return errorResponse("Invalid file data.", 422);
          }
          if (bytes.byteLength > MAX_PPT_BYTES)
            return errorResponse("File must be 25 MB or smaller.", 422);
          const ext = safeExt(fileName, "pptx");
          const path = `ppt/${new Date().toISOString().slice(0, 10)}/${randomId()}.${ext}`;
          const { error: upErr } = await admin.storage
            .from(PPT_BUCKET)
            .upload(path, bytes, {
              contentType: fileMime || "application/octet-stream",
              upsert: false,
            });
          if (upErr)
            return errorResponse("Could not store the replacement file.", 500);
          const oldPath = existing.file_path;
          updates.file_path = path;
          updates.file_name = fileName;
          updates.file_mime = fileMime;
          updates.file_size = bytes.byteLength;
          if (op !== "approve" && op !== "publish")
            updates.status = existing.status;
          const { error: updErr } = await admin
            .from("sample_ppt")
            .update(updates)
            .eq("id", id);
          if (updErr) {
            await admin.storage.from(PPT_BUCKET).remove([path]);
            return errorResponse("Could not update PPT.", 500);
          }
          if (oldPath && oldPath !== path) {
            await admin.storage.from(PPT_BUCKET).remove([oldPath]);
          }
          await audit(admin, actor, "ppt_file_replaced", "sample_ppt", id);
          const { data: updated } = await admin
            .from("sample_ppt")
            .select("*")
            .eq("id", id)
            .single();
          return jsonResponse({ ok: true, item: updated });
        }

        if (Object.keys(updates).length === 0)
          return errorResponse("Nothing to update.", 400);
        const { data, error } = await admin
          .from("sample_ppt")
          .update(updates)
          .eq("id", id)
          .select("*")
          .single();
        if (error) return errorResponse("Could not update PPT.", 500);
        await audit(
          admin,
          actor,
          `ppt_${op || "updated"}`,
          "sample_ppt",
          id,
          updates,
        );
        return jsonResponse({ ok: true, item: data });
      }

      case "ppt_delete": {
        const id = s(body.id);
        if (!id) return errorResponse("id is required.", 400);
        const { data: existing } = await admin
          .from("sample_ppt")
          .select("file_path")
          .eq("id", id)
          .maybeSingle();
        if (!existing) return errorResponse("PPT not found.", 404);
        await admin.storage.from(PPT_BUCKET).remove([existing.file_path]);
        const { error } = await admin.from("sample_ppt").delete().eq("id", id);
        if (error) return errorResponse("Could not delete PPT.", 500);
        await audit(admin, actor, "ppt_deleted", "sample_ppt", id);
        return jsonResponse({ ok: true });
      }

      case "ppt_download_url": {
        const id = s(body.id);
        const { data: existing } = await admin
          .from("sample_ppt")
          .select("file_path, file_name")
          .eq("id", id)
          .maybeSingle();
        if (!existing) return errorResponse("PPT not found.", 404);
        const { data: signed, error } = await admin.storage
          .from(PPT_BUCKET)
          .createSignedUrl(existing.file_path, 600);
        if (error || !signed)
          return errorResponse("Could not create download link.", 500);
        return jsonResponse({
          ok: true,
          url: signed.signedUrl,
          fileName: existing.file_name,
        });
      }

      /* ---------------- tasks ---------------- */
      case "tasks_list": {
        const [tasksRes, historyRes] = await Promise.all([
          admin
            .from("tasks")
            .select("*, lead:lab_tech_leads ( id, full_name, email )")
            .order("submitted_at", { ascending: false }),
          admin
            .from("task_history")
            .select("*")
            .order("created_at", { ascending: true }),
        ]);
        if (tasksRes.error || historyRes.error)
          return errorResponse("Could not load tasks.", 500);
        const historyByTask = new Map<string, unknown[]>();
        for (const h of historyRes.data ?? []) {
          const arr = historyByTask.get(h.task_id as string) ?? [];
          arr.push(h);
          historyByTask.set(h.task_id as string, arr);
        }
        return jsonResponse({
          ok: true,
          tasks: (tasksRes.data ?? []).map((t) => ({
            ...t,
            history: historyByTask.get(t.id as string) ?? [],
          })),
        });
      }

      case "task_create": {
        const title = s(body.title);
        const description = s(body.description);
        const category = s(body.category) || "General";
        const instructions = s(body.instructions);
        const priority = s(body.priority) || "normal";
        const startDate = dateOrNull(body.startDate);
        const endDate = dateOrNull(body.endDate);
        if (title.length < 2)
          return errorResponse("Task title is required.", 422);
        if (startDate && endDate && endDate < startDate)
          return errorResponse("End date must be on/after start date.", 422);

        const { data: codeData, error: codeErr } =
          await admin.rpc("next_task_code");
        if (codeErr || !codeData)
          return errorResponse("Could not allocate Task ID.", 500);
        const taskCode = String(codeData);

        let attachment: Record<string, unknown> = {};
        const fileName = s(body.attachmentName);
        const fileMime = s(body.attachmentMime);
        const fileBase64 = s(body.attachmentBase64);
        if (fileBase64) {
          if (
            !TASK_TYPES.includes(fileMime) &&
            !/\.(pdf|png|jpe?g|webp|docx|xlsx|pptx?|txt)$/i.test(fileName)
          ) {
            return errorResponse("Unsupported attachment type.", 422);
          }
          const bytes = b64ToBytes(fileBase64);
          if (bytes.byteLength > MAX_TASK_BYTES)
            return errorResponse("Attachment must be 15 MB or smaller.", 422);
          const ext = safeExt(fileName, "bin");
          const path = `tasks/${new Date().toISOString().slice(0, 10)}/${randomId()}.${ext}`;
          const { error: upErr } = await admin.storage
            .from(TASK_BUCKET)
            .upload(path, bytes, {
              contentType: fileMime || "application/octet-stream",
              upsert: false,
            });
          if (upErr) return errorResponse("Could not store attachment.", 500);
          attachment = {
            attachment_path: path,
            attachment_name: fileName,
            attachment_mime: fileMime || "application/octet-stream",
            attachment_size: bytes.byteLength,
          };
        }

        const nowIso = new Date().toISOString();
        const { data: row, error } = await admin
          .from("tasks")
          .insert({
            task_code: taskCode,
            title,
            description,
            category,
            instructions,
            priority: ["low", "normal", "high", "urgent"].includes(priority)
              ? priority
              : "normal",
            start_date: startDate,
            end_date: endDate,
            ...attachment,
            status: "approved",
            source: "admin",
            reviewed_by: actor.id,
            reviewed_by_email: actor.email,
            reviewed_at: nowIso,
            submitted_by_email: actor.email,
            created_by: actor.id,
          })
          .select("*")
          .single();
        if (error) return errorResponse("Could not create task.", 500);
        await admin.from("task_history").insert([
          {
            task_id: row.id,
            event: "submitted",
            actor_user_id: actor.id,
            actor_email: actor.email,
            note: "Created by admin",
          },
          {
            task_id: row.id,
            event: "approved",
            actor_user_id: actor.id,
            actor_email: actor.email,
            note: "Auto-approved (admin-created)",
          },
        ]);
        await audit(admin, actor, "task_created", "tasks", row.id, {
          taskCode,
        });
        return jsonResponse({ ok: true, task: row });
      }

      case "task_update": {
        const id = s(body.id);
        if (!id) return errorResponse("id is required.", 400);
        const updates: Record<string, unknown> = {};
        if (typeof body.title === "string") updates.title = s(body.title);
        if (typeof body.description === "string")
          updates.description = s(body.description);
        if (typeof body.category === "string")
          updates.category = s(body.category) || "General";
        if (typeof body.instructions === "string")
          updates.instructions = s(body.instructions);
        if (
          typeof body.priority === "string" &&
          ["low", "normal", "high", "urgent"].includes(body.priority)
        )
          updates.priority = body.priority;
        if (body.startDate !== undefined)
          updates.start_date = dateOrNull(body.startDate);
        if (body.endDate !== undefined)
          updates.end_date = dateOrNull(body.endDate);
        if (
          typeof body.status === "string" &&
          [
            "pending",
            "approved",
            "rejected",
            "published",
            "expired",
            "withdrawn",
          ].includes(body.status)
        ) {
          updates.status = body.status;
        }
        if (Object.keys(updates).length === 0)
          return errorResponse("Nothing to update.", 400);
        const { data, error } = await admin
          .from("tasks")
          .update(updates)
          .eq("id", id)
          .select("*")
          .single();
        if (error) return errorResponse("Could not update task.", 500);
        await admin.from("task_history").insert({
          task_id: id,
          event: "edited",
          actor_user_id: actor.id,
          actor_email: actor.email,
          note: "Edited by admin",
        });
        await audit(admin, actor, "task_updated", "tasks", id, updates);
        return jsonResponse({ ok: true, task: data });
      }

      case "task_review": {
        const id = s(body.id);
        const decision = s(body.decision); // 'approve' | 'reject'
        const reason = s(body.reason).slice(0, 500);
        if (!id) return errorResponse("id is required.", 400);
        if (decision !== "approve" && decision !== "reject")
          return errorResponse("Invalid decision.", 400);
        if (decision === "reject" && !reason)
          return errorResponse("Rejection reason is required.", 422);
        const { data: existing } = await admin
          .from("tasks")
          .select("id, status, title")
          .eq("id", id)
          .maybeSingle();
        if (!existing) return errorResponse("Task not found.", 404);
        if (existing.status !== "pending" && existing.status !== "approved") {
          // Allow re-review of approved→rejected / rejected→approved.
          if (!["approved", "rejected"].includes(existing.status)) {
            return errorResponse("This task is no longer reviewable.", 409);
          }
        }
        const nowIso = new Date().toISOString();
        const updates: Record<string, unknown> =
          decision === "approve"
            ? {
                status: "approved",
                rejection_reason: null,
                reviewed_by: actor.id,
                reviewed_by_email: actor.email,
                reviewed_at: nowIso,
              }
            : {
                status: "rejected",
                rejection_reason: reason,
                reviewed_by: actor.id,
                reviewed_by_email: actor.email,
                reviewed_at: nowIso,
              };
        const { data, error } = await admin
          .from("tasks")
          .update(updates)
          .eq("id", id)
          .select("*")
          .single();
        if (error) return errorResponse("Could not update task.", 500);
        await admin.from("task_history").insert({
          task_id: id,
          event: decision === "approve" ? "approved" : "rejected",
          actor_user_id: actor.id,
          actor_email: actor.email,
          note: decision === "reject" ? reason : "Approved by admin",
        });
        await audit(
          admin,
          actor,
          decision === "approve" ? "task_approved" : "task_rejected",
          "tasks",
          id,
          { reason },
        );
        return jsonResponse({ ok: true, task: data });
      }

      case "task_delete": {
        const id = s(body.id);
        if (!id) return errorResponse("id is required.", 400);
        const { data: existing } = await admin
          .from("tasks")
          .select("id, attachment_path")
          .eq("id", id)
          .maybeSingle();
        if (!existing) return errorResponse("Task not found.", 404);
        if (existing.attachment_path)
          await admin.storage
            .from(TASK_BUCKET)
            .remove([existing.attachment_path]);
        const { error } = await admin.from("tasks").delete().eq("id", id);
        if (error) return errorResponse("Could not delete task.", 500);
        await audit(admin, actor, "task_deleted", "tasks", id);
        return jsonResponse({ ok: true });
      }

      case "task_attachment_url": {
        const id = s(body.id);
        const { data: existing } = await admin
          .from("tasks")
          .select("attachment_path, attachment_name")
          .eq("id", id)
          .maybeSingle();
        if (!existing?.attachment_path)
          return errorResponse("No attachment on file.", 404);
        const { data: signed, error } = await admin.storage
          .from(TASK_BUCKET)
          .createSignedUrl(existing.attachment_path, 600);
        if (error || !signed)
          return errorResponse("Could not create link.", 500);
        return jsonResponse({
          ok: true,
          url: signed.signedUrl,
          fileName: existing.attachment_name,
        });
      }

      /* ---------------- homepage feature ---------------- */
      case "feature_get": {
        const resolved = await resolveFeature(admin);
        return jsonResponse({ ok: true, ...resolved });
      }

      case "feature_set": {
        const feature = s(body.feature);
        if (!["sample_ppt", "tasks", "none"].includes(feature)) {
          return errorResponse(
            "feature must be sample_ppt, tasks or none.",
            422,
          );
        }
        const fallback =
          typeof body.fallbackToOther === "boolean"
            ? body.fallbackToOther
            : true;
        const { error } = await admin.from("homepage_feature").upsert(
          {
            id: 1,
            selected_feature: feature,
            fallback_to_other: fallback,
            updated_by: actor.id,
          },
          { onConflict: "id" },
        );
        if (error)
          return errorResponse("Could not update homepage feature.", 500);
        await audit(
          admin,
          actor,
          "homepage_feature_updated",
          "homepage_feature",
          "1",
          { feature, fallback },
        );
        const resolved = await resolveFeature(admin);
        return jsonResponse({ ok: true, ...resolved });
      }

      /* ---------------- audit ---------------- */
      case "audit_list": {
        const pageSize = 50;
        const page = Math.max(1, Math.floor(Number(body.page)) || 1);
        const { from, to } = readFilters(body);
        const role = s(body.role);
        const search = s(body.search).replace(/[%_,()"\\]/g, "");
        let query = admin
          .from("audit_log")
          .select(
            "id, actor_email, actor_role, action, entity, entity_id, details, previous_value, new_value, created_at",
            { count: "exact" },
          )
          .order("created_at", { ascending: false })
          .order("id");
        if (
          ["admin", "lab_tech_lead", "payment_verifier", "system"].includes(
            role,
          )
        )
          query = query.eq("actor_role", role);
        if (s(body.entity)) query = query.eq("entity", s(body.entity));
        if (from) query = query.gte("created_at", `${from}T00:00:00+05:30`);
        if (to) query = query.lte("created_at", `${to}T23:59:59.999+05:30`);
        if (search)
          query = query.or(
            `actor_email.ilike.%${search}%,action.ilike.%${search.replace(/ /g, "_")}%,entity_id.ilike.%${search}%,details->>team_id.ilike.%${search}%`,
          );
        const { data, error, count } = await query.range(
          (page - 1) * pageSize,
          page * pageSize - 1,
        );
        if (error) return errorResponse("Could not load audit log.", 500);
        return jsonResponse({
          ok: true,
          entries: data ?? [],
          total: count ?? 0,
          page,
          pageSize,
        });
      }

      default:
        return errorResponse(`Unknown action: ${action}`, 400);
    }
  } catch (err) {
    console.error("admin-api error", err);
    return errorResponse("Unexpected server error.", 500);
  }
}

Deno.serve(monitored("admin-api", handle));
