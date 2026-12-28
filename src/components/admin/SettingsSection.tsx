import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AdminCard, Alert } from "@/components/admin/AdminShell";
import { adminApi, formatDateTime, type AuditEntry } from "@/lib/adminApi";

export function SettingsSection() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.auditList();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load audit log.");
      return;
    }
    setEntries(res.data.entries);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      {error ? <Alert tone="error">{error}</Alert> : null}

      <AdminCard title="System Information">
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
            <dt className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
              Admin Interface
            </dt>
            <dd className="mt-1 text-slate-200">
              /admin · Supabase Auth + admin_users allow-list
            </dd>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
            <dt className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
              Coordinator Interface
            </dt>
            <dd className="mt-1 text-slate-200">
              /task_adder · separate coordinator accounts
            </dd>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
            <dt className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
              Payment Approval
            </dt>
            <dd className="mt-1 text-slate-200">
              Admin only · updates payment + registration status
            </dd>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
            <dt className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
              Public Visibility
            </dt>
            <dd className="mt-1 text-slate-200">
              Only approved + published + in date range
            </dd>
          </div>
        </dl>
      </AdminCard>

      <AdminCard
        title="Audit Log"
        subtitle="Recent important admin actions (latest 100)."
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
        {loading && entries.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading…</p>
        ) : entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            No audit entries yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[42rem] text-left text-sm">
              <thead className="bg-slate-900/80 text-[11px] tracking-wide text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3 font-medium">Time</th>
                  <th className="px-3 py-3 font-medium">Actor</th>
                  <th className="px-3 py-3 font-medium">Action</th>
                  <th className="px-3 py-3 font-medium">Entity</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-t border-slate-800/70">
                    <td className="px-3 py-2.5 text-xs text-slate-400">
                      {formatDateTime(e.created_at)}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-300">
                      {e.actor_email ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-emerald-300">
                      {e.action}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-400">
                      {e.entity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
