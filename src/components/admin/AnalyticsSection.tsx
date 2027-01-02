import { useEffect, useState, type ReactNode } from "react";
import {
  AdminCard,
  Alert,
  EmptyState,
  StatCard,
  adminInputClass,
  adminLabelClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import {
  BarList,
  ChartCard,
  SERIES,
  StackedBars,
  TimeColumns,
} from "@/components/admin/charts";
import { useLoad } from "@/hooks/useLoad";
import {
  adminApi,
  coordinatorApi,
  formatDateTime,
  type AdminAnalyticsData,
  type AnalyticsFilters,
  type LeadAnalyticsData,
  type Stage,
} from "@/lib/adminApi";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { LEAD_ROLE, STAGE_LABELS, domainName } from "@/lib/adminLabels";
import { findProblemStatement } from "@/data/heroDomains";
import {
  PAYMENT_STATUS_LABELS,
  REGISTRATION_DEADLINE_LABEL,
  formatInr,
} from "@/lib/registration/data";

const EVALUATION_SERIES = [
  { key: "completed", label: "Completed", color: SERIES.green },
  { key: "inReview", label: "In review", color: SERIES.blue },
  { key: "waiting", label: "Waiting", color: SERIES.amber },
] as const;

export function AnalyticsSection() {
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const { data, error, loading } = useLoad(
    () => adminApi.analytics(filters),
    JSON.stringify(filters),
  );
  // Everyone who has reviewed a payment, kept while a filter hides some.
  const [reviewers, setReviewers] = useState<string[]>([]);
  useEffect(() => {
    if (data)
      setReviewers((known) =>
        [
          ...new Set([
            ...known,
            ...data.analytics.reviewerActivity.map((r) => r.email),
          ]),
        ].sort(),
      );
  }, [data]);
  return (
    <div className="space-y-5">
      <Filters filters={filters} onChange={setFilters} reviewers={reviewers} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      {data ? (
        <div
          aria-busy={loading}
          className={`space-y-8 transition-opacity ${loading ? "opacity-60" : ""}`}
        >
          <AdminCharts a={data.analytics} />
        </div>
      ) : loading ? (
        <EmptyState>Calculating…</EmptyState>
      ) : null}
    </div>
  );
}

/** The lead's domains only, and no payment figures. */
export function LeadAnalytics({ domains }: { domains: readonly string[] }) {
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const { data, error, loading } = useLoad(
    () => coordinatorApi.analytics(filters),
    JSON.stringify(filters),
  );
  const a = data?.analytics;
  return (
    <div className="space-y-5">
      <Filters filters={filters} onChange={setFilters} domains={domains} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      {a ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Teams submitted"
              value={String(a.totals.submitted)}
            />
            <StatCard
              label="Confirmed teams"
              value={String(a.totals.confirmed)}
              tone="good"
            />
            <StatCard
              label="Not confirmed"
              value={String(a.totals.unconfirmed)}
            />
            <StatCard
              label="Confirmed participants"
              value={String(a.totals.participants)}
            />
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <RegistrationTrend a={a} />
            <EvaluationProgress a={a} />
            <TeamSizes a={a} />
            <ProblemStatements a={a} />
          </div>
        </>
      ) : loading ? (
        <EmptyState>Calculating…</EmptyState>
      ) : null}
    </div>
  );
}

function Filters({
  filters,
  onChange,
  domains,
  reviewers,
}: {
  filters: AnalyticsFilters;
  onChange: (filters: AnalyticsFilters) => void;
  domains?: readonly string[];
  /** Admins also filter by round, payment, status and payment reviewer. */
  reviewers?: readonly string[];
}) {
  const set = (patch: AnalyticsFilters) => onChange({ ...filters, ...patch });
  const select = (
    id: string,
    label: string,
    value: string | undefined,
    apply: (value: string | undefined) => void,
    options: [string, string][],
  ) => (
    <div>
      <label htmlFor={id} className={adminLabelClass}>
        {label}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => apply(e.target.value || undefined)}
        className={adminInputClass}
      >
        <option value="">All</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <AdminCard>
      <div
        className={`grid gap-3 sm:grid-cols-3 ${reviewers ? "lg:grid-cols-4" : ""}`}
      >
        {(["from", "to"] as const).map((key) => (
          <div key={key}>
            <label htmlFor={`an-${key}`} className={adminLabelClass}>
              {key === "from" ? "From" : "To"}
            </label>
            <input
              id={`an-${key}`}
              type="date"
              value={filters[key] ?? ""}
              onChange={(e) => set({ [key]: e.target.value || undefined })}
              className={adminInputClass}
            />
          </div>
        ))}
        {select(
          "an-domain",
          "Domain",
          filters.domain,
          (domain) => set({ domain }),
          EVENT_DOMAINS.filter((d) => !domains || domains.includes(d.id)).map(
            (d) => [d.id, d.name],
          ),
        )}
        {reviewers ? (
          <>
            {select(
              "an-round",
              "Round",
              filters.round?.toString(),
              (r) => set({ round: r ? (Number(r) as 1 | 2) : undefined }),
              [
                ["1", "Round 1"],
                ["2", "Round 2"],
              ],
            )}
            {select(
              "an-payment",
              "Payment status",
              filters.paymentStatus,
              (paymentStatus) => set({ paymentStatus }),
              Object.entries(PAYMENT_STATUS_LABELS),
            )}
            {select(
              "an-stage",
              "Registration status",
              filters.stage,
              (stage) => set({ stage }),
              Object.entries(STAGE_LABELS) as [Stage, string][],
            )}
            {select(
              "an-verifier",
              "Payment reviewer",
              filters.verifier,
              (verifier) => set({ verifier }),
              reviewers.map((email) => [email, email]),
            )}
          </>
        ) : null}
      </div>
      {Object.values(filters).some(Boolean) ? (
        <button
          type="button"
          onClick={() => onChange({})}
          className={`${secondaryButtonClass} mt-3`}
        >
          Clear filters
        </button>
      ) : null}
    </AdminCard>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 font-display text-lg font-semibold text-white">
        {title}
      </h2>
      <div className="grid gap-5 xl:grid-cols-2">{children}</div>
    </section>
  );
}

function AdminCharts({ a }: { a: AdminAnalyticsData }) {
  const perDay =
    a.deadline.submittedLast7Days > 0
      ? (a.deadline.submittedLast7Days / 7).toFixed(1)
      : "0";
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Confirmed teams"
          tone="good"
          value={String(a.totals.confirmed)}
          hint={`${a.totals.unconfirmed} submitted but not confirmed`}
        />
        <StatCard
          label="Verified revenue"
          tone="good"
          value={formatInr(a.revenue.round1 + a.revenue.round2)}
          hint={`Round 1 ${formatInr(a.revenue.round1)} · Round 2 ${formatInr(a.revenue.round2)}`}
        />
        <StatCard
          label="Payments verified"
          value={a.successRatio === null ? "—" : `${a.successRatio}%`}
          hint="Of all payments submitted"
        />
        <StatCard
          label="Days to the deadline"
          value={String(a.deadline.daysLeft)}
          hint={`${perDay} teams a day this week. ${REGISTRATION_DEADLINE_LABEL}`}
        />
      </div>

      <Group title="Registrations">
        <RegistrationTrend a={a} />
        <ChartCard
          title="From submission to Round 2"
          subtitle="Teams that reached each step"
          columns={["Step", "Teams"]}
          rows={a.funnel.map((f) => [f.label, f.count])}
        >
          <BarList
            items={a.funnel.map((f) => ({
              label: f.label,
              value: f.count,
              note: a.funnel[0]!.count
                ? `${Math.round((f.count / a.funnel[0]!.count) * 100)}% of submitted`
                : undefined,
            }))}
          />
        </ChartCard>
        <ChartCard
          title="Teams by domain"
          columns={["Domain", "Teams", "Confirmed", "Participants"]}
          rows={a.domains.map((d) => [
            domainName(d.domainId),
            d.teams,
            d.confirmed,
            d.participants,
          ])}
        >
          <StackedBars
            series={[
              { key: "confirmed", label: "Confirmed", color: SERIES.green },
              { key: "other", label: "Not confirmed", color: SERIES.amber },
            ]}
            rows={a.domains.map((d) => ({
              label: domainName(d.domainId),
              values: { confirmed: d.confirmed, other: d.teams - d.confirmed },
            }))}
          />
        </ChartCard>
        <ChartCard
          title="Teams by round"
          columns={["Round", "Teams", "Payment verified"]}
          rows={a.rounds.map((r) => [`Round ${r.round}`, r.teams, r.confirmed])}
        >
          <StackedBars
            series={[
              {
                key: "confirmed",
                label: "Payment verified",
                color: SERIES.green,
              },
              { key: "other", label: "Not verified", color: SERIES.amber },
            ]}
            rows={a.rounds.map((r) => ({
              label: r.round === 1 ? "Round 1" : "Round 2 (shortlisted)",
              values: { confirmed: r.confirmed, other: r.teams - r.confirmed },
            }))}
          />
        </ChartCard>
        <TeamSizes a={a} />
        <ChartCard
          title="Incomplete registrations"
          subtitle="Not part of the registration counts"
          columns={["Where it stopped", "Teams"]}
          rows={a.incomplete.map((i) => [i.label, i.count])}
        >
          <BarList
            color={SERIES.amber}
            items={a.incomplete.map((i) => ({
              label: i.label,
              value: i.count,
            }))}
          />
        </ChartCard>
        <ProblemStatements a={a} />
      </Group>

      <Group title="Payments">
        <ChartCard
          title="Verified revenue"
          subtitle="By the day the payment was verified"
          columns={["Day", "Round 1 (₹)", "Round 2 (₹)"]}
          rows={a.revenueTrend.map((d) => [d.date, d.round1, d.round2])}
          empty="No verified payments for these filters."
        >
          <TimeColumns
            label="Verified revenue per day"
            data={a.revenueTrend}
            format={formatInr}
            series={[
              { key: "round1", label: "Round 1", color: SERIES.green },
              { key: "round2", label: "Round 2", color: SERIES.blue },
            ]}
          />
        </ChartCard>
        <ChartCard
          title="Verified and unverified amounts"
          subtitle="Only the first line is revenue"
          columns={["Status", "Payments", "Amount (₹)"]}
          rows={a.paymentComparison.map((p) => [p.label, p.count, p.amount])}
        >
          <BarList
            format={formatInr}
            items={a.paymentComparison.map((p) => ({
              label: p.label,
              value: p.amount,
              note: `${p.count} payments`,
            }))}
          />
        </ChartCard>
        <ChartCard
          title="Decisions"
          subtitle={
            a.turnaround.medianHours === null
              ? undefined
              : `Half are decided within ${a.turnaround.medianHours} hours. Average ${a.turnaround.averageHours} hours.`
          }
          columns={["Day", "Approved", "Correction requested", "Rejected"]}
          rows={a.verificationTrend.map((d) => [
            d.date,
            d.approved,
            d.correction_requested,
            d.rejected,
          ])}
          empty="No payment has been decided for these filters."
        >
          <TimeColumns
            label="Payment decisions per day"
            data={a.verificationTrend}
            series={[
              { key: "approved", label: "Approved", color: SERIES.green },
              {
                key: "correction_requested",
                label: "Correction requested",
                color: SERIES.amber,
              },
              { key: "rejected", label: "Rejected", color: SERIES.red },
            ]}
          />
        </ChartCard>
        <ChartCard
          title="Waiting for verification"
          subtitle="Time since the team submitted"
          columns={["Waiting", "Payments", "Unverified amount (₹)"]}
          rows={a.ageing.map((g) => [g.label, g.count, g.amount])}
        >
          <BarList
            color={SERIES.amber}
            items={a.ageing.map((g) => ({
              label: g.label,
              value: g.count,
              note: g.count ? `${formatInr(g.amount)} not verified` : undefined,
            }))}
          />
        </ChartCard>
        <ChartCard
          title="Why payments were rejected"
          columns={["Reason", "Payments"]}
          rows={a.rejectionReasons.map((r) => [r.reason, r.count])}
          empty="No rejected payments for these filters."
        >
          <BarList
            color={SERIES.red}
            items={a.rejectionReasons.map((r) => ({
              label: r.reason,
              value: r.count,
            }))}
          />
        </ChartCard>
      </Group>

      <Group title="Reviewers and emails">
        <ChartCard
          title="Payment reviewers"
          subtitle="Decisions in this period, and payments open now"
          columns={[
            "Reviewer",
            "Verified",
            "Correction requested",
            "Rejected",
            "Open now",
          ]}
          rows={a.reviewerActivity.map((r) => [
            r.email,
            r.approved,
            r.corrections,
            r.rejected,
            r.open,
          ])}
          empty="Nobody has reviewed a payment for these filters."
        >
          <StackedBars
            series={[
              { key: "approved", label: "Verified", color: SERIES.green },
              {
                key: "corrections",
                label: "Correction requested",
                color: SERIES.amber,
              },
              { key: "rejected", label: "Rejected", color: SERIES.red },
              { key: "open", label: "Open now", color: SERIES.blue },
            ]}
            rows={a.reviewerActivity.map((r) => ({
              label: r.email,
              values: {
                approved: r.approved,
                corrections: r.corrections,
                rejected: r.rejected,
                open: r.open,
              },
            }))}
          />
        </ChartCard>
        <ChartCard
          title="Emails"
          subtitle="By the day someone clicked Send"
          columns={["Day", "Sent", "Failed"]}
          rows={a.emailTrend.map((d) => [d.date, d.sent, d.failed])}
          empty="No email has been sent for these filters."
        >
          <TimeColumns
            label="Emails per day"
            data={a.emailTrend}
            series={[
              { key: "sent", label: "Sent", color: SERIES.green },
              { key: "failed", label: "Failed", color: SERIES.red },
            ]}
          />
        </ChartCard>
      </Group>

      <Group title="Operations">
        <EvaluationProgress a={a} />
        <ChartCard
          title={`${LEAD_ROLE} activity`}
          subtitle="Recorded actions, from the audit log"
          columns={[LEAD_ROLE, "Actions", "Last active"]}
          rows={a.leadActivity.map((l) => [
            l.email,
            l.actions,
            formatDateTime(l.last),
          ])}
          empty="No recorded activity yet."
        >
          <BarList
            color={SERIES.blue}
            items={a.leadActivity.map((l) => ({
              label: l.email,
              value: l.actions,
              note: `Last active ${formatDateTime(l.last)}`,
            }))}
          />
        </ChartCard>
        <ChartCard
          title="Technical incidents"
          columns={["Day", "Errors", "Warnings"]}
          rows={a.incidentTrend.map((d) => [d.date, d.error, d.warning])}
          empty="No technical incidents recorded."
        >
          <TimeColumns
            label="Technical incidents per day"
            data={a.incidentTrend}
            series={[
              { key: "warning", label: "Warnings", color: SERIES.amber },
              { key: "error", label: "Errors", color: SERIES.red },
            ]}
          />
        </ChartCard>
      </Group>
    </>
  );
}

function RegistrationTrend({ a }: { a: LeadAnalyticsData }) {
  // Submitted and confirmed overlap, so they are two plots, never one stack.
  return (
    <ChartCard
      title="Registrations over time"
      columns={["Day", "Submitted", "Confirmed"]}
      rows={a.registrationTrend.map((d) => [d.date, d.submitted, d.confirmed])}
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm text-slate-300">Submitted</p>
          <TimeColumns
            label="Submitted registrations per day"
            data={a.registrationTrend}
            series={[
              { key: "submitted", label: "Submitted", color: SERIES.blue },
            ]}
          />
        </div>
        <div>
          <p className="mb-2 text-sm text-slate-300">
            Confirmed (payment verified)
          </p>
          <TimeColumns
            label="Confirmed registrations per day"
            data={a.registrationTrend}
            series={[
              { key: "confirmed", label: "Confirmed", color: SERIES.green },
            ]}
          />
        </div>
      </div>
    </ChartCard>
  );
}

function EvaluationProgress({ a }: { a: LeadAnalyticsData }) {
  const rows = a.domains.filter((d) => d.pptReceived + d.pptPending > 0);
  return (
    <ChartCard
      title="PPT evaluation by domain"
      subtitle="Waiting = PPT missing or not opened yet"
      columns={[
        "Domain",
        "PPT received",
        "PPT pending",
        "In review",
        "Completed",
        "Recommended",
        "Shortlisted",
      ]}
      rows={rows.map((d) => [
        domainName(d.domainId),
        d.pptReceived,
        d.pptPending,
        d.inReview,
        d.completed,
        d.recommended,
        d.shortlisted,
      ])}
      empty="No confirmed teams for these filters."
    >
      <StackedBars
        series={EVALUATION_SERIES}
        rows={rows.map((d) => ({
          label: domainName(d.domainId),
          values: {
            completed: d.completed,
            inReview: d.inReview,
            waiting: d.notStarted + d.pptPending,
          },
        }))}
      />
    </ChartCard>
  );
}

function TeamSizes({ a }: { a: LeadAnalyticsData }) {
  return (
    <ChartCard
      title="Team sizes"
      columns={["Avengers", "Teams"]}
      rows={a.teamSizes.map((s) => [`${s.size} Avengers`, s.teams])}
    >
      <BarList
        items={a.teamSizes.map((s) => ({
          label: `${s.size} Avengers`,
          value: s.teams,
        }))}
      />
    </ChartCard>
  );
}

function ProblemStatements({ a }: { a: LeadAnalyticsData }) {
  const title = (id: string) => findProblemStatement(id)?.title ?? "";
  const top = a.problemStatements.slice(0, 8);
  return (
    <ChartCard
      title="Problem statements"
      subtitle={
        a.problemStatements.length > top.length
          ? `Top ${top.length} of ${a.problemStatements.length}. The table has all of them.`
          : undefined
      }
      columns={["Problem statement", "Teams"]}
      rows={a.problemStatements.map((p) => [
        `${p.psId} ${title(p.psId)}`,
        p.teams,
      ])}
    >
      <BarList
        items={top.map((p) => ({
          label: `${p.psId} ${title(p.psId)}`,
          value: p.teams,
        }))}
      />
    </ChartCard>
  );
}
