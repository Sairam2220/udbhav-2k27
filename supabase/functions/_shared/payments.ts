// UDBHAV 2K27 — what an admin must look at before deciding a payment.
// These checks inform the admin. The same hard rules are enforced again inside
// decide_payment() in the database, which is what actually blocks an approval.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { fetchAll } from "./db.ts";
import { FEE_PER_MEMBER, ROUND_2_TEAM_FEE } from "./validation.ts";

export interface PaymentCheck {
  id: string;
  label: string;
  /** "fail" blocks approval, "warning" asks for a closer look. */
  status: "pass" | "warning" | "fail";
  detail: string;
}

export interface CheckInput {
  payment: {
    id: string;
    round: number;
    amount: number | string | null;
    transaction_id: string;
    screenshot_path: string | null;
    payment_status: string;
  };
  team:
    | {
        team_id: string;
        team_size: number;
        registration_status: string;
        shortlisted_at: string | null;
      }
    | undefined;
  memberCount: number;
  /** Team IDs of other payments with the same transaction ID. */
  duplicates: string[];
}

export const normalizeTransactionId = (id: string) =>
  id.replace(/\s/g, "").toUpperCase();

export const expectedAmount = (round: number, memberCount: number) =>
  round === 2 ? ROUND_2_TEAM_FEE : FEE_PER_MEMBER * memberCount;

export function paymentChecks(input: CheckInput): PaymentCheck[] {
  const { payment, team, memberCount, duplicates } = input;
  const expected = expectedAmount(payment.round, memberCount);
  const amount = payment.amount == null ? null : Number(payment.amount);
  const complete = Boolean(team) && memberCount === team!.team_size;
  const check = (
    id: string,
    label: string,
    ok: boolean,
    pass: string,
    problem: string,
    level: "fail" | "warning" = "fail",
  ): PaymentCheck => ({
    id,
    label,
    status: ok ? "pass" : level,
    detail: ok ? pass : problem,
  });

  return [
    check(
      "amount",
      "Amount",
      amount === expected,
      `₹${expected} as expected`,
      `₹${amount ?? 0} submitted, ₹${expected} expected`,
    ),
    check(
      "duplicate",
      "Transaction ID used once",
      duplicates.length === 0,
      "Not used by another payment",
      `Also used by ${duplicates.join(", ")}`,
    ),
    check(
      "format",
      "Transaction ID format",
      /^\d{12}$/.test(normalizeTransactionId(payment.transaction_id)),
      "12-digit UPI reference",
      "Not a 12-digit UPI reference. Look for it carefully in the bank records.",
      "warning",
    ),
    check(
      "team",
      "Team registration",
      complete,
      `${memberCount} Avengers registered`,
      team
        ? `${memberCount} of ${team.team_size} Avengers registered`
        : "No team is linked to this payment",
    ),
    payment.round === 2
      ? check(
          "round",
          "Round 2 eligibility",
          team?.registration_status === "confirmed" &&
            Boolean(team.shortlisted_at),
          "Confirmed and shortlisted",
          "Team is not on the Round 2 shortlist",
        )
      : check(
          "round",
          "Round 1 payment",
          payment.round === 1,
          "₹50 per registered Avenger",
          "Unknown round",
        ),
    check(
      "screenshot",
      "Screenshot",
      Boolean(payment.screenshot_path),
      "On file. This is not proof of payment.",
      "No screenshot on file",
    ),
  ];
}

/** Payments grouped by normalised transaction ID, to find reused IDs. */
export async function transactionIndex(
  admin: SupabaseClient,
): Promise<Map<string, { id: string; teamCode: string }[]>> {
  const { data, error } = await fetchAll<{
    id: string;
    transaction_id: string;
    teams: { team_id: string } | null;
  }>(
    (from, to) =>
      admin
        .from("payments")
        .select("id, transaction_id, teams(team_id)")
        .order("id")
        // deno-lint-ignore no-explicit-any
        .range(from, to) as any,
  );
  if (error) throw new Error(error.message);
  const index = new Map<string, { id: string; teamCode: string }[]>();
  for (const p of data) {
    const key = normalizeTransactionId(p.transaction_id);
    const list = index.get(key) ?? [];
    list.push({ id: p.id, teamCode: p.teams?.team_id ?? "unknown team" });
    index.set(key, list);
  }
  return index;
}
