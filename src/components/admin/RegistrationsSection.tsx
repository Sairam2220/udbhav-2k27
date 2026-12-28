import { useMemo, useState } from "react";
import { Download, Eye, Filter, Search, X } from "lucide-react";
import {
  AdminCard,
  Alert,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";
import { Pager, usePager } from "@/components/admin/Pager";
import {
  adminApi,
  downloadCsv,
  formatDate,
  formatDateTime,
  paymentsByTeam,
  type AdminMemberRow,
  type AdminPaymentRow,
  type AdminTeamRow,
} from "@/lib/adminApi";
import {
  ALL_DOMAINS,
  findDomain,
  findProblemStatement,
} from "@/data/heroDomains";
import { memberHeading, PAYMENT_STATUS_LABELS } from "@/lib/registration/data";
import type { PaymentStatus } from "@/lib/registration/data";

interface Props {
  data: {
    teams: AdminTeamRow[];
    members: AdminMemberRow[];
    payments: AdminPaymentRow[];
  };
  onRefresh: () => void;
}

export function RegistrationsSection({ data, onRefresh }: Props) {
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("all");
  const [status, setStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedTeam, setSelectedTeam] = useState<AdminTeamRow | null>(null);

  const [shortlist, setShortlist] = useState("all");
  const [busyTeam, setBusyTeam] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const paymentByTeam = useMemo(
    () => paymentsByTeam(data.payments, 1),
    [data.payments],
  );
  const round2ByTeam = useMemo(
    () => paymentsByTeam(data.payments, 2),
    [data.payments],
  );

  const handleShortlist = async (team: AdminTeamRow) => {
    setBusyTeam(team.id);
    setError(null);
    const res = await adminApi.teamShortlist(team.id, !team.shortlisted_at);
    setBusyTeam(null);
    if (res.ok) onRefresh();
    else setError(res.errors[0] ?? "Could not update the shortlist.");
  };

  const leadersByTeam = useMemo(() => {
    const m = new Map<string, AdminMemberRow>();
    for (const mem of data.members)
      if (mem.member_number === 1) m.set(mem.team_id, mem);
    return m;
  }, [data.members]);

  const membersByTeam = useMemo(() => {
    const m = new Map<string, AdminMemberRow[]>();
    for (const mem of data.members) {
      const arr = m.get(mem.team_id) ?? [];
      arr.push(mem);
      m.set(mem.team_id, arr);
    }
    for (const arr of m.values())
      arr.sort((a, b) => a.member_number - b.member_number);
    return m;
  }, [data.members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.teams
      .filter((t) => {
        const leader = leadersByTeam.get(t.id);
        const pay = paymentByTeam.get(t.id);
        const matchesQuery =
          !q ||
          t.team_id.toLowerCase().includes(q) ||
          t.team_name.toLowerCase().includes(q) ||
          (leader?.full_name ?? "").toLowerCase().includes(q) ||
          t.problem_statement_id.toLowerCase().includes(q);
        const matchesDomain = domain === "all" || t.domain_id === domain;
        const matchesStatus =
          status === "all" || (pay?.payment_status ?? "pending") === status;
        const matchesShortlist =
          shortlist === "all" ||
          Boolean(t.shortlisted_at) === (shortlist === "yes");
        // The date picker means calendar days in India.
        const created = new Date(t.created_at).toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
        });
        const matchesFrom = !dateFrom || created >= dateFrom;
        const matchesTo = !dateTo || created <= dateTo;
        return (
          matchesQuery &&
          matchesDomain &&
          matchesStatus &&
          matchesShortlist &&
          matchesFrom &&
          matchesTo
        );
      })
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }, [
    data.teams,
    leadersByTeam,
    paymentByTeam,
    search,
    domain,
    status,
    shortlist,
    dateFrom,
    dateTo,
  ]);
  const { pageRows, pager } = usePager(filtered);

  const clearFilters = () => {
    setSearch("");
    setDomain("all");
    setStatus("all");
    setShortlist("all");
    setDateFrom("");
    setDateTo("");
  };

  const handleExportCsv = () => {
    const rows: (string | number | null)[][] = [
      [
        "Team ID",
        "Team Name",
        "Team Size",
        "Team Leader",
        "Leader Email",
        "Domain",
        "PS ID",
        "Problem Statement",
        "Registration Date",
        "Round 1 Payment",
        "Round 1 Amount",
        "Shortlisted for Round 2",
        "Round 2 Payment",
        "Round 2 Amount",
      ],
      ...filtered.map((t) => {
        const leader = leadersByTeam.get(t.id);
        const pay = paymentByTeam.get(t.id);
        const round2 = round2ByTeam.get(t.id);
        return [
          t.team_id,
          t.team_name,
          t.team_size,
          leader?.full_name ?? "",
          leader?.email ?? "",
          findDomain(t.domain_id)?.name ?? t.domain_id,
          t.problem_statement_id,
          findProblemStatement(t.problem_statement_id)?.title ?? "",
          t.created_at,
          PAYMENT_STATUS_LABELS[
            (pay?.payment_status ?? "pending") as PaymentStatus
          ] ?? "Pending",
          pay?.amount ?? "",
          t.shortlisted_at ? "Yes" : "No",
          round2
            ? (PAYMENT_STATUS_LABELS[round2.payment_status as PaymentStatus] ??
              round2.payment_status)
            : "",
          round2?.amount ?? "",
        ];
      }),
    ];
    downloadCsv(
      `udbhav-registrations-${new Date().toISOString().slice(0, 10)}.csv`,
      rows,
    );
  };

  const handleExportParticipants = () => {
    const rows: (string | number | null)[][] = [
      [
        "Team ID",
        "Team Name",
        "Member",
        "Full Name",
        "Year of Study",
        "Branch",
        "Registration Number",
        "Email",
        "College",
        "WhatsApp Mobile",
        "Alternate Mobile",
      ],
    ];
    for (const t of filtered) {
      for (const m of membersByTeam.get(t.id) ?? []) {
        rows.push([
          t.team_id,
          t.team_name,
          m.member_number === 1
            ? "AVENGER-1 (Team Leader)"
            : `AVENGER-${m.member_number}`,
          m.full_name,
          m.year_of_study,
          m.branch,
          m.registration_number,
          m.email,
          m.college_type === "Other" ? (m.college_name ?? "") : "SRKR",
          // Mobile numbers ONLY ever exported for the leader.
          m.member_number === 1 ? (m.whatsapp_mobile_number ?? "") : "",
          m.member_number === 1 ? (m.alternate_mobile_number ?? "") : "",
        ]);
      }
    }
    downloadCsv(
      `udbhav-participants-${new Date().toISOString().slice(0, 10)}.csv`,
      rows,
    );
  };

  return (
    <div className="space-y-5">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <AdminCard
        title="Team Registrations"
        subtitle={`${filtered.length} of ${data.teams.length} teams`}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportParticipants}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Participants CSV
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label htmlFor="reg-search" className={adminLabelClass}>
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="reg-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Team ID, name, leader, PS ID"
                className={`${adminInputClass} pl-9`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="reg-domain" className={adminLabelClass}>
              Domain
            </label>
            <select
              id="reg-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All domains</option>
              {ALL_DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.shortName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="reg-status" className={adminLabelClass}>
              Round 1 Payment
            </label>
            <select
              id="reg-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label htmlFor="reg-shortlist" className={adminLabelClass}>
              Round 2
            </label>
            <select
              id="reg-shortlist"
              value={shortlist}
              onChange={(e) => setShortlist(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All teams</option>
              <option value="yes">Shortlisted</option>
              <option value="no">Not shortlisted</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:col-span-2">
            <div>
              <label htmlFor="reg-from" className={adminLabelClass}>
                From
              </label>
              <input
                id="reg-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className={adminInputClass}
              />
            </div>
            <div>
              <label htmlFor="reg-to" className={adminLabelClass}>
                To
              </label>
              <input
                id="reg-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className={adminInputClass}
              />
            </div>
          </div>
        </div>
        {(search ||
          domain !== "all" ||
          status !== "all" ||
          shortlist !== "all" ||
          dateFrom ||
          dateTo) && (
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-300"
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </button>
        )}

        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[58rem] text-left text-sm">
            <thead className="bg-slate-900/80 text-[11px] tracking-wide text-slate-400 uppercase">
              <tr>
                <th className="px-3 py-3 font-medium">Team ID</th>
                <th className="px-3 py-3 font-medium">Team Name</th>
                <th className="px-3 py-3 font-medium">Size</th>
                <th className="px-3 py-3 font-medium">Leader</th>
                <th className="px-3 py-3 font-medium">Leader Email</th>
                <th className="px-3 py-3 font-medium">Domain</th>
                <th className="px-3 py-3 font-medium">PS ID</th>
                <th className="px-3 py-3 font-medium">Registered</th>
                <th className="px-3 py-3 font-medium">Round 1 Payment</th>
                <th className="px-3 py-3 font-medium">Round 2</th>
                <th className="px-3 py-3 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-3 py-10 text-center text-sm text-slate-500"
                  >
                    {data.teams.length === 0
                      ? "No registrations yet."
                      : "No teams match these filters."}
                  </td>
                </tr>
              ) : (
                pageRows.map((t) => {
                  const round2 = round2ByTeam.get(t.id);
                  const leader = leadersByTeam.get(t.id);
                  const pay = paymentByTeam.get(t.id);
                  return (
                    <tr
                      key={t.id}
                      className="border-t border-slate-800/70 hover:bg-slate-800/30"
                    >
                      <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap text-emerald-300">
                        {t.team_id}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-100">
                        {t.team_name}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400">
                        {t.team_size}
                      </td>
                      <td className="px-3 py-2.5 text-slate-200">
                        {leader?.full_name ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400">
                        {leader?.email ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-300">
                        {findDomain(t.domain_id)?.shortName ?? t.domain_id}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-300">
                        {t.problem_statement_id}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400">
                        {formatDate(t.created_at)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          status={pay?.payment_status ?? "pending"}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        {round2 ? (
                          <StatusBadge status={round2.payment_status} />
                        ) : t.registration_status === "confirmed" ? (
                          <button
                            type="button"
                            onClick={() => void handleShortlist(t)}
                            disabled={busyTeam === t.id}
                            className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
                          >
                            {t.shortlisted_at ? "Undo shortlist" : "Shortlist"}
                          </button>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedTeam(t)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </AdminCard>

      {selectedTeam ? (
        <TeamDetailModal
          team={selectedTeam}
          members={membersByTeam.get(selectedTeam.id) ?? []}
          payment={paymentByTeam.get(selectedTeam.id) ?? null}
          round2Payment={round2ByTeam.get(selectedTeam.id) ?? null}
          onClose={() => setSelectedTeam(null)}
        />
      ) : null}
    </div>
  );
}

function TeamDetailModal({
  team,
  members,
  payment,
  round2Payment,
  onClose,
}: {
  team: AdminTeamRow;
  members: AdminMemberRow[];
  payment: AdminPaymentRow | null;
  round2Payment: AdminPaymentRow | null;
  onClose: () => void;
}) {
  const domain = findDomain(team.domain_id);
  const ps = findProblemStatement(team.problem_statement_id);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`Team ${team.team_id} details`}
    >
      <button
        type="button"
        aria-label="Close"
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-3xl rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-emerald-300">{team.team_id}</p>
            <h2 className="mt-0.5 font-display text-2xl font-semibold text-white">
              {team.team_name}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {team.team_size} Members · Registered{" "}
              {formatDateTime(team.created_at)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InfoTile label="Domain" value={domain?.name ?? team.domain_id} />
          <InfoTile
            label="Problem Statement"
            value={ps?.title ?? team.problem_statement_id}
            sub={ps?.id ?? team.problem_statement_id}
          />
          <InfoTile label="Team Size" value={`${team.team_size} members`} />
          <InfoTile
            label="Round 1 Payment"
            value={
              PAYMENT_STATUS_LABELS[
                (payment?.payment_status ?? "pending") as PaymentStatus
              ] ?? "Pending"
            }
            sub={payment?.amount != null ? `₹${payment.amount}` : undefined}
          />
          <InfoTile
            label="Round 2 Payment"
            value={
              round2Payment
                ? (PAYMENT_STATUS_LABELS[
                    round2Payment.payment_status as PaymentStatus
                  ] ?? round2Payment.payment_status)
                : team.shortlisted_at
                  ? "Shortlisted, not paid yet"
                  : "Not shortlisted"
            }
            sub={
              round2Payment?.amount != null
                ? `₹${round2Payment.amount}`
                : undefined
            }
          />
        </div>

        <h3 className="mt-6 mb-3 font-display text-sm font-semibold tracking-wide text-slate-300 uppercase">
          Team Members
        </h3>
        <div className="space-y-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-800 bg-slate-950/50 p-4"
            >
              <p className="font-display text-sm font-semibold text-white">
                {m.member_number === 1
                  ? memberHeading(1, m.full_name)
                  : memberHeading(m.member_number)}
              </p>
              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                <DetailRow label="Full Name" value={m.full_name} />
                <DetailRow label="Year of Study" value={m.year_of_study} />
                <DetailRow label="Branch" value={m.branch} />
                <DetailRow
                  label="Registration Number"
                  value={m.registration_number}
                />
                <DetailRow label="Email" value={m.email} />
                <DetailRow
                  label="College"
                  value={
                    m.college_type === "Other"
                      ? (m.college_name ?? "—")
                      : "SRKR"
                  }
                />
                {/* Mobile numbers are ONLY for AVENGER-1 — never rendered for other members. */}
                {m.member_number === 1 ? (
                  <>
                    <DetailRow
                      label="WhatsApp Mobile"
                      value={m.whatsapp_mobile_number ?? "—"}
                    />
                    <DetailRow
                      label="Alternate Mobile"
                      value={m.alternate_mobile_number ?? "—"}
                    />
                  </>
                ) : null}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function InfoTile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
      <p className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-white">{value}</p>
      {sub ? (
        <p className="mt-0.5 font-mono text-[11px] text-emerald-300">{sub}</p>
      ) : null}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[10px] tracking-[0.1em] text-slate-500 uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 break-words text-slate-200">{value || "—"}</dd>
    </div>
  );
}
