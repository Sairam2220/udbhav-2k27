// UDBHAV 2K27 — one definition of every number in the operations dashboards.
//
// Pure functions over database rows, so they can be unit tested. The rules:
//  * A registration is CONFIRMED only when it is complete, its Round 1 payment
//    is approved and its registration status is "confirmed".
//  * Revenue counts approved payments only. Pending, correction-requested and
//    rejected amounts are never part of it.
//  * One team is counted once; a student who appears twice is counted once.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { fetchAll } from "./db.ts";
import { REGISTRATION_DEADLINE } from "./validation.ts";

export type Stage =
  | "DRAFT"
  | "INCOMPLETE"
  | "PENDING_PAYMENT"
  | "PAYMENT_SUBMITTED"
  | "UNDER_VERIFICATION"
  | "PAYMENT_VERIFIED"
  | "PAYMENT_REJECTED"
  | "CORRECTION_REQUIRED"
  | "EXPIRED"
  | "CONFIRMED";

export interface ReservationRow {
  team_id: string;
  team_name: string;
  team_size: number;
  created_at: string;
  expires_at: string;
  used_at: string | null;
}
export interface TeamRow {
  id: string;
  team_id: string;
  team_name: string;
  team_size: number;
  domain_id: string;
  problem_statement_id: string;
  registration_status: string;
  shortlisted_at: string | null;
  created_at: string;
}
export interface MemberRow {
  team_id: string;
  member_number: number;
  registration_number: string;
  college_type: string;
  college_name: string | null;
}
export interface PaymentRow {
  id: string;
  team_id: string;
  round: number;
  amount: number | string | null;
  payment_status: string;
  submitted_at: string | null;
  verification_started_at: string | null;
  reviewed_at: string | null;
  reviewed_by_email: string | null;
  verification_started_email: string | null;
  created_at: string;
}
/** Every email this system tried to send, without its content. */
export interface EmailRow {
  email_type: string;
  status: string;
  sent_by_email: string | null;
  created_at: string;
}
export interface SubmissionRow {
  team_id: string;
  submitted_at: string;
  evaluation_status: "not_started" | "in_review" | "completed";
  recommended: boolean | null;
  evaluated_at: string | null;
}
/** Audit entries about payment decisions and lead activity. */
export interface ActivityRow {
  action: string;
  actor_email: string | null;
  actor_role: string;
  entity_id: string | null;
  team_ref: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}
export interface IncidentRow {
  level: string;
  created_at: string;
}

export interface Dataset {
  reservations: ReservationRow[];
  teams: TeamRow[];
  members: MemberRow[];
  payments: PaymentRow[];
  submissions: SubmissionRow[];
  activity: ActivityRow[];
  incidents: IncidentRow[];
  emails: EmailRow[];
}

export interface Filters {
  from?: string;
  to?: string;
  round?: number;
  domain?: string;
  paymentStatus?: string;
  stage?: string;
  /** Email of the person who reviewed (or opened) the payment. */
  verifier?: string;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Calendar day in India (YYYY-MM-DD). */
export function istDay(iso: string): string {
  return new Date(Date.parse(iso) + 5.5 * HOUR).toISOString().slice(0, 10);
}
const nameKey = (name: string) => name.trim().toLowerCase();
const studentKey = (m: MemberRow) =>
  `${m.college_type === "Other" ? (m.college_name ?? "").trim().toLowerCase() : "srkr"}|${m.registration_number.trim().toLowerCase()}`;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
/** Who decided the payment, or who opened it if it is still undecided. */
const reviewer = (p: PaymentRow) =>
  p.reviewed_by_email ?? p.verification_started_email;
const submittedAt = (p: PaymentRow) => p.submitted_at ?? p.created_at;

/** The registration lifecycle, derived from the stored statuses. */
export function registrationStage(
  team: Pick<TeamRow, "registration_status">,
  complete: boolean,
  payment:
    Pick<PaymentRow, "payment_status" | "verification_started_at"> | undefined,
): Stage {
  if (!complete) return "INCOMPLETE";
  switch (payment?.payment_status) {
    case "approved":
      return team.registration_status === "confirmed"
        ? "CONFIRMED"
        : "PAYMENT_VERIFIED";
    case "rejected":
      return "PAYMENT_REJECTED";
    case "under_review":
      return payment.verification_started_at
        ? "UNDER_VERIFICATION"
        : "PAYMENT_SUBMITTED";
    case "correction_requested":
      return "CORRECTION_REQUIRED";
    default:
      return "PENDING_PAYMENT";
  }
}

export interface ClassifiedTeam extends TeamRow {
  members: MemberRow[];
  complete: boolean;
  stage: Stage;
  round1?: PaymentRow;
  round2?: PaymentRow;
  submission?: SubmissionRow;
}

export function classifyTeams(data: Dataset): ClassifiedTeam[] {
  const members = new Map<string, MemberRow[]>();
  for (const m of data.members) {
    const list = members.get(m.team_id);
    if (list) list.push(m);
    else members.set(m.team_id, [m]);
  }
  const payments = new Map(
    data.payments.map((p) => [`${p.team_id}:${p.round}`, p]),
  );
  const submissions = new Map(data.submissions.map((s) => [s.team_id, s]));
  return data.teams.map((team) => {
    const own = members.get(team.id) ?? [];
    const complete =
      own.length === team.team_size && own.some((m) => m.member_number === 1);
    const round1 = payments.get(`${team.id}:1`);
    return {
      ...team,
      members: own,
      complete,
      stage: registrationStage(team, complete, round1),
      round1,
      round2: payments.get(`${team.id}:2`),
      submission: submissions.get(team.id),
    };
  });
}

/**
 * Started but never submitted. A visitor who reserved several IDs under one
 * team name is one draft, and a team that did submit is not a draft.
 */
export function openDrafts(
  data: {
    reservations: ReservationRow[];
    teams: Pick<TeamRow, "team_name">[];
  },
  now = Date.now(),
): (ReservationRow & { stage: "DRAFT" | "EXPIRED" })[] {
  const submitted = new Set(data.teams.map((t) => nameKey(t.team_name)));
  const latest = new Map<string, ReservationRow>();
  for (const r of data.reservations) {
    const key = nameKey(r.team_name);
    if (r.used_at || submitted.has(key)) continue;
    const seen = latest.get(key);
    if (!seen || seen.created_at < r.created_at) latest.set(key, r);
  }
  return [...latest.values()].map((r) => ({
    ...r,
    stage: Date.parse(r.expires_at) > now ? "DRAFT" : "EXPIRED",
  }));
}

export function buildMetrics(data: Dataset, now = Date.now()) {
  const teams = classifyTeams(data);
  const drafts = openDrafts(data, now);
  const confirmed = teams.filter((t) => t.stage === "CONFIRMED");
  const active = drafts.filter((d) => d.stage === "DRAFT").length;
  const expired = drafts.length - active;
  const complete = teams.filter((t) => t.complete).length;
  const byStatus = (...statuses: string[]) =>
    data.payments.filter((p) => statuses.includes(p.payment_status));
  const total = (rows: PaymentRow[]) =>
    sum(rows.map((p) => Number(p.amount ?? 0)));
  const verified = byStatus("approved");
  const round1Revenue = total(verified.filter((p) => p.round === 1));
  const round2Revenue = total(verified.filter((p) => p.round === 2));
  const confirmedMembers = confirmed.flatMap((t) => t.members);

  const stages = Object.fromEntries(
    (
      [
        "INCOMPLETE",
        "PENDING_PAYMENT",
        "PAYMENT_SUBMITTED",
        "UNDER_VERIFICATION",
        "PAYMENT_VERIFIED",
        "PAYMENT_REJECTED",
        "CORRECTION_REQUIRED",
        "CONFIRMED",
      ] as Stage[]
    ).map((stage) => [stage, teams.filter((t) => t.stage === stage).length]),
  );

  return {
    registration: {
      // Only a final submission counts. Teams that only entered their details
      // are drafts (stages.DRAFT) and never part of these numbers.
      started: teams.length,
      complete,
      incomplete: teams.length - complete,
      confirmed: confirmed.length,
      confirmedParticipants: new Set(confirmedMembers.map(studentKey)).size,
      expired,
      averageTeamSize: confirmed.length
        ? Math.round((confirmedMembers.length / confirmed.length) * 10) / 10
        : null,
      stages: { DRAFT: active, EXPIRED: expired, ...stages } as Record<
        Stage,
        number
      >,
    },
    payments: {
      submitted: data.payments.filter((p) => p.payment_status !== "pending")
        .length,
      pendingVerification: byStatus("pending", "under_review").length,
      // Opened by a reviewer, no decision yet. Part of pendingVerification.
      underReview: byStatus("pending", "under_review").filter(
        (p) => p.verification_started_at,
      ).length,
      correctionRequested: byStatus("correction_requested").length,
      verified: verified.length,
      rejected: byStatus("rejected").length,
      round1Revenue,
      round2Revenue,
      verifiedRevenue: round1Revenue + round2Revenue,
      unverifiedAmount: total(
        byStatus("pending", "under_review", "correction_requested"),
      ),
      rejectedAmount: total(byStatus("rejected")),
    },
    emails: {
      sent: data.emails.filter((e) => e.status === "sent").length,
      failed: data.emails.filter((e) => e.status === "failed").length,
    },
    evaluation: {
      received: data.submissions.length,
      // Only confirmed teams are expected to have a PPT.
      pending: confirmed.filter((t) => !t.submission).length,
      completed: data.submissions.filter(
        (s) => s.evaluation_status === "completed",
      ).length,
      recommended: data.submissions.filter((s) => s.recommended).length,
      shortlisted: teams.filter((t) => t.shortlisted_at).length,
    },
  };
}
export type Metrics = ReturnType<typeof buildMetrics>;

const DECISIONS = [
  "payment_approved",
  "payment_rejected",
  "payment_correction_requested",
];

function perDay<K extends string>(
  entries: { day: string; key: K; value: number }[],
  keys: K[],
): (Record<K, number> & { date: string })[] {
  if (entries.length === 0) return [];
  const days = new Map<string, Record<K, number>>();
  const sorted = entries.map((e) => e.day).sort();
  // Every day in the range is present, so quiet days show as zero.
  for (
    let t = Date.parse(sorted[0]!);
    t <= Date.parse(sorted[sorted.length - 1]!);
    t += DAY
  ) {
    days.set(
      new Date(t).toISOString().slice(0, 10),
      Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>,
    );
  }
  for (const e of entries) days.get(e.day)![e.key] += e.value;
  return [...days].map(([date, values]) => ({ date, ...values }));
}

function countBy<T>(rows: T[], key: (row: T) => string | number) {
  const counts = new Map<string | number, number>();
  for (const row of rows) counts.set(key(row), (counts.get(key(row)) ?? 0) + 1);
  return counts;
}

export function buildAnalytics(
  data: Dataset,
  filters: Filters = {},
  now = Date.now(),
) {
  const inRange = (iso: string) =>
    (!filters.from || istDay(iso) >= filters.from) &&
    (!filters.to || istDay(iso) <= filters.to);
  // Domain, status and round choose teams; the dates apply to the day each
  // plotted thing happened.
  const scoped = classifyTeams(data).filter((t) => {
    if (filters.domain && t.domain_id !== filters.domain) return false;
    if (filters.stage && t.stage !== filters.stage) return false;
    const payment = filters.round === 2 ? t.round2 : t.round1;
    if (filters.round === 2 && !t.shortlisted_at) return false;
    if (
      filters.paymentStatus &&
      payment?.payment_status !== filters.paymentStatus
    )
      return false;
    if (
      filters.verifier &&
      ![t.round1, t.round2].some(
        (p) =>
          p &&
          (!filters.round || p.round === filters.round) &&
          reviewer(p) === filters.verifier,
      )
    )
      return false;
    return true;
  });
  const teams = scoped.filter((t) => inRange(t.created_at));
  const scopedIds = new Set(scoped.map((t) => t.id));
  // Drafts have no domain, payment or round yet.
  const drafts =
    filters.domain ||
    filters.paymentStatus ||
    filters.verifier ||
    filters.round === 2 ||
    (filters.stage && !["DRAFT", "EXPIRED"].includes(filters.stage))
      ? []
      : openDrafts(data, now).filter(
          (d) =>
            inRange(d.created_at) &&
            (!filters.stage || d.stage === filters.stage),
        );
  const roundOk = (round: number) => !filters.round || filters.round === round;
  const allPayments = data.payments.filter(
    (p) =>
      scopedIds.has(p.team_id) &&
      roundOk(p.round) &&
      (!filters.verifier || reviewer(p) === filters.verifier),
  );
  const payments = allPayments.filter((p) => inRange(submittedAt(p)));
  const confirmed = teams.filter((t) => t.stage === "CONFIRMED");
  const amount = (rows: PaymentRow[]) =>
    sum(rows.map((p) => Number(p.amount ?? 0)));

  /* Payment decisions. Older decisions have no audit entry with a submission
     time, so they are taken from the payment itself. */
  const paymentTeams = new Map(allPayments.map((p) => [p.id, p]));
  const logged = data.activity.filter(
    (a) =>
      DECISIONS.includes(a.action) &&
      paymentTeams.has(a.entity_id ?? "") &&
      a.details?.submitted_at &&
      (!filters.verifier || a.actor_email === filters.verifier),
  );
  const loggedIds = new Set(logged.map((a) => a.entity_id));
  const decisions = [
    ...logged.map((a) => ({
      action: a.action,
      at: a.created_at,
      by: a.actor_email,
      submitted: String(a.details!.submitted_at),
      reason: String(a.details!.reason_code ?? "Not categorised"),
    })),
    ...allPayments
      .filter(
        (p) =>
          p.reviewed_at &&
          !loggedIds.has(p.id) &&
          DECISIONS.includes(`payment_${p.payment_status}`),
      )
      .map((p) => ({
        action: `payment_${p.payment_status}`,
        at: p.reviewed_at!,
        by: p.reviewed_by_email,
        submitted: submittedAt(p),
        reason: "Not categorised",
      })),
  ].filter((d) => inRange(d.at));
  const hours = decisions
    .map((d) => (Date.parse(d.at) - Date.parse(d.submitted)) / HOUR)
    .filter((h) => h >= 0)
    .sort((a, b) => a - b);
  const round = (n: number) => Math.round(n * 10) / 10;

  const verified = allPayments.filter(
    (p) =>
      p.payment_status === "approved" &&
      inRange(p.reviewed_at ?? submittedAt(p)),
  );
  const waiting = payments.filter((p) =>
    ["pending", "under_review"].includes(p.payment_status),
  );
  const correction = payments.filter(
    (p) => p.payment_status === "correction_requested",
  );
  const rejected = payments.filter((p) => p.payment_status === "rejected");
  const ageing = (
    [
      ["Under 24 hours", 0, 1],
      ["1–2 days", 1, 3],
      ["3–6 days", 3, 7],
      ["7 days or more", 7, Infinity],
    ] as const
  ).map(([label, min, max]) => {
    const rows = waiting.filter((p) => {
      const days = (now - Date.parse(submittedAt(p))) / DAY;
      return days >= min && days < max;
    });
    return { label, count: rows.length, amount: amount(rows) };
  });

  const domains = [...new Set(teams.map((t) => t.domain_id))]
    .map((domainId) => {
      const own = teams.filter((t) => t.domain_id === domainId);
      const ready = own.filter((t) => t.stage === "CONFIRMED");
      const status = (value: string) =>
        own.filter((t) => t.submission?.evaluation_status === value).length;
      return {
        domainId,
        teams: own.length,
        confirmed: ready.length,
        participants: new Set(ready.flatMap((t) => t.members).map(studentKey))
          .size,
        pptReceived: own.filter((t) => t.submission).length,
        pptPending: ready.filter((t) => !t.submission).length,
        notStarted: status("not_started"),
        inReview: status("in_review"),
        completed: status("completed"),
        recommended: own.filter((t) => t.submission?.recommended).length,
        shortlisted: own.filter((t) => t.shortlisted_at).length,
      };
    })
    .sort((a, b) => b.teams - a.teams);

  const leads = new Map<
    string,
    { email: string; actions: number; last: string }
  >();
  for (const a of data.activity) {
    if (a.actor_role !== "lab_tech_lead" || !inRange(a.created_at)) continue;
    const email = a.actor_email ?? "Unknown";
    const lead = leads.get(email) ?? { email, actions: 0, last: a.created_at };
    lead.actions += 1;
    if (a.created_at > lead.last) lead.last = a.created_at;
    leads.set(email, lead);
  }

  /* Work per reviewer: decisions in the range, and what is open right now. */
  const reviewers = new Map<
    string,
    {
      email: string;
      open: number;
      approved: number;
      rejected: number;
      corrections: number;
    }
  >();
  const reviewerRow = (email: string) => {
    const row = reviewers.get(email) ?? {
      email,
      open: 0,
      approved: 0,
      rejected: 0,
      corrections: 0,
    };
    reviewers.set(email, row);
    return row;
  };
  for (const d of decisions) {
    if (!d.by) continue;
    const row = reviewerRow(d.by);
    if (d.action === "payment_approved") row.approved += 1;
    else if (d.action === "payment_rejected") row.rejected += 1;
    else row.corrections += 1;
  }
  for (const p of allPayments)
    if (
      ["pending", "under_review"].includes(p.payment_status) &&
      p.verification_started_email
    )
      reviewerRow(p.verification_started_email).open += 1;

  const recent = scoped.filter(
    (t) => now - Date.parse(t.created_at) < 7 * DAY,
  ).length;

  return {
    totals: {
      started: teams.length,
      submitted: teams.length,
      confirmed: confirmed.length,
      unconfirmed: teams.length - confirmed.length,
      participants: new Set(confirmed.flatMap((t) => t.members).map(studentKey))
        .size,
    },
    registrationTrend: perDay(
      [
        ...teams.map((t) => ({
          day: istDay(t.created_at),
          key: "submitted" as const,
          value: 1,
        })),
        ...scoped
          .filter((t) => t.stage === "CONFIRMED")
          .map((t) => t.round1?.reviewed_at ?? t.created_at)
          .filter(inRange)
          .map((at) => ({
            day: istDay(at),
            key: "confirmed" as const,
            value: 1,
          })),
      ],
      ["submitted", "confirmed"],
    ),
    rounds: [
      { round: 1, teams: teams.length, confirmed: confirmed.length },
      {
        round: 2,
        teams: teams.filter((t) => t.shortlisted_at).length,
        confirmed: teams.filter((t) => t.round2?.payment_status === "approved")
          .length,
      },
    ],
    domains,
    problemStatements: [...countBy(teams, (t) => t.problem_statement_id)]
      .map(([psId, count]) => ({ psId: String(psId), teams: count }))
      .sort((a, b) => b.teams - a.teams),
    teamSizes: [4, 5, 6].map((size) => ({
      size,
      teams: teams.filter((t) => t.team_size === size).length,
    })),
    funnel: [
      { label: "Submitted", count: teams.length },
      { label: "Confirmed", count: confirmed.length },
      {
        label: "PPT received",
        count: confirmed.filter((t) => t.submission).length,
      },
      {
        label: "Shortlisted",
        count: confirmed.filter((t) => t.shortlisted_at).length,
      },
      {
        label: "Round 2 paid",
        count: confirmed.filter((t) => t.round2?.payment_status === "approved")
          .length,
      },
    ],
    incomplete: [
      {
        label: "Draft, started in the last 24 hours",
        count: drafts.filter(
          (d) => d.stage === "DRAFT" && now - Date.parse(d.created_at) < DAY,
        ).length,
      },
      {
        label: "Draft, older than 24 hours",
        count: drafts.filter(
          (d) => d.stage === "DRAFT" && now - Date.parse(d.created_at) >= DAY,
        ).length,
      },
      {
        label: "Submitted with Avenger details missing",
        count: teams.filter((t) => !t.complete).length,
      },
      {
        label: "Expired without submitting",
        count: drafts.filter((d) => d.stage === "EXPIRED").length,
      },
    ],
    deadline: {
      at: REGISTRATION_DEADLINE,
      daysLeft: Math.max(
        0,
        Math.ceil((Date.parse(REGISTRATION_DEADLINE) - now) / DAY),
      ),
      submittedLast7Days: recent,
    },
    revenueTrend: perDay(
      verified.map((p) => ({
        day: istDay(p.reviewed_at ?? submittedAt(p)),
        key: p.round === 2 ? ("round2" as const) : ("round1" as const),
        value: Number(p.amount ?? 0),
      })),
      ["round1", "round2"],
    ),
    revenue: {
      round1: amount(verified.filter((p) => p.round === 1)),
      round2: amount(verified.filter((p) => p.round === 2)),
    },
    verificationTrend: perDay(
      decisions.map((d) => ({
        day: istDay(d.at),
        key: d.action.replace("payment_", "") as
          "approved" | "rejected" | "correction_requested",
        value: 1,
      })),
      ["approved", "rejected", "correction_requested"],
    ),
    ageing,
    rejectionReasons: [
      ...countBy(
        decisions.filter((d) => d.action === "payment_rejected"),
        (d) => d.reason,
      ),
    ]
      .map(([reason, count]) => ({ reason: String(reason), count }))
      .sort((a, b) => b.count - a.count),
    turnaround: {
      decisions: hours.length,
      medianHours: hours.length
        ? round(
            (hours[Math.floor((hours.length - 1) / 2)]! +
              hours[Math.ceil((hours.length - 1) / 2)]!) /
              2,
          )
        : null,
      averageHours: hours.length ? round(sum(hours) / hours.length) : null,
    },
    paymentComparison: [
      { label: "Verified", count: verified.length, amount: amount(verified) },
      {
        label: "Awaiting verification",
        count: waiting.length,
        amount: amount(waiting),
      },
      {
        label: "Correction requested",
        count: correction.length,
        amount: amount(correction),
      },
      { label: "Rejected", count: rejected.length, amount: amount(rejected) },
    ],
    successRatio: payments.length
      ? Math.round(
          (payments.filter((p) => p.payment_status === "approved").length /
            payments.length) *
            100,
        )
      : null,
    reviewerActivity: [...reviewers.values()].sort(
      (a, b) =>
        b.approved +
        b.rejected +
        b.corrections -
        (a.approved + a.rejected + a.corrections),
    ),
    emailTrend: perDay(
      data.emails
        .filter(
          (e) =>
            inRange(e.created_at) &&
            ["sent", "failed"].includes(e.status) &&
            (!filters.verifier || e.sent_by_email === filters.verifier),
        )
        .map((e) => ({
          day: istDay(e.created_at),
          key: e.status as "sent" | "failed",
          value: 1,
        })),
      ["sent", "failed"],
    ),
    leadActivity: [...leads.values()].sort((a, b) => b.actions - a.actions),
    incidentTrend: perDay(
      data.incidents
        .filter((i) => inRange(i.created_at))
        .map((i) => ({
          day: istDay(i.created_at),
          key: i.level as "error" | "warning",
          value: 1,
        })),
      ["error", "warning"],
    ),
  };
}
export type Analytics = ReturnType<typeof buildAnalytics>;

/**
 * Load what the calculations need. With `domains`, only those domains' teams
 * and their related rows are returned, and nothing that is not tied to a team.
 */
export async function loadDataset(
  admin: SupabaseClient,
  domains: string[] | null = null,
): Promise<Dataset> {
  const read = async <T>(
    table: string,
    columns: string,
    order: string,
    // deno-lint-ignore no-explicit-any
    refine: (query: any) => any = (q) => q,
  ): Promise<T[]> => {
    const { data, error } = await fetchAll<T>((from, to) =>
      refine(admin.from(table).select(columns)).order(order).range(from, to),
    );
    if (error) throw new Error(`${table}: ${error.message}`);
    return data;
  };
  const [
    reservations,
    teams,
    members,
    payments,
    submissions,
    activity,
    incidents,
    emails,
  ] = await Promise.all([
    domains
      ? Promise.resolve([])
      : read<ReservationRow>(
          "team_id_reservations",
          "team_id, team_name, team_size, created_at, expires_at, used_at",
          "team_id",
        ),
    read<TeamRow>(
      "teams",
      "id, team_id, team_name, team_size, domain_id, problem_statement_id, registration_status, shortlisted_at, created_at",
      "id",
      (q) => (domains ? q.in("domain_id", domains) : q),
    ),
    read<MemberRow>(
      "team_members",
      "team_id, member_number, registration_number, college_type, college_name",
      "id",
    ),
    read<PaymentRow>(
      "payments",
      "id, team_id, round, amount, payment_status, submitted_at, verification_started_at, verification_started_email, reviewed_at, reviewed_by_email, created_at",
      "id",
    ),
    read<SubmissionRow>(
      "ppt_submissions",
      "team_id, submitted_at, evaluation_status, recommended, evaluated_at",
      "team_id",
    ),
    domains
      ? Promise.resolve([])
      : read<ActivityRow>(
          "audit_log",
          "action, actor_email, actor_role, entity_id, team_ref, details, created_at",
          "id",
          (q) => q.or(`actor_role.eq.lab_tech_lead,action.in.(${DECISIONS})`),
        ),
    domains
      ? Promise.resolve([])
      : read<IncidentRow>("system_events", "level, created_at", "id"),
    domains
      ? Promise.resolve([])
      : read<EmailRow>(
          "email_logs",
          "email_type, status, sent_by_email, created_at",
          "id",
        ),
  ]);
  if (!domains)
    return {
      reservations,
      teams,
      members,
      payments,
      submissions,
      activity,
      incidents,
      emails,
    };
  const ids = new Set(teams.map((t) => t.id));
  const own = <T extends { team_id: string }>(rows: T[]) =>
    rows.filter((row) => ids.has(row.team_id));
  return {
    reservations,
    teams,
    members: own(members),
    payments: own(payments),
    submissions: own(submissions),
    activity,
    incidents,
    emails,
  };
}

/** Read analytics filters from a request body; anything unknown is ignored. */
export function readFilters(raw: unknown): Filters {
  const f = (raw ?? {}) as Record<string, unknown>;
  const text = (v: unknown) =>
    typeof v === "string" && v.trim() ? v.trim() : undefined;
  const day = (v: unknown) =>
    /^\d{4}-\d{2}-\d{2}$/.test(text(v) ?? "") ? text(v) : undefined;
  return {
    from: day(f.from),
    to: day(f.to),
    round: f.round === 1 || f.round === 2 ? f.round : undefined,
    domain: text(f.domain),
    paymentStatus: text(f.paymentStatus),
    stage: text(f.stage),
    verifier: text(f.verifier),
  };
}
