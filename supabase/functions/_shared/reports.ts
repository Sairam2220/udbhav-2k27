// UDBHAV 2K27 — downloadable reports. Every report is built on the server from
// database rows and uses the counting rules in metrics.ts.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { fetchAll } from "./db.ts";
import {
  buildAnalytics,
  classifyTeams,
  istDay,
  loadDataset,
  openDrafts,
  type ClassifiedTeam,
} from "./metrics.ts";

type Cell = string | number | null;
export interface Report {
  columns: string[];
  rows: Cell[][];
}

export const REPORT_TYPES = [
  "confirmed_registrations",
  "verified_payments",
  "pending_payments",
  "rejected_payments",
  "incomplete_registrations",
  "round_revenue",
  "domain_teams",
  "ppt_submissions",
  "evaluation_progress",
  "lead_activity",
  "verifier_activity",
  "emails_sent",
  "email_failures",
  "audit_activity",
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

const DOMAIN_NAMES: Record<string, string> = {
  aiml: "AI",
  iot: "IoT & Smart Automation",
  cyber: "Cybersecurity",
  web: "Web & App Development",
  "first-year": "First-Year UI/UX Track",
  hma: "Healthcare (older record)",
};
const roleName = (role: string) =>
  ({
    admin: "Admin",
    lab_tech_lead: "Lab Lead / Tech Lead",
    payment_verifier: "Payment Verifier",
  })[role] ?? "System";
const domainName = (id: string) => DOMAIN_NAMES[id] ?? id;
/** Date and time in India, sortable in a spreadsheet. */
const time = (iso: string | null | undefined) =>
  iso
    ? new Date(Date.parse(iso) + 5.5 * 3_600_000)
        .toISOString()
        .slice(0, 16)
        .replace("T", " ")
    : null;

async function all<T>(
  // deno-lint-ignore no-explicit-any
  build: (from: number, to: number) => any,
): Promise<T[]> {
  const { data, error } = await fetchAll<T>(build);
  if (error) throw new Error(error.message);
  return data;
}

export async function buildReport(
  admin: SupabaseClient,
  type: ReportType,
  range: { from?: string; to?: string },
): Promise<Report> {
  const inRange = (iso: string) =>
    (!range.from || istDay(iso) >= range.from) &&
    (!range.to || istDay(iso) <= range.to);

  if (type === "emails_sent" || type === "email_failures") {
    const rows = await all<{
      created_at: string;
      sent_at: string | null;
      email_type: string;
      team_code: string | null;
      recipient_email: string;
      subject: string;
      status: string;
      sent_by_email: string | null;
      sent_by_role: string | null;
      is_resend: boolean;
      attempts: number;
      last_error: string | null;
      provider_response: string | null;
    }>((from, to) =>
      admin
        .from("email_logs")
        .select(
          "created_at, sent_at, email_type, team_code, recipient_email, subject, status, sent_by_email, sent_by_role, is_resend, attempts, last_error, provider_response",
        )
        .eq("status", type === "emails_sent" ? "sent" : "failed")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    );
    return {
      columns: [
        "Created (IST)",
        "Sent (IST)",
        "Email",
        "Team ID",
        "Recipient",
        "Subject",
        "Status",
        "Sent By",
        "Role",
        "Resend",
        "Attempts",
        type === "emails_sent" ? "Mail Server Answer" : "Error",
      ],
      rows: rows
        .filter((r) => inRange(r.sent_at ?? r.created_at))
        .map((r) => [
          time(r.created_at),
          time(r.sent_at),
          r.email_type,
          r.team_code,
          r.recipient_email,
          r.subject,
          r.status,
          r.sent_by_email,
          r.sent_by_role ? roleName(r.sent_by_role) : null,
          r.is_resend ? "Yes" : "No",
          r.attempts,
          type === "emails_sent" ? r.provider_response : r.last_error,
        ]),
    };
  }

  const activityRole = {
    lead_activity: "lab_tech_lead",
    verifier_activity: "payment_verifier",
    audit_activity: null,
  }[type as string];
  if (activityRole !== undefined) {
    const rows = await all<{
      created_at: string;
      actor_email: string | null;
      actor_role: string;
      action: string;
      entity: string;
      entity_id: string | null;
      previous_value: unknown;
      new_value: unknown;
      details: unknown;
    }>((from, to) => {
      const query = admin
        .from("audit_log")
        .select(
          "created_at, actor_email, actor_role, action, entity, entity_id, previous_value, new_value, details",
        );
      return (activityRole ? query.eq("actor_role", activityRole) : query)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to);
    });
    const json = (v: unknown) => (v == null ? null : JSON.stringify(v));
    return {
      columns: [
        "Time (IST)",
        "User",
        "Role",
        "Action",
        "Record Type",
        "Record ID",
        "Previous Value",
        "New Value",
        "Details",
      ],
      rows: rows
        .filter((r) => inRange(r.created_at))
        .map((r) => [
          time(r.created_at),
          r.actor_email,
          roleName(r.actor_role),
          r.action,
          r.entity,
          r.entity_id,
          json(r.previous_value),
          json(r.new_value),
          json(r.details),
        ]),
    };
  }

  const data = await loadDataset(admin);
  const teams = classifyTeams(data);
  const teamById = new Map(teams.map((t) => [t.id, t]));

  if (type === "round_revenue") {
    const rows: Cell[][] = [];
    for (const round of [1, 2]) {
      const own = data.payments.filter(
        (p) => p.round === round && inRange(p.submitted_at ?? p.created_at),
      );
      const part = (...statuses: string[]) => {
        const match = own.filter((p) => statuses.includes(p.payment_status));
        return [
          match.length,
          match.reduce((sum, p) => sum + Number(p.amount ?? 0), 0),
        ];
      };
      rows.push([
        `Round ${round}`,
        round === 1 ? "₹50 per Avenger" : "₹800 per team",
        ...part("approved"),
        ...part("pending", "under_review"),
        ...part("correction_requested"),
        ...part("rejected"),
      ]);
    }
    return {
      columns: [
        "Round",
        "Fee",
        "Verified Payments",
        "Verified Revenue (INR)",
        "Unverified: Awaiting Verification",
        "Unverified Amount (INR)",
        "Unverified: Correction Requested",
        "Correction Amount (INR)",
        "Rejected Payments",
        "Rejected Amount (INR)",
      ],
      rows,
    };
  }

  const leaders = new Map(
    (
      await all<{
        team_id: string;
        full_name: string;
        email: string;
        whatsapp_mobile_number: string | null;
      }>((from, to) =>
        admin
          .from("team_members")
          .select("team_id, full_name, email, whatsapp_mobile_number")
          .eq("member_number", 1)
          .order("id")
          .range(from, to),
      )
    ).map((m) => [m.team_id, m]),
  );
  const teamCells = (t: ClassifiedTeam): Cell[] => {
    const leader = leaders.get(t.id);
    return [
      t.team_id,
      t.team_name,
      leader?.full_name ?? null,
      leader?.email ?? null,
      leader?.whatsapp_mobile_number ?? null,
      domainName(t.domain_id),
      t.problem_statement_id,
      t.team_size,
    ];
  };
  const teamColumns = [
    "Team ID",
    "Team Name",
    "Team Leader",
    "Leader Email",
    "Leader Phone",
    "Domain",
    "PS ID",
    "Avengers",
  ];

  if (type.endsWith("_payments")) {
    const statuses = {
      verified_payments: ["approved"],
      pending_payments: ["pending", "under_review", "correction_requested"],
      rejected_payments: ["rejected"],
    }[type as "verified_payments" | "pending_payments" | "rejected_payments"];
    const payments = await all<{
      id: string;
      team_id: string;
      round: number;
      transaction_id: string;
      amount: number | null;
      payment_status: string;
      rejection_reason: string | null;
      received_amount: number | null;
      received_on: string | null;
      submitted_at: string | null;
      reviewed_at: string | null;
      reviewed_by_email: string | null;
      created_at: string;
    }>((from, to) =>
      admin
        .from("payments")
        .select(
          "id, team_id, round, transaction_id, amount, payment_status, rejection_reason, received_amount, received_on, submitted_at, reviewed_at, reviewed_by_email, created_at",
        )
        .in("payment_status", statuses)
        .order("created_at")
        .order("id")
        .range(from, to),
    );
    const amountLabel =
      type === "verified_payments"
        ? "Verified Amount (INR)"
        : type === "pending_payments"
          ? "Unverified Amount (INR)"
          : "Rejected Amount (INR)";
    return {
      columns: [
        ...teamColumns,
        "Round",
        "Transaction ID",
        amountLabel,
        "Status",
        "Submitted (IST)",
        "Reviewed (IST)",
        "Reviewed By",
        "Amount Received (INR)",
        "Received On",
        "Reason",
      ],
      rows: payments
        .filter((p) => inRange(p.submitted_at ?? p.created_at))
        .map((p) => {
          const team = teamById.get(p.team_id);
          return [
            ...(team ? teamCells(team) : teamColumns.map(() => null)),
            p.round,
            p.transaction_id,
            p.amount,
            p.payment_status,
            time(p.submitted_at ?? p.created_at),
            time(p.reviewed_at),
            p.reviewed_by_email,
            p.received_amount,
            p.received_on,
            p.rejection_reason,
          ];
        }),
    };
  }

  const selected = teams
    .filter((t) => inRange(t.created_at))
    .sort((a, b) => a.team_id.localeCompare(b.team_id));

  if (type === "incomplete_registrations") {
    return {
      columns: [
        "Team ID",
        "Team Name",
        "Planned Avengers",
        "Status",
        "Started (IST)",
        "Expires (IST)",
      ],
      rows: [
        ...openDrafts(data)
          .filter((d) => inRange(d.created_at))
          .map((d): Cell[] => [
            d.team_id,
            d.team_name,
            d.team_size,
            d.stage,
            time(d.created_at),
            time(d.expires_at),
          ]),
        ...selected
          .filter((t) => !t.complete)
          .map((t): Cell[] => [
            t.team_id,
            t.team_name,
            t.team_size,
            t.stage,
            time(t.created_at),
            null,
          ]),
      ],
    };
  }

  if (type === "evaluation_progress") {
    const { domains } = buildAnalytics(data, range);
    return {
      columns: [
        "Domain",
        "Teams",
        "Confirmed Teams",
        "PPTs Received",
        "PPTs Pending",
        "Not Started",
        "In Review",
        "Completed",
        "Recommended",
        "Shortlisted",
      ],
      rows: domains.map((d) => [
        domainName(d.domainId),
        d.teams,
        d.confirmed,
        d.pptReceived,
        d.pptPending,
        d.notStarted,
        d.inReview,
        d.completed,
        d.recommended,
        d.shortlisted,
      ]),
    };
  }

  if (type === "ppt_submissions") {
    const submissions = await all<{
      team_id: string;
      file_name: string | null;
      external_url: string | null;
      submitted_at: string;
      evaluation_status: string;
      score: number | null;
      recommended: boolean | null;
      evaluated_by_email: string | null;
    }>((from, to) =>
      admin
        .from("ppt_submissions")
        .select(
          "team_id, file_name, external_url, submitted_at, evaluation_status, score, recommended, evaluated_by_email",
        )
        .order("team_id")
        .range(from, to),
    );
    const byTeam = new Map(submissions.map((s) => [s.team_id, s]));
    return {
      columns: [
        ...teamColumns,
        "Registration",
        "PPT Status",
        "Submitted (IST)",
        "File or Link",
        "Evaluation",
        "Score",
        "Recommended",
        "Evaluated By",
        "Shortlisted",
      ],
      rows: selected
        .filter((t) => t.stage === "CONFIRMED" || byTeam.has(t.id))
        .map((t) => {
          const s = byTeam.get(t.id);
          return [
            ...teamCells(t),
            t.stage,
            s ? "Received" : "Pending",
            time(s?.submitted_at),
            s?.file_name ?? s?.external_url ?? null,
            s?.evaluation_status ?? null,
            s?.score ?? null,
            s?.recommended == null ? null : s.recommended ? "Yes" : "No",
            s?.evaluated_by_email ?? null,
            t.shortlisted_at ? "Yes" : "No",
          ];
        }),
    };
  }

  // confirmed_registrations, domain_teams
  const confirmedOnly = type === "confirmed_registrations";
  const sizes = new Map<string, string[]>();
  for (const m of await all<{
    team_id: string;
    member_number: number;
    tshirt_size: string | null;
  }>((from, to) =>
    admin
      .from("team_members")
      .select("team_id, member_number, tshirt_size")
      .order("member_number")
      .order("id")
      .range(from, to),
  ))
    sizes.set(m.team_id, [
      ...(sizes.get(m.team_id) ?? []),
      `AVENGER-${m.member_number}: ${m.tshirt_size ?? "Not given"}`,
    ]);
  return {
    columns: [
      ...teamColumns,
      "Registration",
      "Registered (IST)",
      "Round 1 Verified (INR)",
      "Shortlisted",
      "Round 2 Verified (INR)",
      "T-Shirt Sizes",
    ],
    rows: selected
      .filter((t) => !confirmedOnly || t.stage === "CONFIRMED")
      .sort((a, b) =>
        confirmedOnly ? 0 : a.domain_id.localeCompare(b.domain_id),
      )
      .map((t) => {
        const verified = (p: ClassifiedTeam["round1"]) =>
          p?.payment_status === "approved" ? Number(p.amount) : 0;
        return [
          ...teamCells(t),
          t.stage,
          time(t.created_at),
          verified(t.round1),
          t.shortlisted_at ? "Yes" : "No",
          verified(t.round2),
          sizes.get(t.id)?.join("; ") ?? null,
        ];
      }),
  };
}
