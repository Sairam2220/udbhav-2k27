import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import {
  AdminCard,
  Alert,
  ConfirmDialog,
  EmptyState,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { Pager, usePager } from "@/components/admin/Pager";
import {
  adminApi,
  downloadCsv,
  paymentsByTeam,
  type AdminData,
  type AdminTeamRow,
  type Stage,
} from "@/lib/adminApi";
import { STAGE_LABELS, domainName, domainOptions } from "@/lib/adminLabels";
import { PAYMENT_STATUS_LABELS } from "@/lib/registration/data";

/** Submitted teams with their payment, PPT, evaluation and Round 2 state. */
export function TeamsSection({
  data,
  onOpenTeam,
  onChanged,
}: {
  data: AdminData;
  onOpenTeam: (teamId: string) => void;
  onChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("all");
  const [payment, setPayment] = useState("all");
  const [stage, setStage] = useState("all");
  const [progress, setProgress] = useState("all");
  const [target, setTarget] = useState<AdminTeamRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leaders = useMemo(
    () =>
      new Map(
        data.members
          .filter((m) => m.member_number === 1)
          .map((m) => [m.team_id, m]),
      ),
    [data.members],
  );
  const memberCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of data.members)
      counts.set(m.team_id, (counts.get(m.team_id) ?? 0) + 1);
    return counts;
  }, [data.members]);
  const round1 = useMemo(
    () => paymentsByTeam(data.payments, 1),
    [data.payments],
  );
  const round2 = useMemo(
    () => paymentsByTeam(data.payments, 2),
    [data.payments],
  );
  const submissions = useMemo(
    () => new Map(data.submissions.map((s) => [s.team_id, s])),
    [data.submissions],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.teams.filter((t) => {
      const ppt = submissions.get(t.id);
      return (
        (!q ||
          [t.team_id, t.team_name, leaders.get(t.id)?.full_name].some((v) =>
            v?.toLowerCase().includes(q),
          )) &&
        (domain === "all" || t.domain_id === domain) &&
        (payment === "all" ||
          (round1.get(t.id)?.payment_status ?? "pending") === payment) &&
        (stage === "all" || t.stage === stage) &&
        (progress === "all" ||
          (progress === "ppt_pending" && !ppt) ||
          (progress === "to_evaluate" &&
            ppt &&
            ppt.evaluation_status !== "completed") ||
          (progress === "recommended" &&
            ppt?.recommended &&
            !t.shortlisted_at) ||
          (progress === "shortlisted" && t.shortlisted_at))
      );
    });
  }, [
    data.teams,
    leaders,
    round1,
    submissions,
    search,
    domain,
    payment,
    stage,
    progress,
  ]);
  const { pageRows, pager } = usePager(rows);

  const shortlist = async () => {
    if (!target) return;
    setBusy(true);
    const res = await adminApi.teamShortlist(target.id, !target.shortlisted_at);
    setBusy(false);
    setTarget(null);
    setError(
      res.ok ? null : (res.errors[0] ?? "Could not update the shortlist."),
    );
    if (res.ok) onChanged();
  };

  const exportCsv = () => {
    downloadCsv(`udbhav-teams-${new Date().toISOString().slice(0, 10)}.csv`, [
      [
        "Team ID",
        "Team Name",
        "Team Captain",
        "Avengers",
        "Team Size",
        "Domain",
        "Registration",
        "Round 1 Payment",
        "PPT",
        "Evaluation",
        "Score",
        "Shortlisted",
        "Round 2 Payment",
      ],
      ...rows.map((t) => {
        const ppt = submissions.get(t.id);
        return [
          t.team_id,
          t.team_name,
          leaders.get(t.id)?.full_name,
          memberCount.get(t.id) ?? 0,
          t.team_size,
          domainName(t.domain_id),
          STAGE_LABELS[t.stage],
          round1.get(t.id)?.payment_status,
          ppt ? "Received" : "Pending",
          ppt?.evaluation_status,
          ppt?.score,
          t.shortlisted_at ? "Yes" : "No",
          round2.get(t.id)?.payment_status,
        ];
      }),
    ]);
    void adminApi.exportLogged("teams", rows.length);
  };

  const targetPpt = target ? submissions.get(target.id) : undefined;
  return (
    <div className="space-y-5">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <AdminCard>
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="team-search" className={adminLabelClass}>
              Search
            </label>
            <input
              id="team-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Team ID or name"
              className={adminInputClass}
            />
          </div>
          <Select
            id="team-domain"
            label="Domain"
            value={domain}
            onChange={setDomain}
            options={domainOptions(data.teams.map((t) => t.domain_id)).map(
              (d) => [d.id, d.name],
            )}
          />
          <Select
            id="team-stage"
            label="Registration"
            value={stage}
            onChange={setStage}
            options={(Object.keys(STAGE_LABELS) as Stage[])
              .filter((s) => s !== "DRAFT" && s !== "EXPIRED")
              .map((s) => [s, STAGE_LABELS[s]])}
          />
          <Select
            id="team-payment"
            label="Round 1 payment"
            value={payment}
            onChange={setPayment}
            options={Object.entries(PAYMENT_STATUS_LABELS)}
          />
          <Select
            id="team-progress"
            label="PPT & Round 2"
            value={progress}
            onChange={setProgress}
            options={[
              ["ppt_pending", "PPT pending"],
              ["to_evaluate", "To evaluate"],
              ["recommended", "Recommended, not shortlisted"],
              ["shortlisted", "Shortlisted"],
            ]}
          />
        </div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-300">
            {rows.length} teams,{" "}
            {rows.filter((t) => t.stage === "CONFIRMED").length} confirmed
          </p>
          <button
            type="button"
            onClick={exportCsv}
            disabled={rows.length === 0}
            className={secondaryButtonClass}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> CSV
          </button>
        </div>

        {rows.length === 0 ? (
          <EmptyState>No teams match.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Team</th>
                  <th className="px-3 py-2 font-medium">Domain</th>
                  <th className="px-3 py-2 font-medium">Avengers</th>
                  <th className="px-3 py-2 font-medium">Registration</th>
                  <th className="px-3 py-2 font-medium">PPT & evaluation</th>
                  <th className="px-3 py-2 font-medium">Round 2</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((t) => {
                  const ppt = submissions.get(t.id);
                  const second = round2.get(t.id);
                  return (
                    <tr
                      key={t.id}
                      className="border-t border-slate-800 hover:bg-slate-800/30"
                    >
                      <td className="px-3 py-3">
                        <p className="font-medium text-white">{t.team_name}</p>
                        <p className="text-xs whitespace-nowrap text-slate-400">
                          {t.team_id}
                        </p>
                        <p className="text-xs text-slate-400">
                          {leaders.get(t.id)?.full_name}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {domainName(t.domain_id)}
                      </td>
                      <td
                        className={`px-3 py-3 tabular-nums ${t.complete ? "text-slate-200" : "text-amber-200"}`}
                      >
                        {memberCount.get(t.id) ?? 0} of {t.team_size}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={t.stage} />
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {ppt ? (
                          <>
                            <p className="mb-1">PPT received</p>
                            <StatusBadge status={ppt.evaluation_status} />
                            {ppt.score !== null ? (
                              <p className="mt-1 text-xs text-slate-400">
                                {ppt.score} / 100
                                {ppt.recommended ? ", recommended" : ""}
                              </p>
                            ) : null}
                          </>
                        ) : (
                          "PPT pending"
                        )}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {second ? (
                          <StatusBadge status={second.payment_status} />
                        ) : t.shortlisted_at ? (
                          "Shortlisted, not paid"
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-col items-stretch gap-1.5">
                          {t.stage === "CONFIRMED" && !second ? (
                            <button
                              type="button"
                              onClick={() => setTarget(t)}
                              className={`${secondaryButtonClass} whitespace-nowrap`}
                            >
                              {t.shortlisted_at
                                ? "Undo shortlist"
                                : "Shortlist"}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => onOpenTeam(t.id)}
                            className={secondaryButtonClass}
                          >
                            Details
                          </button>
                        </div>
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

      <ConfirmDialog
        open={target !== null}
        title={
          target?.shortlisted_at
            ? "Remove from the Round 2 shortlist?"
            : "Shortlist for Round 2?"
        }
        message={
          target
            ? target.shortlisted_at
              ? `${target.team_name} (${target.team_id}) will no longer be able to pay for Round 2.`
              : `${target.team_name} (${target.team_id}) will be able to pay the Round 2 fee. ${
                  targetPpt?.evaluation_status === "completed"
                    ? `Score ${targetPpt.score}, ${targetPpt.recommended ? "recommended" : "not recommended"}.`
                    : "Its PPT evaluation is not completed yet."
                }`
            : undefined
        }
        confirmLabel={target?.shortlisted_at ? "Remove" : "Shortlist team"}
        tone={target?.shortlisted_at ? "danger" : "primary"}
        busy={busy}
        onConfirm={() => void shortlist()}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <div>
      <label htmlFor={id} className={adminLabelClass}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={adminInputClass}
      >
        <option value="all">All</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
