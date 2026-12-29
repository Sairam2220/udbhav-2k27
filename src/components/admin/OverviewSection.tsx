import {
  AdminCard,
  EmptyState,
  StatCard,
  StatusBadge,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import type { AdminSection } from "@/pages/AdminDashboardPage";
import {
  formatDateTime,
  type AdminData,
  type AdminMetrics,
  type VerifierRow,
} from "@/lib/adminApi";
import { VERIFIER_ROLE, domainName } from "@/lib/adminLabels";
import {
  FEE_PER_MEMBER,
  REGISTRATION_DEADLINE_LABEL,
  ROUND_2_TEAM_FEE,
  formatInr,
  isRegistrationClosed,
} from "@/lib/registration/data";

export function OverviewSection({
  metrics,
  data,
  verifiers,
  onNavigate,
}: {
  metrics: AdminMetrics | null;
  data: AdminData;
  verifiers: VerifierRow[];
  onNavigate: (section: AdminSection) => void;
}) {
  if (!metrics) return <EmptyState>Loading the event numbers…</EmptyState>;
  const { registration: r, payments: p, evaluation: e, emails } = metrics;
  const n = (value: number) => value.toLocaleString("en-IN");
  const recent = [...data.teams]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          large
          tone="good"
          label="Confirmed teams"
          value={n(r.confirmed)}
          hint={`${n(r.confirmedParticipants)} confirmed participants. Complete, paid and verified.`}
        />
        <StatCard
          large
          tone="good"
          label="Total verified revenue"
          value={formatInr(p.verifiedRevenue)}
          hint={`Round 1 ${formatInr(p.round1Revenue)} · Round 2 ${formatInr(p.round2Revenue)}`}
        />
        <button
          type="button"
          onClick={() => onNavigate("payments")}
          className="grid rounded-2xl text-left"
        >
          <StatCard
            large
            tone={p.pendingVerification ? "waiting" : "default"}
            label="Payments to verify"
            value={n(p.pendingVerification)}
            hint="Open the Payment Verification Center"
          />
        </button>
      </div>

      <MetricGroup
        title="Registrations"
        note={`Registration ${isRegistrationClosed() ? "closed" : "closes"} on ${REGISTRATION_DEADLINE_LABEL}.`}
      >
        <StatCard label="Started" value={n(r.started)} />
        <StatCard label="Submitted complete" value={n(r.complete)} />
        <StatCard
          label="Incomplete"
          value={n(r.incomplete)}
          hint="Started, not submitted yet"
        />
        <StatCard label="Confirmed registrations" value={n(r.confirmed)} />
        <StatCard
          label="Confirmed participants"
          value={n(r.confirmedParticipants)}
        />
        <StatCard
          label="Expired"
          value={n(r.expired)}
          hint="Not submitted within 7 days"
        />
        <StatCard
          label="Participants per confirmed team"
          value={r.averageTeamSize === null ? "—" : String(r.averageTeamSize)}
          hint="Average"
        />
      </MetricGroup>

      <MetricGroup
        title="Payments"
        note={`Round 1 is ${formatInr(FEE_PER_MEMBER)} per Avenger. Round 2 is ${formatInr(ROUND_2_TEAM_FEE)} per team.`}
      >
        <StatCard label="Submitted" value={n(p.submitted)} />
        <StatCard
          label="Pending verification"
          value={n(p.pendingVerification)}
          tone={p.pendingVerification ? "waiting" : "default"}
          hint={`${n(p.underReview)} opened by a reviewer`}
        />
        <StatCard
          label="Correction required"
          value={n(p.correctionRequested)}
          hint="Waiting for the team"
        />
        <StatCard label="Verified" value={n(p.verified)} />
        <StatCard
          label="Rejected"
          value={n(p.rejected)}
          tone={p.rejected ? "problem" : "default"}
        />
        <StatCard
          label="Round 1 verified revenue"
          value={formatInr(p.round1Revenue)}
        />
        <StatCard
          label="Round 2 verified revenue"
          value={formatInr(p.round2Revenue)}
        />
        <StatCard
          label="Unverified amount"
          value={formatInr(p.unverifiedAmount)}
          tone="waiting"
          hint="Not revenue. Not confirmed as received."
        />
      </MetricGroup>

      <MetricGroup title="PPT & evaluation">
        <StatCard label="PPTs received" value={n(e.received)} />
        <StatCard
          label="PPTs pending"
          value={n(e.pending)}
          hint="Confirmed teams without a PPT"
        />
        <StatCard
          label="Evaluations pending"
          value={n(e.received - e.completed)}
          tone={e.received > e.completed ? "waiting" : "default"}
        />
        <StatCard label="Evaluations completed" value={n(e.completed)} />
        <StatCard label="Teams shortlisted" value={n(e.shortlisted)} />
      </MetricGroup>

      <MetricGroup
        title="Emails"
        note="Payment emails are sent only when someone clicks Send."
      >
        <StatCard label="Emails sent" value={n(emails.sent)} />
        <StatCard
          label="Emails failed"
          value={n(emails.failed)}
          tone={emails.failed ? "problem" : "default"}
        />
      </MetricGroup>

      <AdminCard
        title={`${VERIFIER_ROLE} workload`}
        actions={
          <button
            type="button"
            onClick={() => onNavigate("verifiers")}
            className={secondaryButtonClass}
          >
            Manage
          </button>
        }
      >
        {verifiers.length === 0 ? (
          <EmptyState>
            No {VERIFIER_ROLE} yet. Admins verify the payments.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-800">
            {verifiers.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm first:pt-0 last:pb-0"
              >
                <span className="font-medium text-white">{v.full_name}</span>
                <span className="text-slate-300 tabular-nums">
                  {v.stats.underReview} open, {v.stats.verified} verified,{" "}
                  {v.stats.rejected} rejected, {v.stats.emailsSent} emails sent
                </span>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      <AdminCard
        title="Latest registrations"
        actions={
          <button
            type="button"
            onClick={() => onNavigate("registrations")}
            className={secondaryButtonClass}
          >
            View all
          </button>
        }
      >
        {recent.length === 0 ? (
          <EmptyState>No team has registered yet.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-800">
            {recent.map((team) => (
              <li
                key={team.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-medium text-white">{team.team_name}</p>
                  <p className="text-xs text-slate-400">
                    {team.team_id} · {domainName(team.domain_id)} ·{" "}
                    {formatDateTime(team.created_at)}
                  </p>
                </div>
                <StatusBadge status={team.stage} />
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  );
}

function MetricGroup({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-lg font-semibold text-white">
          {title}
        </h2>
        {note ? <p className="text-sm text-slate-400">{note}</p> : null}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{children}</div>
    </section>
  );
}
