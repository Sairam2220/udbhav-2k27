// UDBHAV 2K27 — admin-api Edge Function
// Single privileged gateway for the Admin Panel. Verifies the caller's
// Supabase Auth JWT and confirms admin allow-list membership before doing any
// work. Uses the service role internally; the service role key never reaches
// the browser.
//
// Actions (POST JSON, { action }):
//   overview              — dashboard stats
//   analytics             — domain / PS analytics
//   export                — CSV data sets
//   coordinators_list     — list coordinator accounts
//   coordinator_create    — create auth user + coordinators row
//   coordinator_update    — rename / activate / deactivate
//   coordinator_reset     — new password for coordinator auth user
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
//   audit_list            — recent audit log

import { DOMAIN_IDS } from "../_shared/problemStatements.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import {
  errorResponse,
  forbidden,
  handleOptions,
  jsonResponse,
  requireAdmin,
  serviceClient,
} from "../_shared/auth.ts";
import { fetchAll, todayInIndia } from "../_shared/db.ts";
import { triggerN8nEvent } from "../_shared/n8n.ts";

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

async function audit(
  admin: ReturnType<typeof serviceClient>,
  actor: { id: string; email: string },
  action: string,
  entity: string,
  entityId: string | null,
  details: unknown = null,
) {
  await admin.from("audit_log").insert({
    actor_user_id: actor.id,
    actor_email: actor.email,
    actor_role: "admin",
    action,
    entity,
    entity_id: entityId,
    details: details ?? null,
  });
}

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
  let resolved: "sample_ppt" | "tasks" | "none" = "none";
  if (selected === "sample_ppt") {
    if (pptAvailable) resolved = "sample_ppt";
    else if (fallback && taskAvailable) resolved = "tasks";
  } else if (selected === "tasks") {
    if (taskAvailable) resolved = "tasks";
    else if (fallback && pptAvailable) resolved = "sample_ppt";
  }
  return {
    selected_feature: selected,
    fallback_to_other: fallback,
    available,
    resolved,
    updated_at: cfg?.updated_at ?? null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const admin = serviceClient();
  let actor: { id: string; email: string } | null;
  try {
    actor = await requireAdmin(req, admin);
  } catch (err) {
    console.error("admin-api auth error", err);
    return errorResponse("Could not verify admin access.", 500);
  }
  if (!actor) return forbidden("Admin access required.");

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
      case "overview": {
        const [teamsRes, paymentsRes, membersRes] = await Promise.all([
          fetchAll((a, b) =>
            admin.from("teams").select("id").order("id").range(a, b),
          ),
          fetchAll((a, b) =>
            admin
              .from("payments")
              .select("id, amount, payment_status, round")
              .order("id")
              .range(a, b),
          ),
          fetchAll((a, b) =>
            admin.from("team_members").select("id").order("id").range(a, b),
          ),
        ]);
        if (teamsRes.error || paymentsRes.error || membersRes.error) {
          return errorResponse("Could not load overview.", 500);
        }
        const teams = teamsRes.data ?? [];
        const payments = paymentsRes.data ?? [];
        const members = membersRes.data ?? [];
        const approved = payments.filter(
          (p) => p.payment_status === "approved",
        );
        const revenueOf = (round: number) =>
          approved
            .filter((p) => p.round === round)
            .reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
        const round1Revenue = revenueOf(1);
        const round2Revenue = revenueOf(2);
        return jsonResponse({
          ok: true,
          stats: {
            totalTeams: teams.length,
            totalParticipants: members.length,
            pendingPayments: payments.filter(
              (p) =>
                p.payment_status === "pending" ||
                p.payment_status === "under_review",
            ).length,
            approvedPayments: approved.length,
            rejectedPayments: payments.filter(
              (p) => p.payment_status === "rejected",
            ).length,
            round1Revenue,
            round2Revenue,
            totalRevenue: round1Revenue + round2Revenue,
          },
        });
      }

      case "analytics": {
        const [teamsRes, paymentsRes, membersRes] = await Promise.all([
          fetchAll((a, b) =>
            admin
              .from("teams")
              .select("id, domain_id, problem_statement_id")
              .order("id")
              .range(a, b),
          ),
          fetchAll((a, b) =>
            admin
              .from("payments")
              .select("team_id, amount, payment_status")
              .eq("round", 1)
              .order("id")
              .range(a, b),
          ),
          fetchAll((a, b) =>
            admin
              .from("team_members")
              .select("team_id")
              .order("id")
              .range(a, b),
          ),
        ]);
        if (teamsRes.error || paymentsRes.error || membersRes.error) {
          return errorResponse("Could not load analytics.", 500);
        }
        const teams = teamsRes.data ?? [];
        const payments = paymentsRes.data ?? [];
        const members = membersRes.data ?? [];
        const payByTeam = new Map<
          string,
          { payment_status: string; amount: number }
        >();
        for (const p of payments)
          payByTeam.set(p.team_id as string, {
            payment_status: p.payment_status as string,
            amount: Number(p.amount ?? 0),
          });
        const participantsByTeam = new Map<string, number>();
        for (const m of members)
          participantsByTeam.set(
            m.team_id as string,
            (participantsByTeam.get(m.team_id as string) ?? 0) + 1,
          );

        const domains = new Map<
          string,
          {
            domainId: string;
            teams: number;
            participants: number;
            approvedTeams: number;
          }
        >();
        const ps = new Map<
          string,
          { psId: string; domainId: string; teams: number }
        >();
        for (const t of teams) {
          const d = domains.get(t.domain_id) ?? {
            domainId: t.domain_id,
            teams: 0,
            participants: 0,
            approvedTeams: 0,
          };
          d.teams += 1;
          d.participants += participantsByTeam.get(t.id as string) ?? 0;
          if (payByTeam.get(t.id as string)?.payment_status === "approved")
            d.approvedTeams += 1;
          domains.set(t.domain_id, d);
          const p = ps.get(t.problem_statement_id) ?? {
            psId: t.problem_statement_id,
            domainId: t.domain_id,
            teams: 0,
          };
          p.teams += 1;
          ps.set(t.problem_statement_id, p);
        }
        return jsonResponse({
          ok: true,
          domainAnalytics: Array.from(domains.values()).sort(
            (a, b) => b.teams - a.teams,
          ),
          problemStatementAnalytics: Array.from(ps.values()).sort(
            (a, b) => b.teams - a.teams,
          ),
        });
      }

      case "export": {
        const [teamsRes, membersRes, paymentsRes] = await Promise.all([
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
                "id, team_id, round, transaction_id, screenshot_path, amount, payment_status, rejection_reason, reviewed_at, created_at",
              )
              .order("id")
              .range(a, b),
          ),
        ]);
        if (teamsRes.error || membersRes.error || paymentsRes.error) {
          return errorResponse("Could not export data.", 500);
        }
        return jsonResponse({
          ok: true,
          teams: teamsRes.data ?? [],
          members: membersRes.data ?? [],
          payments: paymentsRes.data ?? [],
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
        await audit(
          admin,
          actor,
          body.shortlisted ? "team_shortlisted" : "team_shortlist_removed",
          "teams",
          id,
          { team_id: data.team_id },
        );
        return jsonResponse({ ok: true, team: data });
      }

      /* ---------------- coordinators ---------------- */
      case "coordinators_list": {
        const { data, error } = await admin
          .from("coordinators")
          .select(
            "id, user_id, email, full_name, phone, is_active, assigned_domains, created_at, last_login_at, deactivated_at",
          )
          .order("created_at", { ascending: false });
        if (error) return errorResponse("Could not load coordinators.", 500);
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
        if (password.length < 8)
          return errorResponse("Password must be at least 8 characters.", 422);

        const { data: created, error: createErr } =
          await admin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { role: "coordinator", full_name: fullName },
          });
        if (createErr || !created.user) {
          return errorResponse(
            createErr?.message ?? "Could not create coordinator account.",
            400,
          );
        }
        const { data: row, error: rowErr } = await admin
          .from("coordinators")
          .insert({
            user_id: created.user.id,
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
          // roll back the auth user so no orphan account remains
          await admin.auth.admin.deleteUser(created.user.id);
          return errorResponse("Could not save coordinator.", 500);
        }
        await audit(
          admin,
          actor,
          "coordinator_created",
          "coordinators",
          row.id,
          { email },
        );
        return jsonResponse({ ok: true, coordinator: row });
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
        const { data, error } = await admin
          .from("coordinators")
          .update(updates)
          .eq("id", id)
          .select(
            "id, user_id, email, full_name, phone, is_active, assigned_domains, created_at, deactivated_at",
          )
          .single();
        if (error) return errorResponse("Could not update coordinator.", 500);
        await audit(
          admin,
          actor,
          "coordinator_updated",
          "coordinators",
          id,
          updates,
        );
        return jsonResponse({ ok: true, coordinator: data });
      }

      case "coordinator_reset": {
        const id = s(body.id);
        const password = s(body.password);
        if (!id) return errorResponse("id is required.", 400);
        if (password.length < 8)
          return errorResponse("Password must be at least 8 characters.", 422);
        const { data: row } = await admin
          .from("coordinators")
          .select("user_id")
          .eq("id", id)
          .maybeSingle();
        if (!row?.user_id)
          return errorResponse("Coordinator account not found.", 404);
        const { error } = await admin.auth.admin.updateUserById(row.user_id, {
          password,
        });
        if (error) return errorResponse("Could not reset password.", 500);
        await audit(
          admin,
          actor,
          "coordinator_password_reset",
          "coordinators",
          id,
        );
        return jsonResponse({ ok: true });
      }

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
            .select("*, coordinators ( id, full_name, email )")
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
        const { data, error } = await admin
          .from("audit_log")
          .select(
            "id, actor_email, actor_role, action, entity, entity_id, details, created_at",
          )
          .order("created_at", { ascending: false })
          .limit(100);
        if (error) return errorResponse("Could not load audit log.", 500);
        return jsonResponse({ ok: true, entries: data ?? [] });
      }

      default:
        return errorResponse(`Unknown action: ${action}`, 400);
    }
  } catch (err) {
    console.error("admin-api error", err);
    return errorResponse("Unexpected server error.", 500);
  }
});
