import type { ReactNode } from "react";
import {
  Alert,
  Drawer,
  EmptyState,
  StatusBadge,
} from "@/components/admin/AdminShell";
import { AuditTimeline } from "@/components/admin/AuditTimeline";
import { EvaluationForm } from "@/components/admin/EvaluationForm";
import { useLoad } from "@/hooks/useLoad";
import {
  formatDateTime,
  type EvaluationApi,
  type TeamDetailsData,
} from "@/lib/adminApi";
import { domainName } from "@/lib/adminLabels";
import { findProblemStatement } from "@/data/heroDomains";
import { formatInr, memberHeading } from "@/lib/registration/data";

/** One team: members, payments (admins only), PPT, evaluation and history. */
export function TeamDetails({
  teamId,
  api,
  isAdmin,
  onClose,
  onChanged,
}: {
  teamId: string;
  api: EvaluationApi;
  isAdmin: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { data, error, reload } = useLoad(
    () => api.teamDetails(teamId),
    teamId,
  );
  return (
    <Drawer
      title={data?.team.team_name ?? "Team"}
      subtitle={data?.team.team_id}
      onClose={onClose}
    >
      {error ? <Alert tone="error">{error}</Alert> : null}
      {data ? (
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-7">
            <Summary data={data} />
            <Block title="Avengers">
              <ul className="space-y-4">
                {data.members.map((m) => (
                  <li key={m.member_number} className="text-sm">
                    <p className="font-medium text-white">
                      {m.full_name}{" "}
                      <span className="font-normal text-slate-400">
                        {memberHeading(m.member_number)}
                      </span>
                    </p>
                    <p className="text-slate-300">
                      {m.year_of_study}, {m.branch},{" "}
                      {m.college_type === "Other"
                        ? m.college_name
                        : m.college_type}
                      {m.registration_number
                        ? ` · ${m.registration_number}`
                        : ""}
                    </p>
                    {isAdmin ? (
                      <p className="text-slate-300">
                        T-shirt size: {m.tshirt_size ?? "Not given"}
                      </p>
                    ) : null}
                    {m.email ? (
                      <p className="break-words text-slate-400">
                        {m.email}
                        {m.whatsapp_mobile_number
                          ? ` · ${m.whatsapp_mobile_number}`
                          : ""}
                        {m.alternate_mobile_number
                          ? ` · ${m.alternate_mobile_number}`
                          : ""}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Block>
            {isAdmin ? (
              <Block title="Payments">
                {data.payments.length === 0 ? (
                  <EmptyState>No payment submitted.</EmptyState>
                ) : (
                  <ul className="space-y-3">
                    {data.payments.map((p) => (
                      <li
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <span className="text-slate-200">
                          Round {p.round}: {formatInr(Number(p.amount ?? 0))}{" "}
                          <span className="font-mono text-xs text-slate-400">
                            {p.transaction_id}
                          </span>
                        </span>
                        <StatusBadge status={p.payment_status} />
                      </li>
                    ))}
                  </ul>
                )}
              </Block>
            ) : null}
          </div>
          <div className="space-y-7">
            <Block title="PPT & evaluation">
              <EvaluationForm
                teamId={data.team.id}
                submission={data.submission}
                locked={!isAdmin && Boolean(data.team.shortlisted_at)}
                api={api}
                onSaved={() => {
                  void reload();
                  onChanged();
                }}
              />
            </Block>
            <Block title="Activity">
              <AuditTimeline entries={data.timeline} />
            </Block>
          </div>
        </div>
      ) : error ? null : (
        <EmptyState>Loading the team…</EmptyState>
      )}
    </Drawer>
  );
}

function Summary({ data }: { data: TeamDetailsData }) {
  const { team } = data;
  const ps = findProblemStatement(team.problem_statement_id);
  const rows: [string, ReactNode][] = [
    ["Registration", <StatusBadge key="s" status={team.stage} />],
    ["Domain", domainName(team.domain_id)],
    [
      "Problem statement",
      `${team.problem_statement_id}${ps ? `: ${ps.title}` : ""}`,
    ],
    [
      "Avengers",
      `${data.members.length} of ${team.team_size}${team.complete ? "" : " (incomplete)"}`,
    ],
    ["Registered", formatDateTime(team.created_at)],
    [
      "Round 2 shortlist",
      team.shortlisted_at
        ? `Yes, ${formatDateTime(team.shortlisted_at)}`
        : "Not shortlisted",
    ],
  ];
  return (
    <dl className="space-y-2.5 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[9rem_1fr] gap-3">
          <dt className="text-slate-400">{label}</dt>
          <dd className="text-slate-100">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 font-display text-base font-semibold text-white">
        {title}
      </h3>
      {children}
    </section>
  );
}
