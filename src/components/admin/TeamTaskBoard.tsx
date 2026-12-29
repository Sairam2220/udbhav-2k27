import {
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Plus, RefreshCw } from "lucide-react";
import {
  AdminCard,
  Alert,
  ConfirmDialog,
  Drawer,
  EmptyState,
  StatCard,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { AuditTimeline } from "@/components/admin/AuditTimeline";
import { Pager, usePager } from "@/components/admin/Pager";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useLoad } from "@/hooks/useLoad";
import {
  formatDateTime,
  type TeamTaskApi,
  type TeamTaskFields,
  type TeamTaskRow,
  type TeamTaskTeam,
} from "@/lib/adminApi";
import { domainName, domainOptions } from "@/lib/adminLabels";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TeamTaskStatus,
} from "@/lib/taskBoard";

type Panel =
  { kind: "add" } | { kind: "edit" | "details"; task: TeamTaskRow } | null;

/**
 * The Hackathon Task Board workspace, shared by the Lab Lead / Tech Lead (who
 * adds tasks for teams in their domains) and the Admin (who monitors them all).
 */
export function TeamTaskBoard({
  api,
  canAdd,
  header,
}: {
  api: TeamTaskApi;
  canAdd: boolean;
  /** Shown above the board: the admin's visibility setting. */
  header?: (visible: boolean, reload: () => void) => ReactNode;
}) {
  const { data, error, loading, reload } = useLoad(api.teamTasksList);
  useAutoRefresh(() => void reload(), 60_000);
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TeamTaskRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const tasks = useMemo(() => data?.tasks ?? [], [data]);
  const count = (s: TeamTaskStatus) =>
    tasks.filter((t) => t.status === s).length;
  const working = new Set(
    tasks.filter((t) => t.status === "in_progress").map((t) => t.team.id),
  ).size;
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    // The server sends the latest updated task first.
    return tasks.filter(
      (t) =>
        (!domain || t.team.domain_id === domain) &&
        (!status || t.status === status) &&
        (!priority || t.priority === priority) &&
        (!q ||
          t.team.team_name.toLowerCase().includes(q) ||
          t.team.team_id.toLowerCase().includes(q)),
    );
  }, [tasks, search, domain, status, priority]);
  const { pageRows, pager } = usePager(rows);
  const filtered = Boolean(search.trim() || domain || status || priority);

  const saved = (text: string) => {
    setMessage({ tone: "success", text });
    void reload();
  };
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    const res = await api.teamTaskDelete(deleting.id);
    setBusy(false);
    setDeleting(null);
    if (res.ok) saved(`Task deleted: ${deleting.title}.`);
    else
      setMessage({
        tone: "error",
        text: res.errors[0] ?? "Could not delete the task.",
      });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-slate-300">
          {data
            ? data.visible
              ? "The board is public. Every change you save appears on the website at once."
              : "The board is hidden from the public. Everything you save is kept here."
            : null}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void reload()}
            disabled={loading}
            className={secondaryButtonClass}
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
          {canAdd ? (
            <button
              type="button"
              onClick={() => setPanel({ kind: "add" })}
              disabled={!data}
              className={primaryButtonClass}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add New Task
            </button>
          ) : null}
        </div>
      </div>
      {data ? header?.(data.visible, () => void reload()) : null}
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      {data ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Total Team Tasks" value={String(tasks.length)} />
          <StatCard label="Not Started" value={String(count("not_started"))} />
          <StatCard label="In Progress" value={String(count("in_progress"))} />
          <StatCard
            label="Completed"
            value={String(count("completed"))}
            tone="good"
          />
          <StatCard
            label="Blocked"
            value={String(count("blocked"))}
            tone={count("blocked") ? "problem" : "default"}
          />
          <StatCard
            label="Total Teams Working"
            value={String(working)}
            hint="With a task in progress"
          />
        </div>
      ) : null}

      <AdminCard>
        <div className="mb-2 grid gap-3 sm:grid-cols-3 lg:grid-cols-[1fr_14rem_10rem_10rem]">
          <div className="sm:col-span-3 lg:col-span-1">
            <label htmlFor="board-search" className={adminLabelClass}>
              Search
            </label>
            <input
              id="board-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Team name or Team ID"
              className={adminInputClass}
            />
          </div>
          <Select
            id="board-domain"
            label="Domain"
            value={domain}
            onChange={setDomain}
            options={domainOptions(tasks.map((t) => t.team.domain_id)).map(
              (d) => [d.id, d.name],
            )}
          />
          <Select
            id="board-status"
            label="Status"
            value={status}
            onChange={setStatus}
            options={Object.entries(TASK_STATUSES)}
          />
          <Select
            id="board-priority"
            label="Priority"
            value={priority}
            onChange={setPriority}
            options={Object.entries(TASK_PRIORITIES)}
          />
        </div>

        {!data ? (
          loading ? (
            <EmptyState>Loading the tasks…</EmptyState>
          ) : null
        ) : rows.length === 0 ? (
          <div className="pt-3">
            <EmptyState>
              {filtered
                ? "No tasks match."
                : canAdd
                  ? "No team tasks yet. Add the first one with Add New Task."
                  : "No team tasks yet. The Lab Lead / Tech Lead adds them."}
            </EmptyState>
          </div>
        ) : (
          <ul className="divide-y divide-slate-800">
            {pageRows.map((task) => (
              <li key={task.id} className="py-5 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold break-words text-white">
                      {task.title}
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-300">
                      {task.team.team_name}{" "}
                      <span className="text-slate-400">
                        {task.team.team_id} · {domainName(task.team.domain_id)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Priority value={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </div>
                <dl className="mt-3 grid gap-x-8 gap-y-3 text-sm md:grid-cols-2">
                  <Work label="Work assigned" text={task.work_assigned} clamp />
                  <Work
                    label="Work completed"
                    text={task.work_completed}
                    clamp
                  />
                </dl>
                {updating === task.id ? (
                  <ProgressForm
                    api={api}
                    task={task}
                    onCancel={() => setUpdating(null)}
                    onSaved={() => {
                      setUpdating(null);
                      saved(`Progress updated: ${task.team.team_name}.`);
                    }}
                  />
                ) : (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-400">
                      Updated {formatDateTime(task.updated_at)}
                      {task.updated_by_email
                        ? ` by ${task.updated_by_email}`
                        : ""}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          [
                            "Update Progress",
                            () => {
                              setMessage(null);
                              setUpdating(task.id);
                            },
                          ],
                          [
                            "View Details",
                            () => setPanel({ kind: "details", task }),
                          ],
                          ["Edit", () => setPanel({ kind: "edit", task })],
                          ["Delete", () => setDeleting(task)],
                        ] as const
                      ).map(([label, run]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={run}
                          aria-label={`${label}: ${task.title}, ${task.team.team_id}`}
                          className={secondaryButtonClass}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <Pager {...pager} />
      </AdminCard>

      {panel ? (
        <Drawer
          title={
            panel.kind === "add"
              ? "Add New Task"
              : panel.kind === "edit"
                ? "Edit Task"
                : panel.task.title
          }
          subtitle={
            panel.kind === "add"
              ? undefined
              : `${panel.task.team.team_name} · ${panel.task.team.team_id}`
          }
          onClose={() => setPanel(null)}
        >
          {panel.kind === "details" ? (
            <Details
              api={api}
              task={panel.task}
              onEdit={() => setPanel({ kind: "edit", task: panel.task })}
            />
          ) : (
            <TaskForm
              api={api}
              task={panel.kind === "edit" ? panel.task : null}
              teams={data?.teams ?? []}
              onSaved={(text, close) => {
                saved(text);
                if (close) setPanel(null);
              }}
            />
          )}
        </Drawer>
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this task?"
        message={
          deleting
            ? `"${deleting.title}" for ${deleting.team.team_name} (${deleting.team.team_id}) is removed here and from the public board. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete task"
        busy={busy}
        onConfirm={() => void remove()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  options,
  all = "All",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
  /** Text of the empty choice; null when a choice is required. */
  all?: string | null;
}) {
  return (
    <div>
      <label htmlFor={id} className={adminLabelClass}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={adminInputClass}
      >
        {all === null ? null : <option value="">{all}</option>}
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

function Priority({ value }: { value: TaskPriority }) {
  const color = {
    low: "text-slate-400",
    medium: "text-slate-300",
    high: "text-amber-200",
    urgent: "font-semibold text-rose-300",
  }[value];
  return (
    <span className={`text-xs ${color}`}>
      {TASK_PRIORITIES[value]} priority
    </span>
  );
}

function Work({
  label,
  text,
  clamp = false,
}: {
  label: string;
  text: string;
  clamp?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd
        className={`mt-0.5 break-words whitespace-pre-line ${text ? "text-slate-100" : "text-slate-500"} ${clamp ? "line-clamp-3" : ""}`}
      >
        {text || "Nothing recorded yet"}
      </dd>
    </div>
  );
}

function TextArea({
  id,
  label,
  value,
  onChange,
  rows = 3,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={adminLabelClass}>
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        maxLength={2000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={adminInputClass}
      />
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

/** Status, priority and progress, changed in place without leaving the list. */
function ProgressForm({
  api,
  task,
  onCancel,
  onSaved,
}: {
  api: TeamTaskApi;
  task: TeamTaskRow;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<string>(task.status);
  const [priority, setPriority] = useState<string>(task.priority);
  const [done, setDone] = useState(task.work_completed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await api.teamTaskSave({
      id: task.id,
      status: status as TeamTaskStatus,
      priority: priority as TaskPriority,
      workCompleted: done,
    });
    setBusy(false);
    if (res.ok) onSaved();
    else setError(res.errors[0] ?? "Could not save the progress.");
  };
  return (
    <form
      onSubmit={(e) => void submit(e)}
      aria-label={`Update progress: ${task.title}`}
      className="mt-4 space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-4"
    >
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          id={`status-${task.id}`}
          label="Current status"
          value={status}
          onChange={setStatus}
          options={Object.entries(TASK_STATUSES)}
          all={null}
        />
        <Select
          id={`priority-${task.id}`}
          label="Priority"
          value={priority}
          onChange={setPriority}
          options={Object.entries(TASK_PRIORITIES)}
          all={null}
        />
      </div>
      <TextArea
        id={`done-${task.id}`}
        label="Work completed / progress details"
        value={done}
        onChange={setDone}
      />
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={primaryButtonClass}>
          {busy ? "Saving…" : "Save progress"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className={secondaryButtonClass}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

const teamLabel = (t: TeamTaskTeam) => `${t.team_id} · ${t.team_name}`;
const EMPTY: Required<TeamTaskFields> = {
  title: "",
  description: "",
  workAssigned: "",
  workCompleted: "",
  status: "not_started",
  priority: "medium",
  internalRemarks: "",
};

function TaskForm({
  api,
  task,
  teams,
  onSaved,
}: {
  api: TeamTaskApi;
  task: TeamTaskRow | null;
  teams: TeamTaskTeam[];
  onSaved: (message: string, close: boolean) => void;
}) {
  const [picked, setPicked] = useState("");
  const team = task?.team ?? teams.find((t) => teamLabel(t) === picked);
  const original = useRef<Required<TeamTaskFields>>(
    task
      ? {
          title: task.title,
          description: task.description,
          workAssigned: task.work_assigned,
          workCompleted: task.work_completed,
          status: task.status,
          priority: task.priority,
          internalRemarks: task.internal_remarks,
        }
      : EMPTY,
  );
  const [values, setValues] = useState(original.current);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const set = (key: keyof TeamTaskFields) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }));

  const save = async (close: boolean) => {
    const fail = (text: string) => setMessage({ tone: "error", text });
    if (!team) return fail("Choose a team from the list.");
    if (values.title.trim().length < 2) return fail("Enter a task title.");
    // An edit sends only what changed here, so it never undoes newer progress.
    const fields = task
      ? Object.fromEntries(
          Object.entries(values).filter(
            ([key, value]) =>
              value !== original.current[key as keyof TeamTaskFields],
          ),
        )
      : values;
    setBusy(true);
    const res = await api.teamTaskSave({
      ...fields,
      ...(task ? { id: task.id } : { teamId: team.id }),
    });
    setBusy(false);
    if (!res.ok) return fail(res.errors[0] ?? "Could not save the task.");
    const text = `${task ? "Task updated" : "Task added"} for ${team.team_name}: ${values.title.trim()}.`;
    onSaved(text, close);
    if (!close) {
      setMessage({ tone: "success", text });
      setValues(EMPTY);
      titleInput.current?.focus();
    }
  };

  if (!task && teams.length === 0)
    return (
      <EmptyState>
        There is no confirmed team in your domains yet. A team can be picked
        here once its registration is confirmed.
      </EmptyState>
    );
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save(true);
      }}
      className="mx-auto max-w-3xl space-y-5"
    >
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      {task ? null : (
        <div>
          <label htmlFor="task-team" className={adminLabelClass}>
            Team
          </label>
          <input
            id="task-team"
            list="task-teams"
            autoComplete="off"
            value={picked}
            onChange={(e) => setPicked(e.target.value)}
            placeholder="Type a team name or Team ID, then choose"
            className={adminInputClass}
          />
          <datalist id="task-teams">
            {teams.map((t) => (
              <option key={t.id} value={teamLabel(t)}>
                {domainName(t.domain_id)}
              </option>
            ))}
          </datalist>
        </div>
      )}
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        {[
          ["Team Name", team?.team_name],
          ["Team ID", team?.team_id],
          ["Domain", team && domainName(team.domain_id)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-400">{label}</dt>
            <dd
              className={`mt-0.5 font-medium ${value ? "text-white" : "text-slate-500"}`}
            >
              {value ?? "Filled in from the team"}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <label htmlFor="task-title" className={adminLabelClass}>
          Task title
        </label>
        <input
          id="task-title"
          ref={titleInput}
          maxLength={150}
          value={values.title}
          onChange={(e) => set("title")(e.target.value)}
          className={adminInputClass}
        />
      </div>
      <TextArea
        id="task-description"
        label="Task description"
        value={values.description}
        onChange={set("description")}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <TextArea
          id="task-assigned"
          label="Work assigned"
          value={values.workAssigned}
          onChange={set("workAssigned")}
        />
        <TextArea
          id="task-completed"
          label="Work completed / progress details"
          value={values.workCompleted}
          onChange={set("workCompleted")}
        />
        <Select
          id="task-status"
          label="Current status"
          value={values.status}
          onChange={set("status")}
          options={Object.entries(TASK_STATUSES)}
          all={null}
        />
        <Select
          id="task-priority"
          label="Priority"
          value={values.priority}
          onChange={set("priority")}
          options={Object.entries(TASK_PRIORITIES)}
          all={null}
        />
      </div>
      <TextArea
        id="task-remarks"
        label="Internal remarks (optional)"
        rows={2}
        value={values.internalRemarks}
        onChange={set("internalRemarks")}
        hint="Only leads and admins see this. Everything else can appear on the public board, so leave out phone numbers and emails."
      />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={primaryButtonClass}>
          {busy ? "Saving…" : "Save task"}
        </button>
        {task ? null : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(false)}
            className={secondaryButtonClass}
          >
            Save and add another
          </button>
        )}
      </div>
    </form>
  );
}

function Details({
  api,
  task,
  onEdit,
}: {
  api: TeamTaskApi;
  task: TeamTaskRow;
  onEdit: () => void;
}) {
  const { data, error } = useLoad(() => api.teamTaskHistory(task.id), task.id);
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-6 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={task.status} />
          <Priority value={task.priority} />
          <span className="text-slate-300">
            {domainName(task.team.domain_id)}
          </span>
          <button
            type="button"
            onClick={onEdit}
            className={`${secondaryButtonClass} ml-auto`}
          >
            Edit
          </button>
        </div>
        <dl className="space-y-5">
          <Work label="Task description" text={task.description} />
          <Work label="Work assigned" text={task.work_assigned} />
          <Work
            label="Work completed / progress details"
            text={task.work_completed}
          />
          <Work
            label="Internal remarks (never public)"
            text={task.internal_remarks}
          />
        </dl>
        <p className="border-t border-slate-800 pt-4 text-slate-400">
          Created {formatDateTime(task.created_at)} by{" "}
          {task.created_by_email ?? "a removed account"}
          <br />
          Last updated {formatDateTime(task.updated_at)} by{" "}
          {task.updated_by_email ?? "a removed account"}
        </p>
      </div>
      <section>
        <h3 className="mb-3 font-display text-base font-semibold text-white">
          Activity
        </h3>
        {error ? (
          <Alert tone="error">{error}</Alert>
        ) : data ? (
          <AuditTimeline entries={data.entries} />
        ) : (
          <EmptyState>Loading the activity…</EmptyState>
        )}
      </section>
    </div>
  );
}
