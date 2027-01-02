// UDBHAV 2K27 — public-content Edge Function
// Read-only endpoint for the public website:
//   - homepage feature slot resolution (Sample PPT / Tasks / none)
//   - public Sample PPT page (published, in date range, and only while an
//     admin shows it on the home page)
//   - public Tasks page (approved/published + in date range)
//   - which optional buttons the home page shows below Register Now
//   - Hackathon Task Board, only while an admin shows it on the home page
//   - the published Privacy Policy text
//   - the invite links of the two WhatsApp groups
//   - whether Round 2 payments are open
// Uses the service role internally so only approved, currently-active content
// is ever returned. Files are sent by this function itself, never as a storage
// link: a link would keep working after the content is hidden, and would show
// the storage path.

import { fileResponse } from "../_shared/cors.ts";
import { todayInIndia } from "../_shared/db.ts";
import {
  errorResponse,
  handleOptions,
  jsonResponse,
  serviceClient,
} from "../_shared/auth.ts";
import { monitored } from "../_shared/events.ts";
import { homeButtons } from "../_shared/homeButtons.ts";
import { readPrivacyPolicy } from "../_shared/privacyPolicy.ts";
import { publicTaskBoard } from "../_shared/teamTasks.ts";
import { readWhatsAppLinks } from "../_shared/whatsappLinks.ts";
import { round2PaymentsOpen } from "../_shared/round2Settings.ts";

const PPT_BUCKET = "sample-ppt";
const TASK_BUCKET = "task-attachments";

const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

async function sendFile(
  admin: ReturnType<typeof serviceClient>,
  bucket: string,
  path: string,
): Promise<Response> {
  const { data, error } = await admin.storage.from(bucket).download(path);
  if (error || !data)
    return errorResponse("Could not open the file. Please try again.", 500);
  return fileResponse(data.stream());
}

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const action = s(body.action) || "feature";

  const admin = serviceClient();
  const nowIso = new Date().toISOString();
  const today = todayInIndia();

  const getActivePpt = async () => {
    const { data } = await admin
      .from("sample_ppt")
      .select(
        "id, title, description, file_name, file_mime, file_size, publish_start, publish_end, created_at",
      )
      .eq("status", "published")
      .order("created_at", { ascending: false });
    const active = (data ?? []).find(
      (p) =>
        (!p.publish_start || p.publish_start <= nowIso) &&
        (!p.publish_end || p.publish_end >= nowIso),
    );
    return active ?? null;
  };

  // The switch closes the page and the download too, not just the button.
  const getPublicPpt = async () =>
    (await homeButtons(admin)).samplePpt ? await getActivePpt() : null;

  const getActiveTasks = async () => {
    const { data } = await admin
      .from("tasks")
      .select(
        "id, task_code, title, description, category, instructions, priority, start_date, end_date, attachment_name, attachment_path, created_at",
      )
      .in("status", ["approved", "published"])
      .order("created_at", { ascending: false });
    return (data ?? []).filter(
      (t) =>
        (!t.start_date || t.start_date <= today) &&
        (!t.end_date || t.end_date >= today),
    );
  };

  try {
    if (action === "home_buttons")
      return jsonResponse({ ok: true, ...(await homeButtons(admin)) });
    if (action === "task_board") return await publicTaskBoard(admin);
    if (action === "privacy_policy") return await readPrivacyPolicy(admin);
    if (action === "round2_status")
      return jsonResponse({ ok: true, open: await round2PaymentsOpen(admin) });
    if (action === "whatsapp_links") return await readWhatsAppLinks(admin);

    if (action === "feature") {
      const { data: cfg } = await admin
        .from("homepage_feature")
        .select("selected_feature, fallback_to_other")
        .eq("id", 1)
        .maybeSingle();
      const selected = (cfg?.selected_feature ?? "none") as
        "sample_ppt" | "tasks" | "none";
      const fallback = Boolean(cfg?.fallback_to_other ?? true);
      const [ppt, tasks, buttons] = await Promise.all([
        getActivePpt(),
        getActiveTasks(),
        homeButtons(admin),
      ]);
      // The Sample PPT switch hides its button everywhere, this slot included.
      const pptShown = Boolean(ppt) && buttons.samplePpt;
      const available = { sample_ppt: Boolean(ppt), tasks: tasks.length > 0 };
      let resolved: "sample_ppt" | "tasks" | "none" = "none";
      if (selected === "sample_ppt") {
        if (pptShown) resolved = "sample_ppt";
        else if (fallback && available.tasks) resolved = "tasks";
      } else if (selected === "tasks") {
        if (available.tasks) resolved = "tasks";
        else if (fallback && pptShown) resolved = "sample_ppt";
      }
      return jsonResponse({ ok: true, selected, resolved, available });
    }

    if (action === "ppt") {
      const ppt = await getPublicPpt();
      if (!ppt) return jsonResponse({ ok: true, ppt: null });
      return jsonResponse({
        ok: true,
        ppt: {
          id: ppt.id,
          title: ppt.title,
          description: ppt.description,
          fileName: ppt.file_name,
          fileType: ppt.file_mime,
          fileSize: ppt.file_size,
          publishStart: ppt.publish_start,
          publishEnd: ppt.publish_end,
        },
      });
    }

    if (action === "ppt_download") {
      const id = s(body.id);
      const ppt = await getPublicPpt();
      if (!ppt || (id && ppt.id !== id)) {
        return errorResponse("Sample PPT is not available.", 404);
      }
      const { data: row } = await admin
        .from("sample_ppt")
        .select("file_path")
        .eq("id", ppt.id)
        .maybeSingle();
      if (!row) return errorResponse("Sample PPT is not available.", 404);
      return await sendFile(admin, PPT_BUCKET, row.file_path);
    }

    if (action === "tasks") {
      const tasks = await getActiveTasks();
      return jsonResponse({
        ok: true,
        tasks: tasks.map((t) => ({
          id: t.id,
          taskCode: t.task_code,
          title: t.title,
          description: t.description,
          category: t.category,
          instructions: t.instructions,
          priority: t.priority,
          startDate: t.start_date,
          endDate: t.end_date,
          hasAttachment: Boolean(t.attachment_path),
          attachmentName: t.attachment_name,
        })),
      });
    }

    if (action === "task_attachment_download") {
      const id = s(body.id);
      if (!id) return errorResponse("id is required.", 400);
      const active = await getActiveTasks();
      const task = active.find((t) => t.id === id);
      if (!task || !task.attachment_path) {
        return errorResponse("Attachment is not available.", 404);
      }
      return await sendFile(admin, TASK_BUCKET, task.attachment_path);
    }

    return errorResponse(`Unknown action: ${action}`, 400);
  } catch (err) {
    console.error("public-content error", err);
    return errorResponse("Unexpected server error.", 500);
  }
}

Deno.serve(monitored("public-content", handle));
