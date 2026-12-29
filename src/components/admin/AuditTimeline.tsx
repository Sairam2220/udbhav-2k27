import { EmptyState } from "@/components/admin/AdminShell";
import { formatDateTime, type AuditEntry } from "@/lib/adminApi";
import {
  actionLabel,
  auditChanges,
  auditNote,
  roleLabel,
} from "@/lib/adminLabels";

/** History of one record, newest first. */
export function AuditTimeline({
  entries,
  showTeam = false,
}: {
  entries: AuditEntry[];
  /** For lists that mix several teams. */
  showTeam?: boolean;
}) {
  if (entries.length === 0) return <EmptyState>No activity yet.</EmptyState>;
  return (
    <ol className="space-y-4">
      {entries.map((entry) => (
        <li key={entry.id} className="border-l-2 border-slate-700 pl-4">
          <p className="text-sm font-medium text-white">
            {actionLabel(entry.action)}
            {showTeam && typeof entry.details?.team_id === "string"
              ? `: ${entry.details.team_id}`
              : ""}
          </p>
          <p className="text-xs text-slate-400">
            {formatDateTime(entry.created_at)} ·{" "}
            {entry.actor_role === "system"
              ? "Submitted by the team"
              : `${entry.actor_email ?? "Unknown"} (${roleLabel(entry.actor_role)})`}
          </p>
          {auditChanges(entry).map((line) => (
            <p key={line} className="mt-1 text-sm break-words text-slate-300">
              {line}
            </p>
          ))}
          {auditNote(entry) ? (
            <p className="mt-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm whitespace-pre-line text-slate-200">
              {auditNote(entry)}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
