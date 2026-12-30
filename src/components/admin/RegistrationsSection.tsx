import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import {
  AdminCard,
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
  downloadXlsx,
  formatDateTime,
  paymentsByTeam,
  type AdminData,
  type Stage,
} from "@/lib/adminApi";
import { STAGE_LABELS, domainName, domainOptions } from "@/lib/adminLabels";
import { PAYMENT_STATUS_LABELS, memberHeading } from "@/lib/registration/data";

interface Row {
  key: string;
  teamId: string | null;
  code: string;
  name: string;
  size: number;
  domain: string | null;
  psId: string;
  leader: string;
  email: string;
  stage: Stage;
  createdAt: string;
}

const indianDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** Every registration from first click to confirmation, by lifecycle stage. */
export function RegistrationsSection({
  data,
  onOpenTeam,
}: {
  data: AdminData;
  onOpenTeam: (teamId: string) => void;
}) {
  const [stage, setStage] = useState<Stage | "all">("all");
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows = useMemo<Row[]>(() => {
    const leaders = new Map(
      data.members
        .filter((m) => m.member_number === 1)
        .map((m) => [m.team_id, m]),
    );
    return [
      ...data.teams.map((t) => ({
        key: t.id,
        teamId: t.id,
        code: t.team_id,
        name: t.team_name,
        size: t.team_size,
        domain: t.domain_id,
        psId: t.problem_statement_id,
        leader: leaders.get(t.id)?.full_name ?? "",
        email: leaders.get(t.id)?.email ?? "",
        stage: t.stage,
        createdAt: t.created_at,
      })),
      ...data.drafts.map((d) => ({
        key: `draft-${d.team_id}`,
        teamId: null,
        code: d.team_id,
        name: d.team_name,
        size: d.team_size,
        domain: null,
        psId: "",
        leader: "",
        email: "",
        stage: d.stage,
        createdAt: d.created_at,
      })),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data]);

  const scoped = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!q ||
          [r.code, r.name, r.leader, r.email, r.psId].some((v) =>
            v.toLowerCase().includes(q),
          )) &&
        (domain === "all" || r.domain === domain) &&
        (!from || indianDay(r.createdAt) >= from) &&
        (!to || indianDay(r.createdAt) <= to),
    );
  }, [rows, search, domain, from, to]);
  /** "All submitted" leaves out teams that only entered their details. */
  const inStage = (r: Row, id: Stage | "all") =>
    id === "all" ? r.teamId !== null : r.stage === id;
  const visible = scoped.filter((r) => inStage(r, stage));
  const { pageRows, pager } = usePager(visible);
  const today = new Date().toISOString().slice(0, 10);

  const exportTeams = () => {
    const sizes = new Map<string, string[]>();
    for (const m of [...data.members].sort(
      (a, b) => a.member_number - b.member_number,
    ))
      sizes.set(m.team_id, [
        ...(sizes.get(m.team_id) ?? []),
        `AVENGER-${m.member_number}: ${m.tshirt_size ?? "Not given"}`,
      ]);
    downloadCsv(`udbhav-registrations-${today}.csv`, [
      [
        "Team ID",
        "Team Name",
        "Avengers",
        "Team Leader",
        "Leader Email",
        "Domain",
        "PS ID",
        "Status",
        "Counts As Confirmed",
        "Started",
        "T-Shirt Sizes",
      ],
      ...visible.map((r) => [
        r.code,
        r.name,
        r.size,
        r.leader,
        r.email,
        r.domain ? domainName(r.domain) : "",
        r.psId,
        STAGE_LABELS[r.stage],
        r.stage === "CONFIRMED" ? "Yes" : "No",
        r.createdAt,
        r.teamId ? (sizes.get(r.teamId)?.join("; ") ?? "") : "",
      ]),
    ]);
    void adminApi.exportLogged("registrations", visible.length);
  };
  const exportMembers = () => {
    const byId = new Map(
      visible.filter((r) => r.teamId).map((r) => [r.teamId, r]),
    );
    const members = data.members.filter((m) => byId.has(m.team_id));
    const teams = new Map(data.teams.map((t) => [t.id, t]));
    const round1 = paymentsByTeam(data.payments, 1);
    downloadXlsx(`udbhav-participants-${today}.xlsx`, "Participants", [
      [
        "Team ID",
        "Team Name",
        "Registration Status",
        "Avenger",
        "Full Name",
        "Year of Study",
        "Branch",
        "Registration Number",
        "Email",
        "College",
        "T-Shirt Size",
        "WhatsApp Mobile",
        "Alternate Mobile",
        "Domain",
        "PS ID",
        "Round 1 Payment",
      ],
      ...members
        .sort(
          (a, b) =>
            byId
              .get(a.team_id)!
              .code.localeCompare(byId.get(b.team_id)!.code) ||
            a.member_number - b.member_number,
        )
        .map((m) => {
          const row = byId.get(m.team_id)!;
          const payment = round1.get(m.team_id)?.payment_status;
          return [
            row.code,
            row.name,
            STAGE_LABELS[row.stage],
            memberHeading(m.member_number),
            m.full_name,
            m.year_of_study,
            m.branch,
            m.registration_number,
            m.email,
            m.college_type === "Other" ? m.college_name : "SRKR",
            m.tshirt_size,
            m.whatsapp_mobile_number,
            m.alternate_mobile_number,
            row.domain ? domainName(row.domain) : "",
            teams.get(m.team_id)?.problem_statement_id,
            payment
              ? (PAYMENT_STATUS_LABELS[
                  payment as keyof typeof PAYMENT_STATUS_LABELS
                ] ?? payment)
              : "",
          ];
        }),
    ]);
    void adminApi.exportLogged("participants", members.length);
  };

  return (
    <AdminCard>
      <div
        role="tablist"
        aria-label="Registration stage"
        className="mb-5 flex flex-wrap gap-1.5"
      >
        {(["all", ...Object.keys(STAGE_LABELS)] as (Stage | "all")[]).map(
          (id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={stage === id}
              onClick={() => setStage(id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${stage === id ? "bg-emerald-500/15 text-emerald-200" : "bg-slate-800/50 text-slate-300 hover:text-white"}`}
            >
              {id === "all" ? "All submitted" : STAGE_LABELS[id]}{" "}
              <span className="tabular-nums opacity-80">
                {scoped.filter((r) => inStage(r, id)).length}
              </span>
            </button>
          ),
        )}
      </div>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="reg-search" className={adminLabelClass}>
            Search
          </label>
          <input
            id="reg-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Team ID, name, leader or email"
            className={adminInputClass}
          />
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
            {domainOptions(data.teams.map((t) => t.domain_id)).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="reg-from" className={adminLabelClass}>
            From
          </label>
          <input
            id="reg-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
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
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className={adminInputClass}
          />
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={exportMembers}
          disabled={!visible.some((r) => r.teamId)}
          className={secondaryButtonClass}
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Participants Excel
        </button>
        <button
          type="button"
          onClick={exportTeams}
          disabled={visible.length === 0}
          className={secondaryButtonClass}
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Teams CSV
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState>No registrations match.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="px-3 py-2 font-medium">Team</th>
                <th className="px-3 py-2 font-medium">Leader</th>
                <th className="px-3 py-2 font-medium">Domain</th>
                <th className="px-3 py-2 font-medium">Avengers</th>
                <th className="px-3 py-2 font-medium">Started</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr
                  key={r.key}
                  className="border-t border-slate-800 hover:bg-slate-800/30"
                >
                  <td className="px-3 py-3">
                    <p className="font-medium text-white">{r.name}</p>
                    <p className="text-xs text-slate-400">{r.code}</p>
                  </td>
                  <td className="px-3 py-3 text-slate-200">
                    {r.leader || "Not entered yet"}
                  </td>
                  <td className="px-3 py-3 text-slate-200">
                    {r.domain ? domainName(r.domain) : "Not chosen yet"}
                  </td>
                  <td className="px-3 py-3 text-slate-200 tabular-nums">
                    {r.size}
                  </td>
                  <td className="px-3 py-3 text-slate-300">
                    {formatDateTime(r.createdAt)}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={r.stage} />
                  </td>
                  <td className="px-3 py-3 text-right">
                    {r.teamId ? (
                      <button
                        type="button"
                        onClick={() => onOpenTeam(r.teamId!)}
                        className={secondaryButtonClass}
                      >
                        Details
                      </button>
                    ) : null}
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
