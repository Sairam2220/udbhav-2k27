// UDBHAV 2K27 — every payment with what a reviewer needs to pick the next one.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { fetchAll } from "./db.ts";
import {
  EMAIL_LOG_COLUMNS,
  emailState,
  PAYMENT_EMAIL_TYPES,
  type PaymentEmailLog,
} from "./paymentEmails.ts";
import {
  expectedAmount,
  normalizeTransactionId,
  paymentChecks,
} from "./payments.ts";

interface PaymentRecord {
  id: string;
  team_id: string;
  round: number;
  transaction_id: string;
  screenshot_path: string | null;
  amount: number | null;
  payment_status: string;
  rejection_reason: string | null;
  submitted_at: string | null;
  verification_started_at: string | null;
  verification_started_email: string | null;
  reviewed_at: string | null;
  reviewed_by_email: string | null;
  reviewed_by_role: string | null;
  received_amount: number | null;
  received_on: string | null;
  resubmitted_at: string | null;
  created_at: string;
}

export async function loadPaymentQueue(admin: SupabaseClient) {
  const read = async <T>(
    table: string,
    columns: string,
    // deno-lint-ignore no-explicit-any
    refine: (query: any) => any = (q) => q,
  ): Promise<T[]> => {
    const { data, error } = await fetchAll<T>((from, to) =>
      refine(admin.from(table).select(columns)).order("id").range(from, to),
    );
    if (error) throw new Error(`${table}: ${error.message}`);
    return data;
  };
  const [payments, teams, members, logs] = await Promise.all([
    read<PaymentRecord>(
      "payments",
      "id, team_id, round, transaction_id, screenshot_path, amount, payment_status, rejection_reason, submitted_at, verification_started_at, verification_started_email, reviewed_at, reviewed_by_email, reviewed_by_role, received_amount, received_on, resubmitted_at, created_at",
    ),
    read<{
      id: string;
      team_id: string;
      team_name: string;
      team_size: number;
      domain_id: string;
      registration_status: string;
      shortlisted_at: string | null;
    }>(
      "teams",
      "id, team_id, team_name, team_size, domain_id, registration_status, shortlisted_at",
    ),
    read<{
      team_id: string;
      member_number: number;
      full_name: string;
      email: string;
    }>("team_members", "team_id, member_number, full_name, email"),
    read<PaymentEmailLog>("email_logs", EMAIL_LOG_COLUMNS, (q) =>
      q.in("email_type", PAYMENT_EMAIL_TYPES),
    ),
  ]);

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const counts = new Map<string, number>();
  const leaders = new Map<string, { full_name: string; email: string }>();
  for (const m of members) {
    counts.set(m.team_id, (counts.get(m.team_id) ?? 0) + 1);
    if (m.member_number === 1) leaders.set(m.team_id, m);
  }
  const logsByPayment = new Map<string, PaymentEmailLog[]>();
  for (const log of logs) {
    if (!log.payment_id) continue;
    const list = logsByPayment.get(log.payment_id);
    if (list) list.push(log);
    else logsByPayment.set(log.payment_id, [log]);
  }
  const sameTransaction = new Map<string, PaymentRecord[]>();
  for (const p of payments) {
    const key = normalizeTransactionId(p.transaction_id);
    const list = sameTransaction.get(key);
    if (list) list.push(p);
    else sameTransaction.set(key, [p]);
  }

  return payments.map(({ screenshot_path, ...p }) => {
    const team = teamById.get(p.team_id);
    const leader = leaders.get(p.team_id);
    const memberCount = counts.get(p.team_id) ?? 0;
    return {
      ...p,
      submitted_at: p.submitted_at ?? p.created_at,
      has_screenshot: Boolean(screenshot_path),
      team_code: team?.team_id ?? null,
      team_name: team?.team_name ?? null,
      domain_id: team?.domain_id ?? null,
      leader_name: leader?.full_name ?? null,
      leader_email: leader?.email ?? null,
      member_count: memberCount,
      expected_amount: expectedAmount(p.round, memberCount),
      email: emailState(p, logsByPayment.get(p.id) ?? []),
      warnings: paymentChecks({
        payment: { ...p, screenshot_path },
        team,
        memberCount,
        duplicates: sameTransaction
          .get(normalizeTransactionId(p.transaction_id))!
          .filter((other) => other.id !== p.id)
          .map((other) => teamById.get(other.team_id)?.team_id ?? "—"),
      }).filter((c) => c.status !== "pass"),
    };
  });
}
