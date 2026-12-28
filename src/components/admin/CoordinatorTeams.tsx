import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  Alert,
  StatusBadge,
  adminInputClass,
} from "@/components/admin/AdminShell";
import { findDomain, findProblemStatement } from "@/data/heroDomains";
import {
  coordinatorApi,
  formatDateTime,
  type CoordinatorTeamRow,
} from "@/lib/adminApi";

const PAGE_SIZE = 20;

/** Read-only list of teams in the domains an admin assigned to the coordinator. */
export function CoordinatorTeams({ domains }: { domains: readonly string[] }) {
  const [teams, setTeams] = useState<CoordinatorTeamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [domainId, setDomainId] = useState("");
  const [page, setPage] = useState(1);
  const hasDomains = domains.length > 0;

  const load = useCallback(async () => {
    setLoading(true);
    const res = await coordinatorApi.teamsList();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load teams.");
      return;
    }
    setError(null);
    setTeams(res.data.teams);
  }, []);

  useEffect(() => {
    if (hasDomains) void load();
  }, [hasDomains, load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter(
      (t) =>
        (!domainId || t.domain_id === domainId) &&
        (!q ||
          [t.team_id, t.team_name, t.problem_statement_id]
            .concat(t.team_members.map((m) => m.full_name))
            .some((v) => v.toLowerCase().includes(q))),
    );
  }, [teams, query, domainId]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered.slice(
    (current - 1) * PAGE_SIZE,
    current * PAGE_SIZE,
  );

  return (
    <section
      aria-labelledby="coordinator-teams-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="coordinator-teams-heading"
            className="font-display text-lg font-semibold text-white"
          >
            Teams in My Domains
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {hasDomains
              ? domains.map((d) => findDomain(d)?.name ?? d).join(", ")
              : "No domains are assigned to you yet. Ask an admin for access."}
          </p>
        </div>
        {hasDomains ? (
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh teams
          </button>
        ) : null}
      </div>

      {hasDomains ? (
        <>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_16rem]">
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              aria-label="Search teams"
              placeholder="Search by Team ID, team, member or PS ID"
              className={adminInputClass}
            />
            <select
              value={domainId}
              onChange={(e) => {
                setDomainId(e.target.value);
                setPage(1);
              }}
              aria-label="Filter teams by domain"
              className={adminInputClass}
            >
              <option value="">All my domains</option>
              {domains.map((d) => (
                <option key={d} value={d}>
                  {findDomain(d)?.name ?? d}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 space-y-2">
            {error ? <Alert tone="error">{error}</Alert> : null}
            {loading && teams.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Loading…
              </p>
            ) : !error && filtered.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
                {teams.length === 0
                  ? "No teams have registered in your domains yet."
                  : "No teams match your search."}
              </p>
            ) : null}
            {visible.map((team) => (
              <details
                key={team.id}
                className="rounded-xl border border-slate-800 bg-slate-950/40"
              >
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                  <span className="font-mono text-emerald-300">
                    {team.team_id}
                  </span>
                  <span className="font-medium text-slate-100">
                    {team.team_name}
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {team.problem_statement_id}
                  </span>
                  <span className="ml-auto">
                    <StatusBadge status={team.registration_status} />
                  </span>
                </summary>
                <div className="border-t border-slate-800 px-4 py-3 text-sm text-slate-300">
                  <p>
                    {findProblemStatement(team.problem_statement_id)?.title ??
                      team.problem_statement_id}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {findDomain(team.domain_id)?.name ?? team.domain_id} ·
                    Registered {formatDateTime(team.created_at)}
                  </p>
                  <ol className="mt-3 space-y-1.5">
                    {[...team.team_members]
                      .sort((a, b) => a.member_number - b.member_number)
                      .map((m) => (
                        <li key={m.member_number}>
                          {m.full_name}
                          <span className="text-slate-500">
                            {" "}
                            · {m.year_of_study} · {m.branch} ·{" "}
                            {m.college_type === "Other"
                              ? m.college_name
                              : m.college_type}
                          </span>
                        </li>
                      ))}
                  </ol>
                </div>
              </details>
            ))}
          </div>

          {pages > 1 ? (
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
              <span>
                Page {current} of {pages} · {filtered.length} teams
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  disabled={current === 1}
                  onClick={() => setPage(current - 1)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={current === pages}
                  onClick={() => setPage(current + 1)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  Next
                </button>
              </span>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
