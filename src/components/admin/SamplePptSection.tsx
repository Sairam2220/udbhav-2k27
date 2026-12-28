import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  LoaderCircle,
  Pencil,
  Power,
  RefreshCw,
  Trash2,
  Upload,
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
  formatBytes,
  formatDateTime,
  type PptRow,
} from "@/lib/adminApi";

const MAX_BYTES = 25 * 1024 * 1024;

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SamplePptSection() {
  const [items, setItems] = useState<PptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Upload form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [publishStart, setPublishStart] = useState("");
  const [publishEnd, setPublishEnd] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Edit state
  const [editing, setEditing] = useState<PptRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const replaceRef = useRef<HTMLInputElement>(null);

  const [confirmDelete, setConfirmDelete] = useState<PptRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.pptList();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load Sample PPT records.");
      return;
    }
    setItems(res.data.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const flash = (msg: string) => {
    setSuccess(msg);
    setError(null);
    window.setTimeout(() => setSuccess((s) => (s === msg ? null : s)), 4000);
  };

  const handleUpload = async () => {
    setError(null);
    if (title.trim().length < 2) {
      setError("Enter a PPT title.");
      return;
    }
    if (!file) {
      setError("Choose a PPT / PPTX / PDF file to upload.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("File must be 25 MB or smaller.");
      return;
    }
    if (
      publishStart &&
      publishEnd &&
      new Date(publishEnd) <= new Date(publishStart)
    ) {
      setError("Publishing end date must be after the start date.");
      return;
    }
    setUploading(true);
    try {
      const base64 = await fileToBase64(file);
      const res = await adminApi.pptUpload({
        title: title.trim(),
        description: description.trim(),
        fileName: file.name,
        fileMime: file.type || "application/octet-stream",
        fileBase64: base64,
        publishStart: publishStart
          ? new Date(publishStart).toISOString()
          : null,
        publishEnd: publishEnd ? new Date(publishEnd).toISOString() : null,
      });
      if (!res.ok) {
        setError(res.errors[0] ?? "Could not upload the PPT.");
        return;
      }
      setTitle("");
      setDescription("");
      setFile(null);
      setPublishStart("");
      setPublishEnd("");
      if (fileRef.current) fileRef.current.value = "";
      flash(
        "Sample PPT uploaded as a DRAFT. Approve and publish it to make it public.",
      );
      await load();
    } finally {
      setUploading(false);
    }
  };

  const runUpdate = async (
    id: string,
    payload: Record<string, unknown>,
    msg: string,
  ) => {
    setBusyId(id);
    setError(null);
    const res = await adminApi.pptUpdate({ id, ...payload });
    setBusyId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not update the PPT.");
      return false;
    }
    flash(msg);
    await load();
    return true;
  };

  const openEdit = (item: PptRow) => {
    setEditing(item);
    setEditTitle(item.title);
    setEditDescription(item.description);
    setEditStart(toLocalInput(item.publish_start));
    setEditEnd(toLocalInput(item.publish_end));
    setReplaceFile(null);
    if (replaceRef.current) replaceRef.current.value = "";
  };

  const saveEdit = async () => {
    if (!editing) return;
    setBusyId(editing.id);
    setError(null);
    const payload: Record<string, unknown> = {
      id: editing.id,
      title: editTitle.trim(),
      description: editDescription.trim(),
      publishStart: editStart ? new Date(editStart).toISOString() : null,
      publishEnd: editEnd ? new Date(editEnd).toISOString() : null,
    };
    if (replaceFile) {
      payload.replaceFileBase64 = await fileToBase64(replaceFile);
      payload.replaceFileName = replaceFile.name;
      payload.replaceFileMime = replaceFile.type || "application/octet-stream";
    }
    const res = await adminApi.pptUpdate(payload);
    setBusyId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not save changes.");
      return;
    }
    setEditing(null);
    flash(
      replaceFile
        ? "PPT details updated and the file was replaced."
        : "PPT details updated.",
    );
    await load();
  };

  const handlePreview = async (item: PptRow) => {
    setBusyId(item.id);
    setError(null);
    const res = await adminApi.pptDownloadUrl(item.id);
    setBusyId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not create a preview link.");
      return;
    }
    window.open(res.data.url, "_blank", "noopener,noreferrer");
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    const res = await adminApi.pptDelete(confirmDelete.id);
    setBusyId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not delete the PPT.");
      setConfirmDelete(null);
      return;
    }
    setConfirmDelete(null);
    flash("Sample PPT deleted.");
    await load();
  };

  const statusLabel = (item: PptRow) => {
    const now = Date.now();
    if (item.status === "published") {
      const ended =
        item.publish_end && new Date(item.publish_end).getTime() < now;
      return ended ? "expired" : "published";
    }
    return item.status;
  };

  return (
    <div className="space-y-5">
      {success ? <Alert tone="success">{success}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <AdminCard
        title="Upload Sample PPT"
        subtitle="Uploaded files start as Draft. Only an admin can approve and publish them; they appear publicly only within the configured date range."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ppt-title" className={adminLabelClass}>
              PPT Title <span className="text-rose-400">*</span>
            </label>
            <input
              id="ppt-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="UDBHAV 2K27 Sample PPT Format"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="ppt-file" className={adminLabelClass}>
              PPT File (PPT, PPTX or PDF){" "}
              <span className="text-rose-400">*</span>
            </label>
            <input
              ref={fileRef}
              id="ppt-file"
              type="file"
              accept=".ppt,.pptx,.pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-500/20 file:px-3 file:py-1.5 file:text-emerald-300"
            />
            {file ? (
              <p className="mt-1 text-xs text-slate-400">
                {file.name} · {formatBytes(file.size)}
              </p>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ppt-desc" className={adminLabelClass}>
              Short Description
            </label>
            <textarea
              id="ppt-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder="What this template includes and how participants should use it."
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="ppt-start" className={adminLabelClass}>
              Publishing Start Date
            </label>
            <input
              id="ppt-start"
              type="datetime-local"
              value={publishStart}
              onChange={(e) => setPublishStart(e.target.value)}
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="ppt-end" className={adminLabelClass}>
              Publishing End Date
            </label>
            <input
              id="ppt-end"
              type="datetime-local"
              value={publishEnd}
              onChange={(e) => setPublishEnd(e.target.value)}
              className={adminInputClass}
            />
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Leave the dates empty to publish without a date window (admin can
          still deactivate at any time). If only a start date is set, the PPT
          goes live at that time; if only an end date is set, it is live until
          then.
        </p>
        <button
          type="button"
          onClick={handleUpload}
          disabled={uploading}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-emerald-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
        >
          {uploading ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" />
          )}
          {uploading ? "Uploading…" : "Upload as Draft"}
        </button>
      </AdminCard>

      <AdminCard
        title="Sample PPT Library"
        subtitle={`${items.length} record${items.length === 1 ? "" : "s"}`}
        actions={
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
        }
      >
        {loading && items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading…</p>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            No Sample PPT uploaded yet.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const visible = Boolean(item.publiclyActive);
              const status = statusLabel(item);
              const isBusy = busyId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileText
                          className="h-4 w-4 text-emerald-300"
                          aria-hidden="true"
                        />
                        <p className="font-display text-sm font-semibold text-white">
                          {item.title}
                        </p>
                        <StatusBadge status={status} />
                        {visible ? (
                          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                            Live on homepage
                          </span>
                        ) : (
                          <span className="rounded-full border border-slate-600 bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-400">
                            Not public
                          </span>
                        )}
                      </div>
                      {item.description ? (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                          {item.description}
                        </p>
                      ) : null}
                      <p className="mt-2 font-mono text-[11px] text-slate-500">
                        {item.file_name} · {formatBytes(item.file_size)} ·
                        uploaded {formatDateTime(item.created_at)}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Start:{" "}
                          {item.publish_start
                            ? formatDateTime(item.publish_start)
                            : "—"}
                        </span>
                        <span>
                          End:{" "}
                          {item.publish_end
                            ? formatDateTime(item.publish_end)
                            : "—"}
                        </span>
                        {item.approved_at ? (
                          <span>
                            Approved: {formatDateTime(item.approved_at)}
                          </span>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handlePreview(item)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-40"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-40"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                        Edit
                      </button>
                      {item.status === "draft" ? (
                        <button
                          type="button"
                          onClick={() =>
                            void runUpdate(
                              item.id,
                              { operation: "approve" },
                              "PPT approved. Publish it to make it public.",
                            )
                          }
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 disabled:opacity-40"
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />{" "}
                          Approve
                        </button>
                      ) : null}
                      {item.status !== "published" &&
                      item.status !== "deactivated" ? (
                        <button
                          type="button"
                          onClick={() =>
                            void runUpdate(
                              item.id,
                              { operation: "publish" },
                              "PPT published. It will appear on the homepage during its date range.",
                            )
                          }
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-40"
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                          Publish
                        </button>
                      ) : null}
                      {item.status === "published" ? (
                        <button
                          type="button"
                          onClick={() =>
                            void runUpdate(
                              item.id,
                              { operation: "deactivate" },
                              "PPT deactivated. It is no longer public.",
                            )
                          }
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                          Deactivate
                        </button>
                      ) : null}
                      {item.status === "deactivated" ? (
                        <button
                          type="button"
                          onClick={() =>
                            void runUpdate(
                              item.id,
                              { operation: "draft" },
                              "PPT moved back to draft.",
                            )
                          }
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                        >
                          Reset to Draft
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(item)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>

      {/* Edit modal */}
      {editing ? (
        <div
          className="fixed inset-0 z-[65] flex items-start justify-center overflow-y-auto p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Sample PPT"
        >
          <button
            type="button"
            aria-label="Close"
            className="fixed inset-0 bg-black/70"
            onClick={() => setEditing(null)}
          />
          <div className="relative w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6">
            <h3 className="font-display text-lg font-semibold text-white">
              Edit Sample PPT
            </h3>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="edit-ppt-title" className={adminLabelClass}>
                  Title
                </label>
                <input
                  id="edit-ppt-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={adminInputClass}
                  maxLength={120}
                />
              </div>
              <div>
                <label htmlFor="edit-ppt-desc" className={adminLabelClass}>
                  Short Description
                </label>
                <textarea
                  id="edit-ppt-desc"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  maxLength={600}
                  className={adminInputClass}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-ppt-start" className={adminLabelClass}>
                    Publishing Start
                  </label>
                  <input
                    id="edit-ppt-start"
                    type="datetime-local"
                    value={editStart}
                    onChange={(e) => setEditStart(e.target.value)}
                    className={adminInputClass}
                  />
                </div>
                <div>
                  <label htmlFor="edit-ppt-end" className={adminLabelClass}>
                    Publishing End
                  </label>
                  <input
                    id="edit-ppt-end"
                    type="datetime-local"
                    value={editEnd}
                    onChange={(e) => setEditEnd(e.target.value)}
                    className={adminInputClass}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="edit-ppt-replace" className={adminLabelClass}>
                  Replace File (optional)
                </label>
                <input
                  ref={replaceRef}
                  id="edit-ppt-replace"
                  type="file"
                  accept=".ppt,.pptx,.pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/pdf"
                  onChange={(e) => setReplaceFile(e.target.files?.[0] ?? null)}
                  className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-500/20 file:px-3 file:py-1.5 file:text-emerald-300"
                />
                {replaceFile ? (
                  <p className="mt-1 text-xs text-slate-400">
                    {replaceFile.name} · {formatBytes(replaceFile.size)}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void saveEdit()}
                disabled={busyId === editing.id}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {busyId === editing.id ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDelete !== null}
        title="Delete this Sample PPT?"
        message={
          confirmDelete
            ? `"${confirmDelete.title}" and its stored file will be permanently deleted. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete"
        busy={confirmDelete !== null && busyId === confirmDelete.id}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

// Ensure lucide icon import is used when previewing downloads.
void Download;
