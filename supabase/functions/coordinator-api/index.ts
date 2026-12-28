// UDBHAV 2K27 — coordinator-api Edge Function
// Restricted gateway for the /task_adder interface. Verifies the caller's
// Supabase Auth JWT and confirms an ACTIVE coordinators row before doing any
// work. Coordinators can only submit and manage their OWN pending tasks.
// They can view (never change) teams in the domains an admin assigned to them.
// They cannot approve, publish, read other coordinators' tasks, or touch
// anything outside their own rows.
//
// Actions (POST JSON, { action }):
//   me              — profile + summary counts
//   teams_list      — teams in the caller's admin-assigned domains (read-only)
//   tasks_list      — only the caller's own tasks
//   task_create     — submit a new task (status = pending)
//   task_update     — edit one of the caller's own PENDING tasks
//   task_withdraw   — withdraw one of the caller's own PENDING tasks
//   attachment_url  — short-lived signed URL for an attachment on own task

import { fetchAll } from "../_shared/db.ts";
import {
  errorResponse,
  forbidden,
  handleOptions,
  jsonResponse,
  requireCoordinator,
  serviceClient,
} from "../_shared/auth.ts";

const TASK_BUCKET = "task-attachments";
const MAX_TASK_BYTES = 15 * 1024 * 1024;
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
function dateOrNull(v: unknown): string | null {
  const str = s(v);
  if (!str) return null;
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

async function uploadAttachment(
  admin: ReturnType<typeof serviceClient>,
  fileName: string,
  fileMime: string,
  fileBase64: string,
): Promise<
  { ok: true; fields: Record<string, unknown> } | { ok: false; message: string }
> {
  if (
    !TASK_TYPES.includes(fileMime) &&
    !/\.(pdf|png|jpe?g|webp|docx|xlsx|pptx?|txt)$/i.test(fileName)
  ) {
    return { ok: false, message: "Unsupported attachment type." };
  }
  let bytes: Uint8Array;
  try {
    bytes = b64ToBytes(fileBase64);
  } catch {
    return { ok: false, message: "Invalid attachment data." };
  }
  if (bytes.byteLength === 0)
    return { ok: false, message: "Empty attachment." };
  if (bytes.byteLength > MAX_TASK_BYTES)
    return { ok: false, message: "Attachment must be 15 MB or smaller." };
  const ext = safeExt(fileName, "bin");
  const path = `tasks/${new Date().toISOString().slice(0, 10)}/${randomId()}.${ext}`;
  const { error } = await admin.storage.from(TASK_BUCKET).upload(path, bytes, {
    contentType: fileMime || "application/octet-stream",
    upsert: false,
  });
  if (error) return { ok: false, message: "Could not store attachment." };
  return {
    ok: true,
    fields: {
      attachment_path: path,
      attachment_name: fileName,
      attachment_mime: fileMime || "application/octet-stream",
      attachment_size: bytes.byteLength,
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const admin = serviceClient();
  let coord: Awaited<ReturnType<typeof requireCoordinator>>;
  try {
    coord = await requireCoordinator(req, admin);
  } catch (err) {
    console.error("coordinator-api auth error", err);
    return errorResponse("Could not verify coordinator access.", 500);
  }
  if (!coord) return forbidden("Coordinator access required.");

  // Best-effort last_login_at update.
  await admin
    .from("coordinators")
    .update({ last_login_at: new Date().toISOString() })
    .eq("id", coord.id);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }
  const action = s(body.action);

  try {
    switch (action) {
      case "me": {
        const { data, error } = await admin
          .from("coordinators")
          .select(
            "id, email, full_name, phone, is_active, assigned_domains, created_at",
          )
          .eq("id", coord.id)
          .single();
        if (error) return errorResponse("Could not load profile.", 500);
        const { data: tasks } = await admin
          .from("tasks")
          .select("id, status")
          .eq("coordinator_id", coord.id);
        const list = tasks ?? [];
        return jsonResponse({
          ok: true,
          coordinator: data,
          counts: {
            total: list.length,
            pending: list.filter((t) => t.status === "pending").length,
            approved: list.filter(
              (t) => t.status === "approved" || t.status === "published",
            ).length,
            rejected: list.filter((t) => t.status === "rejected").length,
            withdrawn: list.filter((t) => t.status === "withdrawn").length,
          },
        });
      }

      case "teams_list": {
        // Read-only view of teams in the caller's assigned domains. Contact
        // details, registration numbers and payment data are not included.
        const { data: me, error: meErr } = await admin
          .from("coordinators")
          .select("assigned_domains")
          .eq("id", coord.id)
          .single();
        if (meErr) return errorResponse("Could not load your domains.", 500);
        const domains: string[] = me.assigned_domains ?? [];
        if (domains.length === 0) return jsonResponse({ ok: true, teams: [] });
        const { data, error } = await fetchAll((from, to) =>
          admin
            .from("teams")
            .select(
              "id, team_id, team_name, team_size, domain_id, problem_statement_id, registration_status, created_at, team_members(member_number, full_name, year_of_study, branch, college_type, college_name)",
            )
            .in("domain_id", domains)
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, to),
        );
        if (error) return errorResponse("Could not load teams.", 500);
        return jsonResponse({ ok: true, teams: data ?? [] });
      }

      case "tasks_list": {
        const { data, error } = await admin
          .from("tasks")
          .select(
            "id, task_code, title, description, category, instructions, priority, start_date, end_date, status, rejection_reason, submitted_at, reviewed_at, attachment_name, attachment_path",
          )
          .eq("coordinator_id", coord.id)
          .order("submitted_at", { ascending: false });
        if (error) return errorResponse("Could not load tasks.", 500);
        return jsonResponse({
          ok: true,
          tasks: (data ?? []).map((t) => ({
            ...t,
            hasAttachment: Boolean(t.attachment_path),
            attachment_path: undefined, // never expose storage paths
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
        if (startDate && endDate && endDate < startDate) {
          return errorResponse("End date must be on/after start date.", 422);
        }
        const { data: codeData, error: codeErr } =
          await admin.rpc("next_task_code");
        if (codeErr || !codeData)
          return errorResponse("Could not allocate Task ID.", 500);
        const taskCode = String(codeData);

        let attachment: Record<string, unknown> = {};
        if (s(body.attachmentBase64)) {
          const up = await uploadAttachment(
            admin,
            s(body.attachmentName) || "attachment",
            s(body.attachmentMime),
            s(body.attachmentBase64),
          );
          if (!up.ok) return errorResponse(up.message, 422);
          attachment = up.fields;
        }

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
            status: "pending",
            source: "coordinator",
            coordinator_id: coord.id,
            submitted_by_email: coord.email,
            created_by: coord.userId,
          })
          .select("id, task_code, title, status")
          .single();
        if (error) return errorResponse("Could not submit task.", 500);
        await admin.from("task_history").insert({
          task_id: row.id,
          event: "submitted",
          actor_user_id: coord.userId,
          actor_email: coord.email,
          note: `Submitted by coordinator ${coord.fullName}`,
        });
        return jsonResponse({ ok: true, task: row });
      }

      case "task_update": {
        const id = s(body.id);
        if (!id) return errorResponse("id is required.", 400);
        // Ownership + status check (only own PENDING tasks are editable).
        const { data: existing } = await admin
          .from("tasks")
          .select("id, coordinator_id, status")
          .eq("id", id)
          .maybeSingle();
        if (!existing || existing.coordinator_id !== coord.id) {
          return errorResponse("Task not found.", 404);
        }
        if (existing.status !== "pending") {
          return errorResponse("Only pending tasks can be edited.", 409);
        }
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
        if (Object.keys(updates).length === 0)
          return errorResponse("Nothing to update.", 400);
        const { data, error } = await admin
          .from("tasks")
          .update(updates)
          .eq("id", id)
          .eq("coordinator_id", coord.id)
          .eq("status", "pending")
          .select("id, task_code, title, status")
          .single();
        if (error) return errorResponse("Could not update task.", 500);
        await admin.from("task_history").insert({
          task_id: id,
          event: "edited",
          actor_user_id: coord.userId,
          actor_email: coord.email,
          note: "Edited by coordinator",
        });
        return jsonResponse({ ok: true, task: data });
      }

      case "task_withdraw": {
        const id = s(body.id);
        if (!id) return errorResponse("id is required.", 400);
        const { data: existing } = await admin
          .from("tasks")
          .select("id, coordinator_id, status")
          .eq("id", id)
          .maybeSingle();
        if (!existing || existing.coordinator_id !== coord.id) {
          return errorResponse("Task not found.", 404);
        }
        if (existing.status !== "pending") {
          return errorResponse("Only pending tasks can be withdrawn.", 409);
        }
        const { error } = await admin
          .from("tasks")
          .update({ status: "withdrawn" })
          .eq("id", id)
          .eq("coordinator_id", coord.id)
          .eq("status", "pending");
        if (error) return errorResponse("Could not withdraw task.", 500);
        await admin.from("task_history").insert({
          task_id: id,
          event: "withdrawn",
          actor_user_id: coord.userId,
          actor_email: coord.email,
          note: "Withdrawn by coordinator",
        });
        return jsonResponse({ ok: true });
      }

      case "attachment_url": {
        const id = s(body.id);
        const { data: existing } = await admin
          .from("tasks")
          .select("coordinator_id, attachment_path, attachment_name")
          .eq("id", id)
          .maybeSingle();
        if (
          !existing ||
          existing.coordinator_id !== coord.id ||
          !existing.attachment_path
        ) {
          return errorResponse("Attachment not found.", 404);
        }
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

      default:
        return errorResponse(`Unknown action: ${action}`, 400);
    }
  } catch (err) {
    console.error("coordinator-api error", err);
    return errorResponse("Unexpected server error.", 500);
  }
});
