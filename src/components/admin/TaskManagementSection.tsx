import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  History,
  LoaderCircle,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  AdminCard,
  Alert,
  ConfirmDialog,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";
import {
  adminApi,
  fileToBase64,
  formatDateTime,
  type AdminTaskRow,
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

interface TaskFormState {
  title: string;
  description: string;
  category: string;
  instructions: string;
  priority: string;
  startDate: string;
  endDate: string;
}

const EMPTY_FORM: TaskFormState = {
  title: "",
  description: "",
  category: "General",
  instructions: "",
  priority: "normal",
  startDate: "",
  endDate: "",
};

export function TaskManagementSection() {
  const [tasks, setTasks] = useState<AdminTaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [detail, setDetail] = useState<AdminTaskRow | null>(null);
  const [rejecting, setRejecting] = useState<AdminTaskRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [deleting, setDeleting] = useState<AdminTaskRow | null>(null);

  // Create / edit task form
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminTaskRow | null>(null);
  const [form, setForm] = useState<TaskFormState>(EMPTY_FORM);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.tasksList();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load tasks.");
      return;
    }
    setTasks(res.data.tasks);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const flash = (msg: string) => {
    setSuccess(msg);
    setError(null);
    window.setTimeout(() => setSuccess((s) => (s === msg ? null : s)), 4000);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesStatus = statusFilter === "all" || t.status === statusFilter;
      const matchesQuery =
        !q ||
        t.task_code.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        (t.lead?.full_name ?? "").toLowerCase().includes(q) ||
        (t.submitted_by_email ?? "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [tasks, statusFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setAttachment(null);
    setFormOpen(true);
  };

  const openEdit = (task: AdminTaskRow) => {
    setEditing(task);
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
    setFormOpen(true);
  };

  const saveForm = async () => {
    setError(null);
    if (form.title.trim().length < 2) {
      setError("Task title is required.");
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setError("End date must be on or after the start date.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const res = await adminApi.taskUpdate({
          id: editing.id,
          title: form.title.trim(),
          description: form.description.trim(),
          category: form.category,
          instructions: form.instructions.trim(),
          priority: form.priority,
          startDate: form.startDate || null,
          endDate: form.endDate || null,
        });
        if (!res.ok) {
          setError(res.errors[0] ?? "Could not update task.");
          return;
        }
        flash(`Task ${editing.task_code} updated.`);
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
        const res = await adminApi.taskCreate(payload);
        if (!res.ok) {
          setError(res.errors[0] ?? "Could not create task.");
          return;
        }
        flash(
          `Task ${res.data.task.task_code} created and approved (admin-created).`,
        );
      }
      setFormOpen(false);
      setEditing(null);
      setAttachment(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const review = async (
    task: AdminTaskRow,
    decision: "approve" | "reject",
    reason?: string,
  ) => {
    setBusyId(task.id);
    setError(null);
    const res = await adminApi.taskReview({ id: task.id, decision, reason });
    setBusyId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not update task.");
      return;
    }
    setRejecting(null);
    setRejectReason("");
    flash(
      decision === "approve"
        ? `Task ${task.task_code} approved.`
        : `Task ${task.task_code} rejected.`,
    );
    await load();
  };

  const removeTask = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    const res = await adminApi.taskDelete(deleting.id);
    setBusyId(null);
    setDeleting(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not delete task.");
      return;
    }
    flash("Task deleted.");
    await load();
  };

  const handleAttachment = async (task: AdminTaskRow) => {
    setBusyId(task.id);
    const res = await adminApi.taskAttachmentUrl(task.id);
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

      <AdminCard
        title="Task Management"
        subtitle="All tasks submitted by Lab Leads / Tech Leads, plus tasks created directly by admins. Only approved tasks within their date range appear publicly."
        actions={
          <>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />{" "}
              Refresh
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New Task
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="task-search" className={adminLabelClass}>
              Search
            </label>
            <input
              id="task-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Task ID, title or lead"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="task-status" className={adminLabelClass}>
              Status
            </label>
            <select
              id="task-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[62rem] text-left text-sm">
            <thead className="bg-slate-900/80 text-[11px] tracking-wide text-slate-400 uppercase">
              <tr>
                <th className="px-3 py-3 font-medium">Task ID</th>
                <th className="px-3 py-3 font-medium">Title</th>
                <th className="px-3 py-3 font-medium">Submitted By</th>
                <th className="px-3 py-3 font-medium">Submitted</th>
                <th className="px-3 py-3 font-medium">Start</th>
                <th className="px-3 py-3 font-medium">End</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-3 py-10 text-center text-sm text-slate-500"
                  >
                    {tasks.length === 0
                      ? "No tasks yet."
                      : "No tasks match these filters."}
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const isBusy = busyId === t.id;
                  return (
                    <tr
                      key={t.id}
                      className="border-t border-slate-800/70 hover:bg-slate-800/30"
                    >
                      <td className="px-3 py-2.5 font-mono text-xs text-emerald-300">
                        {t.task_code}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="max-w-[16rem] truncate font-medium text-slate-100">
                          {t.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {t.source === "admin"
                            ? "Admin-created"
                            : "Lab Lead / Tech Lead"}{" "}
                          · {t.category} · {t.priority}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-300">
                        {t.source === "admin" ? (
                          <span className="text-slate-500">Admin</span>
                        ) : (
                          <>
                            <p>{t.lead?.full_name ?? "Lab Lead / Tech Lead"}</p>
                            <p className="text-[11px] text-slate-500">
                              {t.submitted_by_email ?? ""}
                            </p>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-400">
                        {formatDateTime(t.submitted_at)}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-400">
                        {t.start_date ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-400">
                        {t.end_date ?? "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetail(t)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                            View
                          </button>
                          {t.status === "pending" ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void review(t, "approve")}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-40"
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />{" "}
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejecting(t);
                                  setRejectReason("");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
                              >
                                <XCircle
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />{" "}
                                Reject
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
                          >
                            <Pencil
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />{" "}
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(t)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />{" "}
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

      {/* Detail modal */}
      {detail ? (
        <div
          className="fixed inset-0 z-[65] flex items-start justify-center overflow-y-auto p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Task details"
        >
          <button
            type="button"
            aria-label="Close"
            className="fixed inset-0 bg-black/70"
            onClick={() => setDetail(null)}
          />
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-emerald-300">
                  {detail.task_code}
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold text-white">
                  {detail.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close details"
              >
                <XCircle className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <StatusBadge status={detail.status} />
              <StatusBadge status={detail.priority} />
              <span className="rounded-full border border-slate-700 px-2.5 py-0.5 text-[11px] text-slate-300">
                {detail.category}
              </span>
            </div>
            {detail.description ? (
              <div className="mt-4">
                <p className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
                  Description
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                  {detail.description}
                </p>
              </div>
            ) : null}
            {detail.instructions ? (
              <div className="mt-4">
                <p className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
                  Instructions
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                  {detail.instructions}
                </p>
              </div>
            ) : null}
            <dl className="mt-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Submitted By</dt>
                <dd className="text-slate-200">
                  {detail.source === "admin"
                    ? "Admin"
                    : (detail.lead?.full_name ??
                      detail.submitted_by_email ??
                      "Lab Lead / Tech Lead")}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Submitted At</dt>
                <dd className="text-slate-200">
                  {formatDateTime(detail.submitted_at)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Start Date</dt>
                <dd className="text-slate-200">{detail.start_date ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">End Date</dt>
                <dd className="text-slate-200">{detail.end_date ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Reviewed By</dt>
                <dd className="text-slate-200">
                  {detail.reviewed_by_email ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Reviewed At</dt>
                <dd className="text-slate-200">
                  {formatDateTime(detail.reviewed_at)}
                </dd>
              </div>
            </dl>
            {detail.rejection_reason ? (
              <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                Rejection reason: {detail.rejection_reason}
              </p>
            ) : null}
            {detail.attachment_name ? (
              <button
                type="button"
                onClick={() => void handleAttachment(detail)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
              >
                <Paperclip className="h-4 w-4" aria-hidden="true" />{" "}
                {detail.attachment_name}
              </button>
            ) : null}

            {detail.history && detail.history.length > 0 ? (
              <div className="mt-5">
                <p className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
                  <History className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                  Approval History
                </p>
                <ul className="mt-2 space-y-1.5">
                  {detail.history.map((h) => (
                    <li
                      key={h.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-slate-200">
                        {h.event}
                      </span>
                      <span className="text-slate-500">
                        {" "}
                        · {h.actor_email ?? "system"} ·{" "}
                        {formatDateTime(h.created_at)}
                      </span>
                      {h.note ? (
                        <p className="mt-0.5 text-slate-400">{h.note}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Create / Edit modal */}
      {formOpen ? (
        <div
          className="fixed inset-0 z-[65] flex items-start justify-center overflow-y-auto p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? "Edit task" : "New task"}
        >
          <button
            type="button"
            aria-label="Close"
            className="fixed inset-0 bg-black/70"
            onClick={() => setFormOpen(false)}
          />
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6">
            <h3 className="font-display text-lg font-semibold text-white">
              {editing
                ? `Edit Task ${editing.task_code}`
                : "Create Task (Admin)"}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {editing
                ? "Changes are logged in the approval history."
                : "Admin-created tasks are approved automatically and can be published immediately."}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="task-title" className={adminLabelClass}>
                  Task Title <span className="text-rose-400">*</span>
                </label>
                <input
                  id="task-title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  maxLength={160}
                  className={adminInputClass}
                />
              </div>
              <div>
                <label htmlFor="task-category" className={adminLabelClass}>
                  Category
                </label>
                <select
                  id="task-category"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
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
                <label htmlFor="task-priority" className={adminLabelClass}>
                  Priority
                </label>
                <select
                  id="task-priority"
                  value={form.priority}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value })
                  }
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
                <label htmlFor="task-desc" className={adminLabelClass}>
                  Description
                </label>
                <textarea
                  id="task-desc"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  rows={3}
                  className={adminInputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="task-instructions" className={adminLabelClass}>
                  Task Instructions
                </label>
                <textarea
                  id="task-instructions"
                  value={form.instructions}
                  onChange={(e) =>
                    setForm({ ...form, instructions: e.target.value })
                  }
                  rows={3}
                  className={adminInputClass}
                />
              </div>
              <div>
                <label htmlFor="task-start" className={adminLabelClass}>
                  Start Date
                </label>
                <input
                  id="task-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) =>
                    setForm({ ...form, startDate: e.target.value })
                  }
                  className={adminInputClass}
                />
              </div>
              <div>
                <label htmlFor="task-end" className={adminLabelClass}>
                  End Date
                </label>
                <input
                  id="task-end"
                  type="date"
                  value={form.endDate}
                  onChange={(e) =>
                    setForm({ ...form, endDate: e.target.value })
                  }
                  className={adminInputClass}
                />
              </div>
              {!editing ? (
                <div className="sm:col-span-2">
                  <label htmlFor="task-attachment" className={adminLabelClass}>
                    Optional Attachment / Reference File
                  </label>
                  <input
                    id="task-attachment"
                    type="file"
                    onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
                    className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-500/20 file:px-3 file:py-1.5 file:text-emerald-300"
                  />
                </div>
              ) : null}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void saveForm()}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {saving ? (
                  <LoaderCircle
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                {editing ? "Save Changes" : "Create Task"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject dialog */}
      <ConfirmDialog
        open={rejecting !== null}
        title="Reject this task?"
        message={
          rejecting
            ? `Task ${rejecting.task_code}: ${rejecting.title}. The Lab Lead / Tech Lead will see the rejection reason.`
            : undefined
        }
        confirmLabel="Reject Task"
        busy={rejecting !== null && busyId === rejecting.id}
        onConfirm={() => {
          if (!rejecting) return;
          if (!rejectReason.trim()) {
            setError("Enter a rejection reason.");
            return;
          }
          void review(rejecting, "reject", rejectReason.trim());
        }}
        onCancel={() => {
          setRejecting(null);
          setRejectReason("");
        }}
      >
        <div>
          <label htmlFor="task-reject-reason" className={adminLabelClass}>
            Rejection reason <span className="text-rose-400">*</span>
          </label>
          <textarea
            id="task-reject-reason"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            rows={3}
            maxLength={500}
            className={adminInputClass}
            placeholder="Explain why this task is rejected"
          />
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this task?"
        message={
          deleting
            ? `Task ${deleting.task_code}: ${deleting.title} and its history will be permanently deleted.`
            : undefined
        }
        confirmLabel="Delete"
        busy={deleting !== null && busyId === deleting.id}
        onConfirm={() => void removeTask()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
