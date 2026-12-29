// UDBHAV 2K27 — Hackathon Task Board: what each team is working on.
// Shared by coordinator-api (the lead's assigned domains) and admin-api (every
// domain). A saved task is final; there is no approval step. Whether the public
// sees the board is one switch, homepage_feature.task_board_visible.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, jsonResponse } from "./cors.ts";
import { fetchAll } from "./db.ts";
import { homeButtons } from "./homeButtons.ts";

const STATUSES = ["not_started", "in_progress", "completed", "blocked"];
const PRIORITIES = ["low", "medium", "high", "urgent"];
const TEAM = "team:teams!inner(id, team_id, team_name, domain_id)";
/** The only task columns the public ever receives. */
const PUBLIC_COLUMNS = `id, title, description, work_assigned, work_completed, status, priority, updated_at, ${TEAM}`;
const STAFF_COLUMNS = `${PUBLIC_COLUMNS}, internal_remarks, created_by_email, updated_by_email, created_at`;

/** Text fields: request name → column, label and longest length. */
const TEXT_FIELDS = [
  ["title", "title", "Task title", 150],
  ["description", "description", "Task description", 2000],
  ["workAssigned", "work_assigned", "Work assigned", 2000],
  ["workCompleted", "work_completed", "Work completed", 2000],
  ["internalRemarks", "internal_remarks", "Internal remarks", 2000],
] as const;

interface TaskRow {
  id: string;
  title: string;
  description: string;
  work_assigned: string;
  work_completed: string;
  status: string;
  priority: string;
  updated_at: string;
  team: { id: string; team_id: string; team_name: string; domain_id: string };
  [key: string]: unknown;
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

const loadTasks = (
  admin: SupabaseClient,
  columns: string,
  domains: string[] | null,
) =>
  fetchAll<TaskRow>((from, to) => {
    let query = admin.from("team_tasks").select(columns);
    if (domains) query = query.in("team.domain_id", domains);
    return (
      query
        .order("updated_at", { ascending: false })
        .order("id")
        // deno-lint-ignore no-explicit-any
        .range(from, to) as any
    );
  });

/** The public board. Refused, with no task data, while an admin hides it. */
export async function publicTaskBoard(
  admin: SupabaseClient,
): Promise<Response> {
  const hidden = () =>
    errorResponse("The Hackathon Task Board is not open right now.", 403);
  if (!(await homeButtons(admin)).taskBoard) return hidden();
  const { data, error } = await loadTasks(admin, PUBLIC_COLUMNS, null);
  if (error) return errorResponse("Could not load the task board.", 500);
  return jsonResponse({
    ok: true,
    tasks: data.map((t) => ({
      id: t.id,
      teamName: t.team.team_name,
      teamId: t.team.team_id,
      domainId: t.team.domain_id,
      title: t.title,
      description: t.description,
      workAssigned: t.work_assigned,
      workCompleted: t.work_completed,
      status: t.status,
      priority: t.priority,
      updatedAt: t.updated_at,
    })),
  });
}

/**
 * Handle team_tasks_list, team_task_save, team_task_delete and
 * team_task_history. `domains` limits which teams the caller may touch; null
 * means all of them.
 */
export async function handleTeamTaskAction(
  admin: SupabaseClient,
  actor: Actor,
  domains: string[] | null,
  body: Record<string, unknown>,
): Promise<Response> {
  const action = text(body.action);
  const allowed = (domainId: string) => !domains || domains.includes(domainId);

  if (action === "team_tasks_list") {
    const [tasks, teams, buttons] = await Promise.all([
      loadTasks(admin, STAFF_COLUMNS, domains),
      // Teams a lead can pick. Admins do not create tasks.
      domains
        ? fetchAll<TaskRow["team"]>((from, to) =>
            admin
              .from("teams")
              .select("id, team_id, team_name, domain_id")
              .in("domain_id", domains)
              .eq("registration_status", "confirmed")
              .order("team_id")
              .range(from, to),
          )
        : { data: [], error: null },
      homeButtons(admin),
    ]);
    if (tasks.error || teams.error)
      return errorResponse("Could not load the team tasks.", 500);
    return jsonResponse({
      ok: true,
      tasks: tasks.data,
      teams: teams.data,
      visible: buttons.taskBoard,
    });
  }

  const id = text(body.id);
  let current: TaskRow | null = null;
  if (id) {
    const { data, error } = await admin
      .from("team_tasks")
      .select(STAFF_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    const row = data as unknown as TaskRow | null;
    // The same answer for a task that does not exist and one in another domain.
    if (error || !row || !allowed(row.team.domain_id))
      return errorResponse("Task not found. It may have been deleted.", 404);
    current = row;
  }

  if (action === "team_task_save") {
    const values: Record<string, unknown> = {};
    // Only the fields that were sent change, so a quick progress update cannot
    // undo someone else's edit of the description.
    for (const [key, column, label, max] of TEXT_FIELDS) {
      if (body[key] === undefined) continue;
      const value = text(body[key]);
      if (value.length > max)
        return errorResponse(`${label}: use at most ${max} characters.`, 422);
      values[column] = value;
    }
    if ((!current || "title" in values) && text(values.title).length < 2)
      return errorResponse("Enter a task title.", 422);
    for (const [key, options] of [
      ["status", STATUSES],
      ["priority", PRIORITIES],
    ] as const) {
      if (body[key] === undefined) continue;
      if (!options.includes(text(body[key])))
        return errorResponse(`Choose a valid ${key}.`, 422);
      values[key] = text(body[key]);
    }

    let team = current?.team;
    if (!current) {
      if (actor.role !== "lab_tech_lead")
        return errorResponse(
          "Tasks are added by the Lab Lead / Tech Lead.",
          403,
        );
      const { data, error } = await admin
        .from("teams")
        .select("id, team_id, team_name, domain_id, registration_status")
        .eq("id", text(body.teamId))
        .maybeSingle();
      if (error || !data || !allowed(data.domain_id))
        return errorResponse("Choose a team from your domains.", 404);
      if (data.registration_status !== "confirmed")
        return errorResponse("This team is not confirmed yet.", 409);
      team = data;
      Object.assign(values, {
        team_ref: data.id,
        created_by: actor.id,
        created_by_email: actor.email,
      });
    }
    const changed = Object.keys(values).filter(
      (column) => !current || values[column] !== current[column],
    );
    if (current && changed.length === 0)
      return jsonResponse({ ok: true, task: current });

    Object.assign(values, {
      updated_by: actor.id,
      updated_by_email: actor.email,
    });
    const table = admin.from("team_tasks");
    const { data, error } = await (
      current ? table.update(values).eq("id", current.id) : table.insert(values)
    )
      .select(STAFF_COLUMNS)
      .maybeSingle();
    if (error) return errorResponse("Could not save the task.", 500);
    if (!data)
      return errorResponse("Task not found. It may have been deleted.", 404);
    const saved = data as unknown as TaskRow;

    // Remarks are internal: the history only says that they changed.
    const logged = changed.filter((column) =>
      [
        "title",
        "description",
        "work_assigned",
        "work_completed",
        "status",
        "priority",
      ].includes(column),
    );
    const pick = (row: TaskRow) =>
      Object.fromEntries(logged.map((column) => [column, row[column]]));
    await writeAudit(
      admin,
      actor,
      current ? "team_task_updated" : "team_task_created",
      "team_tasks",
      saved.id,
      {
        teamRef: team!.id,
        details: {
          team_id: team!.team_id,
          task: saved.title,
          ...(changed.includes("internal_remarks")
            ? { remarks_changed: true }
            : {}),
        },
        previous: current && pick(current),
        next: pick(saved),
      },
    );
    return jsonResponse({ ok: true, task: saved });
  }

  if (!current) return errorResponse("Task not found.", 404);

  if (action === "team_task_delete") {
    const { data, error } = await admin
      .from("team_tasks")
      .delete()
      .eq("id", current.id)
      .select("id");
    if (error) return errorResponse("Could not delete the task.", 500);
    if (data.length)
      await writeAudit(
        admin,
        actor,
        "team_task_deleted",
        "team_tasks",
        current.id,
        {
          teamRef: current.team.id,
          details: { team_id: current.team.team_id, task: current.title },
          previous: {
            title: current.title,
            work_assigned: current.work_assigned,
            work_completed: current.work_completed,
            status: current.status,
          },
        },
      );
    return jsonResponse({ ok: true });
  }

  if (action === "team_task_history") {
    const { data, error } = await admin
      .from("audit_log")
      .select(
        "id, actor_email, actor_role, action, entity, entity_id, previous_value, new_value, details, created_at",
      )
      .eq("entity", "team_tasks")
      .eq("entity_id", current.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) return errorResponse("Could not load the history.", 500);
    return jsonResponse({ ok: true, entries: data });
  }
  return errorResponse("Unknown action.", 400);
}
