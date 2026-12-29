import { useState } from "react";
import {
  LoaderCircle,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  Alert,
  ConfirmDialog,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";
import {
  coordinatorApi,
  fileToBase64,
  formatDateTime,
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

/** The lead's own public tasks. An admin approves them before they appear. */
export function LeadTasks({
  tasks,
  loading,
  onChanged,
}: {
  tasks: CoordinatorTaskRow[];
  loading: boolean;
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [form, setForm] = useState<TaskForm>(EMPTY_FORM);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] =
    useState<CoordinatorTaskRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const flash = (msg: string) => {
    setSuccess(msg);
    setError(null);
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
      onChanged();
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
    onChanged();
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

  return (
    <div className="space-y-5">
      {success ? <Alert tone="success">{success}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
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
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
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
                className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-500/20 file:px-3 file:py-1.5 file:text-emerald-300"
              />
              {attachment ? (
                <p className="mt-1 text-xs text-slate-400">{attachment.name}</p>
              ) : null}
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => void submitTask()}
          disabled={submitting}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
        >
          {submitting ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          {submitting ? "Saving…" : editingId ? "Save Changes" : "Submit Task"}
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
            onClick={() => onChanged()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />{" "}
            Refresh
          </button>
        </div>

        {loading && tasks.length === 0 ? (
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
                        <span className="font-mono text-xs text-emerald-300">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-40"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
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
