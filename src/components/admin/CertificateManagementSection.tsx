import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Download,
  Eye,
  LoaderCircle,
  Mail,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { Pager, usePager } from "@/components/admin/Pager";
import {
  AdminCard,
  Alert,
  ConfirmDialog,
  StatCard,
  StatusBadge,
} from "@/components/admin/AdminShell";
import {
  certificateApi,
  formatDateTime,
  type CertificateRow,
  type EligibleParticipant,
} from "@/lib/adminApi";

function certStatusLabel(cert: CertificateRow | null): string {
  if (!cert) return "not_generated";
  if (cert.generation_status === "failed") return "failed";
  if (cert.generation_status !== "generated") return "pending";
  if (cert.email_status === "sent") return "sent";
  if (cert.email_status === "failed") return "failed";
  if (cert.email_status === "sending") return "sending";
  return "generated";
}

/** Participants per bulk request (rendering + SMTP take a few seconds each). */
const BULK_BATCH_SIZE = 5;
/** Matches certificate-api: "sending" for longer than this was interrupted. */
const STALE_SENDING_MS = 10 * 60 * 1000;

function isAwaitingSend(cert: CertificateRow | null): boolean {
  if (cert?.generation_status !== "generated") return false;
  if (cert.email_status === "sending") {
    return Date.now() - new Date(cert.updated_at).getTime() > STALE_SENDING_MS;
  }
  return cert.email_status !== "sent";
}

export function CertificateManagementSection() {
  const [participants, setParticipants] = useState<EligibleParticipant[]>([]);
  const [orphanCerts, setOrphanCerts] = useState<CertificateRow[]>([]);
  const [workerConfigured, setWorkerConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState<"generate" | "send" | null>(null);
  const [bulkProgress, setBulkProgress] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [preview, setPreview] = useState<{ url: string; name: string } | null>(
    null,
  );
  const [confirmSend, setConfirmSend] = useState<EligibleParticipant | null>(
    null,
  );
  const [confirmSendAll, setConfirmSendAll] = useState(false);
  const [confirmGenerateAll, setConfirmGenerateAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await certificateApi.list();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load certificate data.");
      return;
    }
    setParticipants(res.data.participants);
    setOrphanCerts(res.data.certificates);
    setWorkerConfigured(res.data.workerConfigured);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const flash = (msg: string) => {
    setSuccess(msg);
    setError(null);
    window.setTimeout(() => setSuccess((s) => (s === msg ? null : s)), 5000);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.team_name.toLowerCase().includes(q) ||
        p.team_code.toLowerCase().includes(q),
    );
  }, [participants, search]);
  const { pageRows, pager } = usePager(filtered);

  const stats = useMemo(() => {
    const total = participants.length;
    let generated = 0;
    let sent = 0;
    let failed = 0;
    let pending = 0;
    for (const p of participants) {
      const c = p.certificate;
      const status = certStatusLabel(c);
      if (status === "sent") sent += 1;
      if (status === "failed") failed += 1;
      if (status === "generated" || status === "sent") generated += 1;
      if (status === "not_generated" || status === "pending") pending += 1;
    }
    return { total, generated, sent, failed, pending };
  }, [participants]);

  /* ---------------- individual actions ---------------- */

  const handleGenerate = async (p: EligibleParticipant) => {
    setBusyKey(`gen:${p.member_id}`);
    setError(null);
    const res = await certificateApi.generate(p.member_id);
    setBusyKey(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not generate certificate.");
      await load();
      return;
    }
    flash(
      `Certificate ${res.data.certificate.certificate_id} generated for ${p.full_name}.`,
    );
    await load();
  };

  const handlePreview = async (cert: CertificateRow) => {
    setError(null);
    const res = await certificateApi.downloadUrl(cert.id);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not open certificate.");
      return;
    }
    setPreview({
      url: res.data.url,
      name: `${cert.full_name} · ${cert.certificate_id}`,
    });
  };

  const handleDownload = async (cert: CertificateRow) => {
    setError(null);
    const res = await certificateApi.downloadUrl(cert.id);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not download certificate.");
      return;
    }
    const a = document.createElement("a");
    a.href = res.data.url;
    a.download = res.data.fileName;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSend = async (p: EligibleParticipant, force = false) => {
    if (!p.certificate) {
      setError("Generate the certificate first.");
      return;
    }
    setBusyKey(`send:${p.member_id}`);
    const res = await certificateApi.send(p.certificate.id, force);
    setBusyKey(null);
    setConfirmSend(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not send certificate email.");
      await load();
      return;
    }
    if (res.data.alreadySent) {
      flash(`Certificate already sent to ${p.email}.`);
    } else {
      flash(`Certificate emailed to ${p.email}.`);
    }
    await load();
  };

  /* ---------------- bulk actions ---------------- */

  /**
   * Run a bulk action in small requests: one request for every participant
   * would exceed the Edge Function time limit. Stops when a whole request
   * fails, keeping what was completed so far.
   */
  const runInBatches = async (
    kind: "generate" | "send",
    ids: string[],
    runBatch: (
      batch: string[],
    ) => Promise<
      { ok: true; done: number; failed: number } | { ok: false; error: string }
    >,
  ) => {
    setBulkBusy(kind);
    setError(null);
    setSuccess(null);
    let done = 0;
    let failed = 0;
    let stopped: string | null = null;
    for (let i = 0; i < ids.length; i += BULK_BATCH_SIZE) {
      setBulkProgress(`${i} / ${ids.length}`);
      const res = await runBatch(ids.slice(i, i + BULK_BATCH_SIZE));
      if (!res.ok) {
        stopped = res.error;
        break;
      }
      done += res.done;
      failed += res.failed;
    }
    setBulkProgress(null);
    setBulkBusy(null);
    await load();
    const verb = kind === "generate" ? "Generated" : "Sent";
    const summary = `${verb} ${done} of ${ids.length}`;
    if (stopped) {
      setError(`${summary}, then stopped: ${stopped}`);
    } else if (failed > 0) {
      setError(`${summary}. ${failed} failed; see the list and try again.`);
    } else {
      flash(`${summary} certificate${ids.length === 1 ? "" : "s"}.`);
    }
  };

  const toGenerate = participants.filter(
    (p) => p.certificate?.generation_status !== "generated",
  );
  const toSend = participants.filter((p) => isAwaitingSend(p.certificate));

  const handleGenerateAll = async () => {
    setConfirmGenerateAll(false);
    await runInBatches(
      "generate",
      toGenerate.map((p) => p.member_id),
      async (batch) => {
        const res = await certificateApi.generateBulk(batch);
        return res.ok
          ? { ok: true, done: res.data.generated, failed: res.data.failed }
          : { ok: false, error: res.errors[0] ?? "Bulk generation failed." };
      },
    );
  };

  const handleSendAll = async () => {
    setConfirmSendAll(false);
    await runInBatches(
      "send",
      toSend.map((p) => p.certificate!.id),
      async (batch) => {
        const res = await certificateApi.sendBulk(batch);
        return res.ok
          ? { ok: true, done: res.data.sent, failed: res.data.failed }
          : { ok: false, error: res.errors[0] ?? "Bulk send failed." };
      },
    );
  };

  return (
    <div className="space-y-5">
      {!workerConfigured ? (
        <Alert tone="error">
          Certificate worker is not configured. Set the <code>WORKER_URL</code>{" "}
          and <code>WORKER_SECRET</code> Supabase function secrets, then
          redeploy <code>certificate-api</code>.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Eligible Participants"
          value={String(stats.total)}
          icon={Award}
          tone="emerald"
        />
        <StatCard
          label="Certificates Generated"
          value={String(stats.generated)}
          icon={Sparkles}
          tone="sky"
        />
        <StatCard
          label="Emails Sent"
          value={String(stats.sent)}
          icon={Mail}
          tone="emerald"
        />
        <StatCard
          label="Pending / Failed"
          value={String(stats.pending + stats.failed)}
          icon={Send}
          tone="amber"
          hint={`${stats.failed} failed`}
        />
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}

      <AdminCard
        title="Certificate Management"
        subtitle="Generate and email participation certificates for eligible participants (teams with an approved payment or confirmed registration)."
        actions={
          <>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading || bulkBusy !== null}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setConfirmGenerateAll(true)}
              disabled={bulkBusy !== null || toGenerate.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-sm font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
            >
              {bulkBusy === "generate" ? (
                <LoaderCircle
                  className="h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {bulkBusy === "generate"
                ? `Generating ${bulkProgress ?? ""}`
                : `Generate All (${toGenerate.length})`}
            </button>
            <button
              type="button"
              onClick={() => setConfirmSendAll(true)}
              disabled={bulkBusy !== null || toSend.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
            >
              {bulkBusy === "send" ? (
                <LoaderCircle
                  className="h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              {bulkBusy === "send"
                ? `Sending ${bulkProgress ?? ""}`
                : `Send All (${toSend.length})`}
            </button>
          </>
        }
      >
        <div className="mb-4">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, team…"
            className="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/30 focus:outline-none"
          />
        </div>

        {loading ? (
          <p className="flex items-center gap-2 rounded-xl border border-dashed border-slate-700 p-6 text-sm text-slate-400">
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading participants…
          </p>
        ) : filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            {participants.length === 0
              ? "No eligible participants yet. Participants appear here once their team's payment is approved."
              : "No participants match your search."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="py-2 pr-4 font-medium">Participant</th>
                  <th className="py-2 pr-4 font-medium">Team</th>
                  <th className="py-2 pr-4 font-medium">Email</th>
                  <th className="py-2 pr-4 font-medium">Certificate</th>
                  <th className="py-2 pr-4 font-medium">Email Status</th>
                  <th className="py-2 pr-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((p) => {
                  const cert = p.certificate;
                  const genBusy = busyKey === `gen:${p.member_id}`;
                  const sendBusy = busyKey === `send:${p.member_id}`;
                  const generated =
                    cert?.generation_status === "generated" &&
                    Boolean(cert.file_path);
                  const sent = cert?.email_status === "sent";
                  return (
                    <tr
                      key={p.member_id}
                      className="border-b border-slate-800/60 align-top last:border-0"
                    >
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-200">
                          {p.full_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          AVENGER-{p.member_number}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="text-slate-300">{p.team_name}</p>
                        <p className="font-mono text-xs text-emerald-300">
                          {p.team_code}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-400">
                        {p.email}
                      </td>
                      <td className="py-3 pr-4">
                        {cert ? (
                          <>
                            <StatusBadge status={certStatusLabel(cert)} />
                            <p className="mt-1 font-mono text-[11px] text-slate-500">
                              {cert.certificate_id}
                            </p>
                          </>
                        ) : (
                          <StatusBadge status="not_generated" />
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {cert ? (
                          <div className="space-y-1">
                            <StatusBadge status={cert.email_status} />
                            {cert.sent_at ? (
                              <p className="text-[11px] text-slate-500">
                                {formatDateTime(cert.sent_at)}
                              </p>
                            ) : null}
                            {cert.last_error ? (
                              <p className="max-w-[180px] text-[11px] text-rose-300">
                                {cert.last_error}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {generated ? (
                            <>
                              <button
                                type="button"
                                onClick={() => cert && void handlePreview(cert)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
                                title="Preview certificate"
                              >
                                <Eye
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Preview
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  cert && void handleDownload(cert)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
                                title="Download certificate"
                              >
                                <Download
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Download
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleGenerate(p)}
                              disabled={genBusy}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                              {genBusy ? (
                                <LoaderCircle
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Sparkles
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              {genBusy ? "Generating…" : "Generate"}
                            </button>
                          )}
                          {generated && !sent ? (
                            <button
                              type="button"
                              onClick={() => setConfirmSend(p)}
                              disabled={sendBusy}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-50"
                            >
                              {sendBusy ? (
                                <LoaderCircle
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Send
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              {cert?.email_status === "failed"
                                ? "Retry Send"
                                : "Send"}
                            </button>
                          ) : null}
                          {sent && cert ? (
                            <button
                              type="button"
                              onClick={() => setConfirmSend(p)}
                              disabled={sendBusy}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800 disabled:opacity-50"
                              title="Re-send certificate email"
                            >
                              <Mail
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Re-send
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pager {...pager} />
          </div>
        )}
      </AdminCard>

      {orphanCerts.length > 0 ? (
        <AdminCard
          title="Sent History"
          subtitle="Certificates issued for participants who are no longer in the eligible list."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="py-2 pr-4 font-medium">Certificate ID</th>
                  <th className="py-2 pr-4 font-medium">Participant</th>
                  <th className="py-2 pr-4 font-medium">Team</th>
                  <th className="py-2 pr-4 font-medium">Email</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {orphanCerts.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-slate-800/60 last:border-0"
                  >
                    <td className="py-2.5 pr-4 font-mono text-xs text-emerald-300">
                      {c.certificate_id}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-300">
                      {c.full_name}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-400">
                      {c.team_name}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-400">{c.email}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge status={certStatusLabel(c)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      ) : null}

      {/* Preview modal */}
      {preview ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Close preview"
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setPreview(null)}
          />
          <div className="relative w-full max-w-4xl rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-200">
                {preview.name}
              </p>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close preview"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <img
              src={preview.url}
              alt={`Certificate preview for ${preview.name}`}
              className="max-h-[75vh] w-full rounded-lg border border-slate-800 bg-slate-950 object-contain"
            />
          </div>
        </div>
      ) : null}

      {/* Confirm send one */}
      <ConfirmDialog
        open={Boolean(confirmSend)}
        title="Send certificate email?"
        message={
          confirmSend
            ? `Send certificate to ${confirmSend.full_name} (${confirmSend.email})?` +
              (confirmSend.certificate?.email_status === "sent"
                ? " This certificate was already sent — re-sending will email it again."
                : "")
            : ""
        }
        confirmLabel="Send Email"
        tone="primary"
        busy={busyKey?.startsWith("send:") === true}
        onConfirm={() =>
          confirmSend &&
          void handleSend(
            confirmSend,
            confirmSend.certificate?.email_status === "sent",
          )
        }
        onCancel={() => setConfirmSend(null)}
      />

      {/* Confirm generate all */}
      <ConfirmDialog
        open={confirmGenerateAll}
        title="Generate all certificates?"
        message={`Generate certificate images for ${toGenerate.length} participant(s) who do not have one yet. Existing certificates are kept.`}
        confirmLabel="Generate All"
        tone="primary"
        busy={bulkBusy === "generate"}
        onConfirm={() => void handleGenerateAll()}
        onCancel={() => setConfirmGenerateAll(false)}
      />

      {/* Confirm send all */}
      <ConfirmDialog
        open={confirmSendAll}
        title="Send all certificate emails?"
        message={`This will email certificates to ${toSend.length} participant(s) whose certificate is generated but not delivered yet. Already-sent certificates are skipped automatically.`}
        confirmLabel="Send All"
        tone="primary"
        busy={bulkBusy === "send"}
        onConfirm={() => void handleSendAll()}
        onCancel={() => setConfirmSendAll(false)}
      />
    </div>
  );
}
