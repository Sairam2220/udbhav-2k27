import { useEffect, useState } from "react";
import {
  AdminCard,
  Alert,
  EmptyState,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";
import { Pager } from "@/components/admin/Pager";
import { useLoad } from "@/hooks/useLoad";
import { formatDateTime, paymentApi } from "@/lib/adminApi";
import { emailTypeLabel } from "@/lib/adminLabels";

/** Every payment email, sent or failed. */
export function EmailHistory() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [typed]);
  const params = { page, status, search };
  const { data, error } = useLoad(
    () => paymentApi.emailHistory(params),
    JSON.stringify(params),
  );
  return (
    <AdminCard>
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_12rem]">
        <div>
          <label htmlFor="email-search" className={adminLabelClass}>
            Search
          </label>
          <input
            id="email-search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Team ID, recipient or sender"
            className={adminInputClass}
          />
        </div>
        <div>
          <label htmlFor="email-status" className={adminLabelClass}>
            Status
          </label>
          <select
            id="email-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={adminInputClass}
          >
            <option value="">All</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {!data ? (
        error ? null : (
          <EmptyState>Loading the emails…</EmptyState>
        )
      ) : data.emails.length === 0 ? (
        <EmptyState>
          {status || search
            ? "No emails match."
            : "No payment email has been sent yet."}
        </EmptyState>
      ) : (
        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Email history"
        >
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="px-3 py-2 font-medium">Team</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Recipient</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Sent by</th>
              </tr>
            </thead>
            <tbody>
              {data.emails.map((e) => (
                <tr key={e.id} className="border-t border-slate-800 align-top">
                  <td className="px-3 py-3 whitespace-nowrap text-white">
                    {e.team_code}
                  </td>
                  <td className="px-3 py-3 text-slate-200">
                    {emailTypeLabel(e.email_type)}
                    {e.is_resend ? " (resent)" : ""}
                  </td>
                  <td className="px-3 py-3 break-all text-slate-200">
                    {e.recipient_email}
                  </td>
                  <td className="max-w-64 px-3 py-3">
                    <StatusBadge status={e.status} />
                    <p className="mt-1 text-xs break-words text-slate-400">
                      {e.status === "failed"
                        ? e.last_error
                        : formatDateTime(e.sent_at ?? e.created_at)}
                    </p>
                  </td>
                  <td className="px-3 py-3 break-all text-slate-300">
                    {e.sent_by_email ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data ? (
        <Pager
          page={page}
          pages={Math.max(1, Math.ceil(data.total / data.pageSize))}
          total={data.total}
          pageSize={data.pageSize}
          setPage={setPage}
        />
      ) : null}
    </AdminCard>
  );
}
