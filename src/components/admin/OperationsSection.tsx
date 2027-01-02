import { CircleCheck, CircleX, RefreshCw, TriangleAlert } from "lucide-react";
import {
  AdminCard,
  Alert,
  EmptyState,
  StatusBadge,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { functionLabel } from "@/lib/adminLabels";
import { useLoad } from "@/hooks/useLoad";
import {
  formatBytes,
  formatDateTime,
  type ApiResult,
  type Health,
  type OperationsData,
  type ServiceCheck,
} from "@/lib/adminApi";

const HEALTH: Record<
  Health,
  { label: string; color: string; icon: typeof CircleCheck }
> = {
  healthy: { label: "Healthy", color: "text-emerald-300", icon: CircleCheck },
  warning: { label: "Warning", color: "text-amber-300", icon: TriangleAlert },
  failed: { label: "Failed", color: "text-rose-300", icon: CircleX },
};

/** Live technical status. Read-only for both roles. */
export function OperationsSection({
  load,
}: {
  load: () => Promise<ApiResult<OperationsData>>;
}) {
  const { data, error, loading, reload } = useLoad(load);
  if (!data)
    return error ? (
      <Alert tone="error">{error}</Alert>
    ) : (
      <EmptyState>Checking every service…</EmptyState>
    );
  const checks = [...data.services, ...data.functions];
  const failed = checks.filter((c) => c.status === "failed").length;
  const warnings = checks.filter((c) => c.status === "warning").length;
  const number = (n: number | null) => (n === null ? "Unavailable" : n);

  return (
    <div className="space-y-5">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-semibold text-white">
            {failed
              ? `${failed} ${failed === 1 ? "service has" : "services have"} failed`
              : warnings
                ? `${warnings} ${warnings === 1 ? "service needs" : "services need"} attention`
                : "Everything is working"}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Checked {formatDateTime(data.checkedAt)}. {data.errors24h} errors in
            the last 24 hours.
          </p>
        </div>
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
          {loading ? "Checking…" : "Check again"}
        </button>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <AdminCard title="Services">
          <CheckList checks={data.services} />
        </AdminCard>
        <AdminCard title="Edge Functions">
          <CheckList checks={data.functions} />
        </AdminCard>
      </div>

      <AdminCard
        title="Recent technical events"
        subtitle="Errors, and repeated or duplicate submissions that were refused."
      >
        {!data.eventsAvailable ? (
          <Alert tone="error">The event log could not be read.</Alert>
        ) : data.events.length === 0 ? (
          <EmptyState>No events recorded.</EmptyState>
        ) : (
          <div
            className="max-h-96 overflow-auto"
            tabIndex={0}
            role="region"
            aria-label="Event log"
          >
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="sticky top-0 bg-slate-900 text-xs text-slate-400">
                <tr>
                  <th className="py-2 pr-3 font-medium">Time</th>
                  <th className="py-2 pr-3 font-medium">Source</th>
                  <th className="py-2 pr-3 font-medium">Level</th>
                  <th className="py-2 font-medium">Message</th>
                </tr>
              </thead>
              <tbody>
                {data.events.map((e) => (
                  <tr
                    key={e.id}
                    className="border-t border-slate-800 align-top"
                  >
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-300">
                      {formatDateTime(e.created_at)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-200">
                      {functionLabel(e.source)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={e.level} />
                    </td>
                    <td className="py-2.5 text-slate-200">
                      {e.message}
                      {e.status_code ? (
                        <span className="text-slate-400">
                          {" "}
                          (HTTP {e.status_code})
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <AdminCard title="Emails">
          <Facts
            rows={[
              ["Sent", number(data.email.sent)],
              ["Failed", number(data.email.failed)],
              [
                "In progress",
                number(
                  data.email.pending === null || data.email.sending === null
                    ? null
                    : data.email.pending + data.email.sending,
                ),
              ],
            ]}
          />
        </AdminCard>
        <AdminCard title="Certificates">
          <Facts
            rows={[
              ["Generated", number(data.certificates.generated)],
              ["Generation failed", number(data.certificates.failed)],
              ["Emailed", number(data.certificates.emailed)],
              ["Email failed", number(data.certificates.emailFailed)],
            ]}
          />
        </AdminCard>
        <AdminCard title="PPTs">
          <Facts
            rows={[
              ["Received", number(data.ppt.received)],
              ["Uploaded files", number(data.ppt.uploaded)],
            ]}
          />
        </AdminCard>
        <AdminCard title="Storage">
          {data.storage.length === 0 ? (
            <p className="text-sm text-slate-400">Usage is not available.</p>
          ) : (
            <Facts
              rows={data.storage.map((s) => [
                s.bucket.replace(/-/g, " "),
                `${s.files} files, ${formatBytes(s.bytes)}`,
              ])}
            />
          )}
        </AdminCard>
      </div>

      {data.emailFailures.length > 0 ? (
        <AdminCard title="Failed emails">
          <ul className="divide-y divide-slate-800 text-sm">
            {data.emailFailures.map((f) => (
              <li key={f.id} className="py-2.5 first:pt-0 last:pb-0">
                <span className="text-white">
                  {f.team_code ?? "No team"}: {f.email_type.replace(/_/g, " ")}
                </span>
                <span className="block text-slate-400">
                  {formatDateTime(f.updated_at)}. {f.last_error}
                </span>
              </li>
            ))}
          </ul>
        </AdminCard>
      ) : null}
    </div>
  );
}

function CheckList({ checks }: { checks: ServiceCheck[] }) {
  return (
    <ul className="divide-y divide-slate-800">
      {checks.map((c) => {
        const { label, color, icon: Icon } = HEALTH[c.status];
        return (
          <li
            key={c.id}
            className="flex items-start justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0"
          >
            <span className="min-w-0">
              <span className="font-medium text-white">
                {functionLabel(c.label)}
              </span>
              <span className="block text-slate-400">
                {c.detail}
                {c.latencyMs !== undefined ? ` in ${c.latencyMs} ms` : ""}
              </span>
            </span>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 font-medium ${color}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Facts({ rows }: { rows: [string, string | number][] }) {
  return (
    <dl className="space-y-2 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-slate-400 first-letter:uppercase">{label}</dt>
          <dd className="text-right font-medium text-white tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
