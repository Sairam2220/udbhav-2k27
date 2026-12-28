import { useMemo } from "react";
import { AdminCard, StatCard } from "@/components/admin/AdminShell";
import {
  downloadCsv,
  type AdminMemberRow,
  type AdminPaymentRow,
  type AdminTeamRow,
} from "@/lib/adminApi";
import {
  OFFICIAL_DOMAINS,
  getDomainById,
  getProblemStatementById,
} from "@/data/problemStatements";
import { Download, Users } from "lucide-react";

interface Props {
  mode: "domains" | "problem-statements";
  teams: AdminTeamRow[];
  members: AdminMemberRow[];
  payments: AdminPaymentRow[];
}

export function AnalyticsSection({ mode, teams, members, payments }: Props) {
  const approvedTeamIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of payments)
      if (p.payment_status === "approved") set.add(p.team_id);
    return set;
  }, [payments]);

  const participantsByTeam = useMemo(() => {
    const m = new Map<string, number>();
    for (const mem of members)
      m.set(mem.team_id, (m.get(mem.team_id) ?? 0) + 1);
    return m;
  }, [members]);

  const domainRows = useMemo(() => {
    const map = new Map<
      string,
      {
        domainId: string;
        teams: number;
        participants: number;
        approved: number;
      }
    >();
    for (const d of OFFICIAL_DOMAINS) {
      map.set(d.id, { domainId: d.id, teams: 0, participants: 0, approved: 0 });
    }
    for (const t of teams) {
      const row = map.get(t.domain_id) ?? {
        domainId: t.domain_id,
        teams: 0,
        participants: 0,
        approved: 0,
      };
      row.teams += 1;
      row.participants += participantsByTeam.get(t.id) ?? 0;
      if (approvedTeamIds.has(t.id)) row.approved += 1;
      map.set(t.domain_id, row);
    }
    return Array.from(map.values()).sort((a, b) => b.teams - a.teams);
  }, [teams, participantsByTeam, approvedTeamIds]);

  const psRows = useMemo(() => {
    const map = new Map<
      string,
      { psId: string; domainId: string; teams: number }
    >();
    for (const t of teams) {
      const row = map.get(t.problem_statement_id) ?? {
        psId: t.problem_statement_id,
        domainId: t.domain_id,
        teams: 0,
      };
      row.teams += 1;
      map.set(t.problem_statement_id, row);
    }
    return Array.from(map.values()).sort((a, b) => b.teams - a.teams);
  }, [teams]);

  const maxDomainTeams = Math.max(1, ...domainRows.map((r) => r.teams));
  const maxPsTeams = Math.max(1, ...psRows.map((r) => r.teams));

  const exportDomainCsv = () => {
    downloadCsv(
      `udbhav-domain-analysis-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        ["Domain ID", "Domain Name", "Teams", "Participants", "Approved Teams"],
        ...domainRows.map((r) => [
          r.domainId,
          getDomainById(r.domainId)?.name ?? r.domainId,
          r.teams,
          r.participants,
          r.approved,
        ]),
      ],
    );
  };
  const exportPsCsv = () => {
    downloadCsv(
      `udbhav-ps-analysis-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        ["PS ID", "Problem Statement", "Domain", "Teams"],
        ...psRows.map((r) => [
          r.psId,
          getProblemStatementById(r.psId)?.title ?? r.psId,
          getDomainById(r.domainId)?.shortName ?? r.domainId,
          r.teams,
        ]),
      ],
    );
  };

  if (mode === "domains") {
    const totalTeams = domainRows.reduce((s, r) => s + r.teams, 0);
    const totalParticipants = domainRows.reduce(
      (s, r) => s + r.participants,
      0,
    );
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Domains Tracked"
            value={String(OFFICIAL_DOMAINS.length)}
            icon={Users}
            tone="emerald"
          />
          <StatCard
            label="Teams Across Domains"
            value={String(totalTeams)}
            icon={Users}
            tone="sky"
          />
          <StatCard
            label="Participants Across Domains"
            value={String(totalParticipants)}
            icon={Users}
            tone="emerald"
          />
        </div>
        <AdminCard
          title="Domain-wise Registered Teams"
          subtitle="Teams and participants per official UDBHAV 2K27 domain."
          actions={
            <button
              type="button"
              onClick={exportDomainCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
            </button>
          }
        >
          <div className="space-y-4">
            {domainRows.map((r) => {
              const d = getDomainById(r.domainId);
              return (
                <div key={r.domainId}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-200">
                      {d?.name ?? r.domainId}
                    </span>
                    <span className="text-xs text-slate-400">
                      {r.teams} teams · {r.participants} participants ·{" "}
                      {r.approved} approved
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                      style={{ width: `${(r.teams / maxDomainTeams) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </AdminCard>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminCard
        title="Problem Statement Analytics"
        subtitle="Teams per problem statement (official PS ID and title)."
        actions={
          <button
            type="button"
            onClick={exportPsCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
          </button>
        }
      >
        {psRows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            No problem statement selections yet.
          </p>
        ) : (
          <div className="space-y-4">
            {psRows.map((r) => {
              const ps = getProblemStatementById(r.psId);
              return (
                <div key={r.psId}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-slate-200">
                      <span className="mr-2 font-mono text-xs text-emerald-300">
                        {r.psId}
                      </span>
                      {ps?.title ?? "Unknown problem statement"}
                    </span>
                    <span className="text-xs text-slate-400">
                      {getDomainById(r.domainId)?.shortName ?? r.domainId} ·{" "}
                      {r.teams} teams
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400"
                      style={{ width: `${(r.teams / maxPsTeams) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
