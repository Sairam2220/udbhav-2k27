import { useEffect, useState } from "react";
import {
  AdminCard,
  Alert,
  EmptyState,
  adminInputClass,
  adminLabelClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { useLoad } from "@/hooks/useLoad";
import { adminApi, formatDateTime } from "@/lib/adminApi";
import {
  LEAD_ROLE,
  VERIFIER_ROLE,
  actionLabel,
  auditChanges,
  auditNote,
  entityLabel,
  roleLabel,
} from "@/lib/adminLabels";

/** Append-only record of who did what. The database refuses edits. */
export function AuditSection() {
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [typed]);
  const params = { page, role, search, from, to };
  const { data, error, loading } = useLoad(
    () => adminApi.auditList(params),
    JSON.stringify(params),
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filter = (apply: (value: string) => void) => (value: string) => {
    apply(value);
    setPage(1);
  };

  return (
    <AdminCard subtitle="Entries cannot be edited or deleted." title="Activity">
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="audit-search" className={adminLabelClass}>
            Search
          </label>
          <input
            id="audit-search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Email, action, Team ID or record ID"
            className={adminInputClass}
          />
        </div>
        <div>
          <label htmlFor="audit-role" className={adminLabelClass}>
            Role
          </label>
          <select
            id="audit-role"
            value={role}
            onChange={(e) => filter(setRole)(e.target.value)}
            className={adminInputClass}
          >
            <option value="">All</option>
            <option value="admin">Admin</option>
            <option value="lab_tech_lead">{LEAD_ROLE}</option>
            <option value="payment_verifier">{VERIFIER_ROLE}</option>
            <option value="system">Team submissions</option>
          </select>
        </div>
        <div>
          <label htmlFor="audit-from" className={adminLabelClass}>
            From
          </label>
          <input
            id="audit-from"
            type="date"
            value={from}
            onChange={(e) => filter(setFrom)(e.target.value)}
            className={adminInputClass}
          />
        </div>
        <div>
          <label htmlFor="audit-to" className={adminLabelClass}>
            To
          </label>
          <input
            id="audit-to"
            type="date"
            value={to}
            onChange={(e) => filter(setTo)(e.target.value)}
            className={adminInputClass}
          />
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {!data ? (
        loading ? (
          <EmptyState>Loading the audit log…</EmptyState>
        ) : null
      ) : data.entries.length === 0 ? (
        <EmptyState>No entries match.</EmptyState>
      ) : (
        <div
          aria-busy={loading}
          tabIndex={0}
          role="region"
          aria-label="Activity"
          className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}
        >
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="px-3 py-2 font-medium">Time</th>
                <th className="px-3 py-2 font-medium">User</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">Record</th>
                <th className="px-3 py-2 font-medium">Change</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e) => {
                const code = e.details?.team_id;
                const note = auditNote(e);
                return (
                  <tr
                    key={e.id}
                    className="border-t border-slate-800 align-top"
                  >
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-300">
                      {formatDateTime(e.created_at)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-200">
                      {e.actor_email ?? "Team"}
                      <span className="block text-xs text-slate-400">
                        {roleLabel(e.actor_role)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-white">
                      {actionLabel(e.action)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">
                      {typeof code === "string" ? code : entityLabel(e.entity)}
                      <span className="block max-w-44 truncate font-mono text-xs text-slate-500">
                        {e.entity_id}
                      </span>
                    </td>
                    <td className="max-w-md px-3 py-2.5 break-words text-slate-300">
                      {auditChanges(e).map((line) => (
                        <p key={line}>{line}</p>
                      ))}
                      {note ? <p className="text-slate-400">{note}</p> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {data && pages > 1 ? (
        <nav
          aria-label="Audit log pages"
          className="mt-4 flex items-center justify-end gap-3 text-sm text-slate-300"
        >
          <button
            type="button"
            disabled={page === 1 || loading}
            onClick={() => setPage(page - 1)}
            className={secondaryButtonClass}
          >
            Previous
          </button>
          Page {page} of {pages}
          <button
            type="button"
            disabled={page >= pages || loading}
            onClick={() => setPage(page + 1)}
            className={secondaryButtonClass}
          >
            Next
          </button>
        </nav>
      ) : null}
    </AdminCard>
  );
}
