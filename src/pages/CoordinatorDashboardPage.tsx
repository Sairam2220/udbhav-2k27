import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  ClipboardList,
  Clock3,
  LoaderCircle,
  LogOut,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useCoordinatorAuth } from "@/hooks/useCoordinatorAuth";
import {
  Alert,
  ConfirmDialog,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";
import { CoordinatorTeams } from "@/components/admin/CoordinatorTeams";
import {
  coordinatorApi,
  fileToBase64,
  formatDateTime,
  type CoordinatorProfile,
  type CoordinatorTaskRow,
} from "@/lib/adminApi";

const CATEGORIES = [
  "General",
  "Technical",
  "Documentation",
  "Presentation",
  "Logistics",
  "Review",
  "Mentoring",
];
const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

interface TaskForm {
  title: string;
  description: string;
  category: string;
  instructions: string;
  priority: string;
  startDate: string;
  endDate: string;
}

const EMPTY_FORM: TaskForm = {
  title: "",
  description: "",
  category: "General",
  instructions: "",
  priority: "normal",
  startDate: "",
  endDate: "",
};

export function CoordinatorDashboardPage() {
  const navigate = useNavigate();
  const { user, isCoordinator, isAdmin, loading, fullName, signOut } =
    useCoordinatorAuth();

  const [profile, setProfile] = useState<CoordinatorProfile | null>(null);
  const [counts, setCounts] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    withdrawn: 0,
  });
  const [tasks, setTasks] = useState<CoordinatorTaskRow[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [form, setForm] = useState<TaskForm>(EMPTY_FORM);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] =
    useState<CoordinatorTaskRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setDataLoading(true);
    setError(null);
    const [meRes, tasksRes] = await Promise.all([
      coordinatorApi.me(),
      coordinatorApi.tasksList(),
    ]);
    setDataLoading(false);
    if (!meRes.ok || !tasksRes.ok) {
      setError(
        (!meRes.ok ? meRes.errors[0] : null) ??
          (!tasksRes.ok ? tasksRes.errors[0] : null) ??
          "Could not load your tasks.",
      );
      return;
    }
    setProfile(meRes.data.coordinator);
    setCounts(meRes.data.counts);
    setTasks(tasksRes.data.tasks);
  }, []);

  useEffect(() => {
    if (!loading && user && isCoordinator) void load();
  }, [loading, user, isCoordinator, load]);

  const flash = (msg: string) => {
    setSuccess(msg);
    setError(null);
    window.setTimeout(() => setSuccess((s) => (s === msg ? null : s)), 4000);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Checking coordinator session…
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-5">
        <p className="max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
          Supabase is not configured. Coordinator sign-in is unavailable.
        </p>
      </div>
    );
  }

  if (!user || !isCoordinator) {
    if (user && isAdmin) {
      // Admins have their own console; never mix the two interfaces.
      return (
        <div className="admin-scope flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 px-5 text-center text-slate-100">
          <h1 className="font-display text-xl font-semibold text-white">
            Admin account detected
          </h1>
          <p className="max-w-md text-sm text-slate-400">
            This is the coordinator interface. Admin accounts use the Admin
            Console.
          </p>
          <a
            href={ROUTES.ADMIN_DASHBOARD}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-400"
          >
            Go to Admin Console
          </a>
        </div>
      );
    }
    return <Navigate to={ROUTES.TASK_ADDER_LOGIN} replace />;
  }

  const handleLogout = async () => {
    await signOut();
    navigate(ROUTES.TASK_ADDER_LOGIN, { replace: true });
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setAttachment(null);
    setEditingId(null);
  };

  const submitTask = async () => {
    setError(null);
    if (form.title.trim().length < 2) {
      setError("Task title is required.");
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setError("End date must be on or after the start date.");
      return;
    }
    setSubmitting(true);
    try {
      let res;
      if (editingId) {
        res = await coordinatorApi.taskUpdate({
          id: editingId,
          title: form.title.trim(),
          description: form.description.trim(),
          category: form.category,
          instructions: form.instructions.trim(),
          priority: form.priority,
          startDate: form.startDate || null,
          endDate: form.endDate || null,
        });
        if (!res.ok) {
          setError(res.errors[0] ?? "Could not update the task.");
          return;
        }
        flash(
          `Task ${res.data.task.task_code} updated and awaiting admin review.`,
        );
      } else {
        const payload: Record<string, unknown> = {
          title: form.title.trim(),
          description: form.description.trim(),
          category: form.category,
          instructions: form.instructions.trim(),
          priority: form.priority,
          startDate: form.startDate || null,
          endDate: form.endDate || null,
        };
        if (attachment) {
          payload.attachmentName = attachment.name;
          payload.attachmentMime =
            attachment.type || "application/octet-stream";
          payload.attachmentBase64 = await fileToBase64(attachment);
        }
        res = await coordinatorApi.taskCreate(payload);
        if (!res.ok) {
          setError(res.errors[0] ?? "Could not submit the task.");
          return;
        }
        flash(
          `Task ${res.data.task.task_code} submitted — status: Pending admin approval.`,
        );
      }
      resetForm();
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (task: CoordinatorTaskRow) => {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description ?? "",
      category: task.category || "General",
      instructions: task.instructions ?? "",
      priority: task.priority || "normal",
      startDate: task.start_date ?? "",
      endDate: task.end_date ?? "",
    });
    setAttachment(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const withdraw = async () => {
    if (!withdrawTarget) return;
    setBusyId(withdrawTarget.id);
    const res = await coordinatorApi.taskWithdraw(withdrawTarget.id);
    setBusyId(null);
    setWithdrawTarget(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not withdraw the task.");
      return;
    }
    flash(`Task ${withdrawTarget.task_code} withdrawn.`);
    await load();
  };

  const openAttachment = async (task: CoordinatorTaskRow) => {
    setBusyId(task.id);
    const res = await coordinatorApi.attachmentUrl(task.id);
    setBusyId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load attachment.");
      return;
    }
    window.open(res.data.url, "_blank", "noopener,noreferrer");
  };

  const displayName = profile?.full_name ?? fullName ?? user.email;

  return (
    <div className="admin-scope min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-sm font-bold tracking-wide text-white">
                Task Adder
              </p>
              <p className="font-mono text-[10px] tracking-[0.16em] text-slate-500 uppercase">
                UDBHAV 2K27 · Coordinator
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-400 sm:block">
              {displayName}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat
            label="Total Tasks"
            value={counts.total}
            icon={ClipboardList}
          />
          <MiniStat
            label="Pending"
            value={counts.pending}
            icon={Clock3}
            tone="amber"
          />
          <MiniStat
            label="Approved"
            value={counts.approved}
            icon={CheckCircle2}
            tone="emerald"
          />
          <MiniStat
            label="Rejected"
            value={counts.rejected}
            icon={XCircle}
            tone="rose"
          />
        </div>

        {success ? <Alert tone="success">{success}</Alert> : null}
        {error ? <Alert tone="error">{error}</Alert> : null}

        {profile ? (
          <CoordinatorTeams domains={profile.assigned_domains ?? []} />
        ) : null}

        {/* Task adder form */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                {editingId ? "Edit Pending Task" : "Submit a New Task"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {editingId
                  ? "Editing is only possible while the task is Pending."
                  : "Submitted tasks are saved as Pending and require Admin approval before they appear publicly."}
              </p>
            </div>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel edit
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="coord-task-title" className={adminLabelClass}>
                Task Title <span className="text-rose-400">*</span>
              </label>
              <input
                id="coord-task-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                maxLength={160}
                placeholder="e.g. Collect PPT submissions from registered teams"
                className={adminInputClass}
              />
            </div>
            <div>
              <label htmlFor="coord-task-category" className={adminLabelClass}>
                Task Category
              </label>
              <select
                id="coord-task-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={adminInputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="coord-task-priority" className={adminLabelClass}>
                Priority
              </label>
              <select
                id="coord-task-priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className={adminInputClass}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="coord-task-desc" className={adminLabelClass}>
                Task Description
              </label>
              <textarea
                id="coord-task-desc"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                rows={3}
                placeholder="Describe the task"
                className={adminInputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="coord-task-instructions"
                className={adminLabelClass}
              >
                Task Instructions
              </label>
              <textarea
                id="coord-task-instructions"
                value={form.instructions}
                onChange={(e) =>
                  setForm({ ...form, instructions: e.target.value })
                }
                rows={3}
                placeholder="Step-by-step instructions for participants"
                className={adminInputClass}
              />
            </div>
            <div>
              <label htmlFor="coord-task-start" className={adminLabelClass}>
                Start Date
              </label>
              <input
                id="coord-task-start"
                type="date"
                value={form.startDate}
                onChange={(e) =>
                  setForm({ ...form, startDate: e.target.value })
                }
                className={adminInputClass}
              />
            </div>
            <div>
              <label htmlFor="coord-task-end" className={adminLabelClass}>
                End Date
              </label>
              <input
                id="coord-task-end"
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className={adminInputClass}
              />
            </div>
            {!editingId ? (
              <div className="sm:col-span-2">
                <label
                  htmlFor="coord-task-attachment"
                  className={adminLabelClass}
                >
                  Optional Attachment / Reference File
                </label>
                <input
                  id="coord-task-attachment"
                  type="file"
                  onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
                  className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-sky-500/20 file:px-3 file:py-1.5 file:text-sky-300"
                />
                {attachment ? (
                  <p className="mt-1 text-xs text-slate-400">
                    {attachment.name}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => void submitTask()}
            disabled={submitting}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
          >
            {submitting ? (
              <LoaderCircle
                className="h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            {submitting
              ? "Saving…"
              : editingId
                ? "Save Changes"
                : "Submit Task"}
          </button>
        </section>

        {/* My tasks */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                My Submitted Tasks
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Only your own tasks are shown. Pending tasks can be edited or
                withdrawn.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${dataLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />{" "}
              Refresh
            </button>
          </div>

          {dataLoading && tasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading…</p>
          ) : tasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
              You have not submitted any tasks yet.
            </p>
          ) : (
            <div className="space-y-3">
              {tasks.map((t) => {
                const isPending = t.status === "pending";
                const isBusy = busyId === t.id;
                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/40 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-sky-300">
                            {t.task_code}
                          </span>
                          <p className="font-display text-sm font-semibold text-white">
                            {t.title}
                          </p>
                          <StatusBadge status={t.status} />
                        </div>
                        {t.description ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                            {t.description}
                          </p>
                        ) : null}
                        {t.instructions ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 whitespace-pre-line">
                            <span className="font-semibold text-slate-400">
                              Instructions:
                            </span>{" "}
                            {t.instructions}
                          </p>
                        ) : null}
                        <p className="mt-2 text-[11px] text-slate-500">
                          {t.category} · {t.priority} priority · Submitted{" "}
                          {formatDateTime(t.submitted_at)}
                          {t.start_date || t.end_date
                            ? ` · ${t.start_date ?? "—"} → ${t.end_date ?? "—"}`
                            : ""}
                        </p>
                        {t.rejection_reason ? (
                          <p className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                            Rejection reason: {t.rejection_reason}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {t.hasAttachment ? (
                          <button
                            type="button"
                            onClick={() => void openAttachment(t)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300 disabled:opacity-40"
                          >
                            <Paperclip
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />{" "}
                            {t.attachment_name ?? "Attachment"}
                          </button>
                        ) : null}
                        {isPending ? (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(t)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />{" "}
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setWithdrawTarget(t)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />{" "}
                              Withdraw
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <ConfirmDialog
        open={withdrawTarget !== null}
        title="Withdraw this task?"
        message={
          withdrawTarget
            ? `Task ${withdrawTarget.task_code}: ${withdrawTarget.title} will be withdrawn and removed from admin review.`
            : undefined
        }
        confirmLabel="Withdraw"
        busy={withdrawTarget !== null && busyId === withdrawTarget.id}
        onConfirm={() => void withdraw()}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
}

function MiniStat({
  label,
  value,
  icon: Icon,
  tone = "sky",
}: {
  label: string;
  value: number;
  icon: typeof ClipboardList;
  tone?: "sky" | "emerald" | "amber" | "rose";
}) {
  const tones = {
    sky: "border-sky-500/25 bg-sky-500/10 text-sky-300",
    emerald: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    rose: "border-rose-500/25 bg-rose-500/10 text-rose-300",
  } as const;
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[10px] tracking-[0.12em] text-slate-400 uppercase">
          {label}
        </p>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-lg border ${tones[tone]}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
        {value}
      </p>
    </div>
  );
}
