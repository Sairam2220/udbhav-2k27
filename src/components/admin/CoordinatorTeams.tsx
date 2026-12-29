import { useMemo, useState } from "react";
import {
  AdminCard,
  EmptyState,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { Pager, usePager } from "@/components/admin/Pager";
import { type CoordinatorTeamRow } from "@/lib/adminApi";
import { STAGE_LABELS, domainName } from "@/lib/adminLabels";

/** Teams of the assigned domains; the server sends no other team. */
export function CoordinatorTeams({
  teams,
  domains,
  onOpenTeam,
}: {
  teams: CoordinatorTeamRow[];
  domains: readonly string[];
  onOpenTeam: (teamId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [domainId, setDomainId] = useState("");
  const [stage, setStage] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter(
      (t) =>
        (!domainId || t.domain_id === domainId) &&
        (!stage || t.stage === stage) &&
        (!q ||
          [t.team_id, t.team_name, t.problem_statement_id]
            .concat(t.team_members.map((m) => m.full_name))
            .some((v) => v.toLowerCase().includes(q))),
    );
  }, [teams, query, domainId, stage]);
  const { pageRows, pager } = usePager(filtered);
  const stages = [...new Set(teams.map((t) => t.stage))];

  return (
    <AdminCard>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="lead-team-search" className={adminLabelClass}>
            Search
          </label>
          <input
            id="lead-team-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Team ID, team, Avenger or PS ID"
            className={adminInputClass}
          />
        </div>
        <div>
          <label htmlFor="lead-team-domain" className={adminLabelClass}>
            Domain
          </label>
          <select
            id="lead-team-domain"
            value={domainId}
            onChange={(e) => setDomainId(e.target.value)}
            className={adminInputClass}
          >
            <option value="">All my domains</option>
            {domains.map((d) => (
              <option key={d} value={d}>
                {domainName(d)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="lead-team-stage" className={adminLabelClass}>
            Registration
          </label>
          <select
            id="lead-team-stage"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            className={adminInputClass}
          >
            <option value="">All</option>
            {stages.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
      {filtered.length === 0 ? (
        <EmptyState>
          {teams.length === 0
            ? "No teams have registered in your domains yet."
            : "No teams match."}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="px-3 py-2 font-medium">Team</th>
                <th className="px-3 py-2 font-medium">Domain</th>
                <th className="px-3 py-2 font-medium">Avengers</th>
                <th className="px-3 py-2 font-medium">Registration</th>
                <th className="px-3 py-2 font-medium">PPT</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {pageRows.map((t) => (
                <tr
                  key={t.id}
                  className="border-t border-slate-800 hover:bg-slate-800/30"
                >
                  <td className="px-3 py-3">
                    <p className="font-medium text-white">{t.team_name}</p>
                    <p className="text-xs text-slate-400">
                      {t.team_id} · {t.problem_statement_id}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-slate-200">
                    {domainName(t.domain_id)}
                  </td>
                  <td className="px-3 py-3 text-slate-200 tabular-nums">
                    {t.team_members.length} of {t.team_size}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={t.stage} />
                  </td>
                  <td className="px-3 py-3 text-slate-200">
                    {t.submission ? "Received" : "Pending"}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenTeam(t.id)}
                      className={secondaryButtonClass}
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager {...pager} />
    </AdminCard>
  );
}
