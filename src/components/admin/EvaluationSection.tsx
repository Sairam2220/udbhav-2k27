import { useMemo, useState } from "react";
import {
  AdminCard,
  EmptyState,
  StatCard,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
} from "@/components/admin/AdminShell";
import { Pager, usePager } from "@/components/admin/Pager";
import { formatDateTime, type Stage, type SubmissionRow } from "@/lib/adminApi";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { LEAD_ROLE, domainName } from "@/lib/adminLabels";

export interface EvaluationTeam {
  id: string;
  team_id: string;
  team_name: string;
  domain_id: string;
  stage: Stage;
  shortlisted_at: string | null;
}

/**
 * PPT status and evaluation. Admins see every domain; the server sends leads
 * only the teams of their assigned domains.
 */
export function EvaluationSection({
  teams,
  submissions,
  leadsByDomain,
  onOpenTeam,
}: {
  teams: EvaluationTeam[];
  submissions: SubmissionRow[];
  /** Names of the active leads per domain; leads do not get this list. */
  leadsByDomain?: Map<string, string[]>;
  onOpenTeam: (teamId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("all");
  const [status, setStatus] = useState("all");
  const byTeam = useMemo(
    () => new Map(submissions.map((s) => [s.team_id, s])),
    [submissions],
  );
  // Confirmed teams are expected to send a PPT; others only if they did.
  const relevant = useMemo(
    () => teams.filter((t) => t.stage === "CONFIRMED" || byTeam.has(t.id)),
    [teams, byTeam],
  );
  const statusOf = (id: string) =>
    byTeam.get(id)?.evaluation_status ?? "ppt_pending";
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return relevant.filter(
      (t) =>
        (!q ||
          t.team_id.toLowerCase().includes(q) ||
          t.team_name.toLowerCase().includes(q)) &&
        (domain === "all" || t.domain_id === domain) &&
        (status === "all" ||
          (byTeam.get(t.id)?.evaluation_status ?? "ppt_pending") === status),
    );
  }, [relevant, byTeam, search, domain, status]);
  const { pageRows, pager } = usePager(rows);
  const count = (s: string) =>
    relevant.filter((t) => statusOf(t.id) === s).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="PPTs pending"
          value={String(count("ppt_pending"))}
          tone={count("ppt_pending") ? "waiting" : "default"}
        />
        <StatCard label="PPTs received" value={String(submissions.length)} />
        <StatCard
          label="To evaluate"
          value={String(count("not_started") + count("in_review"))}
          hint={`${count("in_review")} in review`}
        />
        <StatCard
          label="Evaluated"
          value={String(count("completed"))}
          hint={`${submissions.filter((s) => s.recommended).length} recommended`}
        />
      </div>
      <AdminCard>
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="ppt-search" className={adminLabelClass}>
              Search
            </label>
            <input
              id="ppt-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Team ID or name"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="ppt-domain" className={adminLabelClass}>
              Domain
            </label>
            <select
              id="ppt-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All domains</option>
              {EVENT_DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ppt-status" className={adminLabelClass}>
              Status
            </label>
            <select
              id="ppt-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All</option>
              <option value="ppt_pending">PPT pending</option>
              <option value="not_started">Not started</option>
              <option value="in_review">In review</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>
        {rows.length === 0 ? (
          <EmptyState>
            {relevant.length === 0
              ? "Teams appear here once their registration is confirmed."
              : "No teams match."}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Team</th>
                  <th className="px-3 py-2 font-medium">Domain</th>
                  <th className="px-3 py-2 font-medium">PPT</th>
                  <th className="px-3 py-2 font-medium">Evaluation</th>
                  <th className="px-3 py-2 font-medium">Recommendation</th>
                  <th className="px-3 py-2 font-medium">Shortlisted</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((t) => {
                  const s = byTeam.get(t.id);
                  const leads = leadsByDomain?.get(t.domain_id);
                  return (
                    <tr
                      key={t.id}
                      className="border-t border-slate-800 align-top hover:bg-slate-800/30"
                    >
                      <td className="px-3 py-3">
                        <p className="font-medium text-white">{t.team_name}</p>
                        <p className="text-xs text-slate-400">{t.team_id}</p>
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {domainName(t.domain_id)}
                        {leadsByDomain ? (
                          <p className="text-xs text-slate-400">
                            {leads?.join(", ") ?? `No ${LEAD_ROLE} assigned`}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {s ? (
                          <>
                            Received
                            <p className="text-xs text-slate-400">
                              {formatDateTime(s.submitted_at)}
                            </p>
                          </>
                        ) : (
                          <span className="text-amber-200">Pending</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {s ? (
                          <>
                            <StatusBadge status={s.evaluation_status} />
                            {s.score !== null ? (
                              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                                {s.score} / 100
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {s?.recommended == null
                          ? "—"
                          : s.recommended
                            ? "Recommended"
                            : "Not recommended"}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {t.shortlisted_at ? "Yes" : "No"}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenTeam(t.id)}
                          className={primaryButtonClass}
                        >
                          {!s
                            ? "Add PPT"
                            : s.evaluation_status === "completed"
                              ? "Open"
                              : "Evaluate"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...pager} />
      </AdminCard>
    </div>
  );
}
