import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Mail,
  RefreshCw,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import {
  AdminCard,
  Alert,
  StatCard,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";
import {
  emailAdminApi,
  formatDateTime,
  type EmailLogRow,
  type EmailStats,
} from "@/lib/adminApi";

const EMAIL_TYPE_LABELS: Record<string, string> = {
  registration_confirmation: "Registration Confirmation",
  payment_approved: "Payment Approved",
  payment_rejected: "Payment Rejected",
  test: "Test Email",
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "sent", label: "Sent" },
  { value: "pending", label: "Pending" },
  { value: "sending", label: "Sending" },
  { value: "failed", label: "Failed" },
];

const TYPE_OPTIONS = [
  { value: "", label: "All types" },
  { value: "registration_confirmation", label: "Registration Confirmation" },
  { value: "payment_approved", label: "Payment Approved" },
  { value: "payment_rejected", label: "Payment Rejected" },
  { value: "test", label: "Test Email" },
];

const PAGE_SIZE = 50;

export function EmailManagementSection() {
  const [logs, setLogs] = useState<EmailLogRow[]>([]);
  const [stats, setStats] = useState<EmailStats>({
    total: 0,
    pending: 0,
    sending: 0,
    sent: 0,
    failed: 0,
  });
  const [smtpConfigured, setSmtpConfigured] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [testTo, setTestTo] = useState("");
  const [testBusy, setTestBusy] = useState(false);

  const load = useCallback(
    async (opts?: { page?: number }) => {
      setLoading(true);
      setError(null);
      const res = await emailAdminApi.list({
        status: statusFilter || undefined,
        type: typeFilter || undefined,
        search: search.trim() || undefined,
        page: opts?.page ?? page,
        pageSize: PAGE_SIZE,
      });
      setLoading(false);
      if (!res.ok) {
        setError(res.errors[0] ?? "Could not load email logs.");
        return;
      }
      setLogs(res.data.logs);
      setStats(res.data.stats);
      setSmtpConfigured(res.data.smtpConfigured);
      setTotal(res.data.total);
    },
    [search, statusFilter, typeFilter, page],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const flash = (msg: string) => {
    setSuccess(msg);
    setError(null);
    window.setTimeout(() => setSuccess((s) => (s === msg ? null : s)), 5000);
  };

  const handleRetry = async (log: EmailLogRow) => {
    setRetryingId(log.id);
    setError(null);
    const res = await emailAdminApi.retry(log.id);
    setRetryingId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not retry email.");
      await load();
      return;
    }
    flash(
      res.data.status === "skipped"
        ? `Email to ${log.recipient_email} was already sent, so it was not sent again.`
        : `Email to ${log.recipient_email} sent successfully.`,
    );
    await load();
  };

  const handleTestSend = async () => {
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(testTo.trim())) {
      setError("Enter a valid email address for the test send.");
      return;
    }
    setTestBusy(true);
    const res = await emailAdminApi.testSend(testTo.trim());
    setTestBusy(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not send the test email.");
      await load();
      return;
    }
    flash(`Test email sent to ${testTo.trim()}.`);
    await load();
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const changeFilter = (setter: (v: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      {!smtpConfigured ? (
        <Alert tone="error">
          Gmail SMTP is not configured. Set the <code>GMAIL_USERNAME</code> and{" "}
          <code>GMAIL_APP_PASSWORD</code> Supabase function secrets, then
          redeploy <code>submit-registration</code>, <code>admin-payment</code>{" "}
          and <code>email-admin</code>. Emails will be recorded as{" "}
          <strong>Failed</strong> until then and can be retried here.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Emails"
          value={String(stats.total)}
          icon={Mail}
          tone="sky"
        />
        <StatCard
          label="Sent"
          value={String(stats.sent)}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Pending / Sending"
          value={String(stats.pending + stats.sending)}
          icon={Clock3}
          tone="amber"
        />
        <StatCard
          label="Failed"
          value={String(stats.failed)}
          icon={XCircle}
          tone="rose"
        />
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}

      <AdminCard
        title="Test Email"
        subtitle="Send a test email to confirm Gmail SMTP delivery works before relying on automated notifications."
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="email-test-to" className={adminLabelClass}>
              Recipient email
            </label>
            <input
              id="email-test-to"
              type="email"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder="you@example.com"
              className={adminInputClass}
            />
          </div>
          <button
            type="button"
            onClick={() => void handleTestSend()}
            disabled={testBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
          >
            {testBusy ? (
              <LoaderCircle
                className="h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            {testBusy ? "Sending…" : "Send Test Email"}
          </button>
        </div>
      </AdminCard>

      <AdminCard
        title="Email Logs"
        subtitle="Delivery log for registration confirmations and payment decisions. Failed emails can be retried safely."
        actions={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => changeFilter(setSearch, e.target.value)}
            placeholder="Search recipient, team or subject…"
            className="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/30 focus:outline-none"
          />
          <select
            value={statusFilter}
            onChange={(e) => changeFilter(setStatusFilter, e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => changeFilter(setTypeFilter, e.target.value)}
            aria-label="Filter by email type"
            className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500/60 focus:outline-none"
          >
            {TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="flex items-center gap-2 rounded-xl border border-dashed border-slate-700 p-6 text-sm text-slate-400">
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading email logs…
          </p>
        ) : logs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            No email logs match the current filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="py-2 pr-4 font-medium">Recipient</th>
                  <th className="py-2 pr-4 font-medium">Email Type</th>
                  <th className="py-2 pr-4 font-medium">Subject</th>
                  <th className="py-2 pr-4 font-medium">Timestamp</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Details</th>
                  <th className="py-2 pr-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="border-b border-slate-800/60 align-top last:border-0"
                  >
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-200">
                        {log.recipient_name || "—"}
                      </p>
                      <p className="text-xs text-slate-400">
                        {log.recipient_email}
                      </p>
                      {log.team_code ? (
                        <p className="font-mono text-[11px] text-emerald-300">
                          {log.team_code}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-300">
                      {EMAIL_TYPE_LABELS[log.email_type] ?? log.email_type}
                    </td>
                    <td className="max-w-[220px] py-3 pr-4 text-xs text-slate-400">
                      {log.subject}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-400">
                      {formatDateTime(log.created_at)}
                      {log.sent_at ? (
                        <p className="text-[11px] text-slate-500">
                          Sent {formatDateTime(log.sent_at)}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={log.status} />
                      {log.attempts > 1 ? (
                        <p className="mt-1 text-[11px] text-slate-500">
                          {log.attempts} attempts
                        </p>
                      ) : null}
                    </td>
                    <td className="max-w-[220px] py-3 pr-4 text-[11px] text-rose-300">
                      {log.last_error ?? ""}
                    </td>
                    <td className="py-3 pr-4">
                      {log.status === "failed" || log.status === "pending" ? (
                        <button
                          type="button"
                          onClick={() => void handleRetry(log)}
                          disabled={retryingId === log.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-50"
                        >
                          {retryingId === log.id ? (
                            <LoaderCircle
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <RotateCcw
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          )}
                          {retryingId === log.id ? "Retrying…" : "Retry"}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-600">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
            <span>
              Page {page} of {totalPages} · {total} total
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(1, page - 1);
                  setPage(next);
                  void load({ page: next });
                }}
                disabled={page <= 1 || loading}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(totalPages, page + 1);
                  setPage(next);
                  void load({ page: next });
                }}
                disabled={page >= totalPages || loading}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </AdminCard>
    </div>
  );
}
