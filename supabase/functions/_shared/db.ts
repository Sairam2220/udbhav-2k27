// UDBHAV 2K27 — shared database helpers for Edge Functions.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { isValidTransactionId, normalizeTransactionId } from "./validation.ts";

/** PostgREST returns at most this many rows per request (config.toml max_rows). */
const PAGE = 1000;

/**
 * Read every row of a query. PostgREST silently truncates a response at 1000
 * rows, so any "all members / all payments" read has to be paged or totals,
 * exports and certificate lists lose rows once the event grows.
 *
 * `build` must return the query with a stable, unique ordering (e.g. by id)
 * and `.range(from, to)` applied.
 */
export async function fetchAll<T>(
  build: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) return { data: rows, error };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return { data: rows, error: null };
  }
}

/** Today's date in India (YYYY-MM-DD); task windows are calendar days in IST. */
export function todayInIndia(): string {
  return new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * The team for a Team ID, only when the email is its leader's. Callers answer
 * the same "not found" for a wrong ID and a wrong email. A database failure is
 * thrown, so an outage never looks like a missing registration.
 */
export async function findTeamByLeader(
  supabase: SupabaseClient,
  teamId: unknown,
  email: unknown,
) {
  const code = text(teamId).toUpperCase();
  const leaderEmail = text(email).toLowerCase();
  if (!code || !leaderEmail) return null;
  const { data: team, error } = await supabase
    .from("teams")
    .select(
      "id, team_id, team_name, team_size, registration_status, shortlisted_at",
    )
    .eq("team_id", code)
    .maybeSingle();
  if (error) throw new Error(`teams: ${error.message}`);
  if (!team) return null;
  const { data: leader, error: leaderError } = await supabase
    .from("team_members")
    .select("email")
    .eq("team_id", team.id)
    .eq("member_number", 1)
    .maybeSingle();
  if (leaderError) throw new Error(`team_members: ${leaderError.message}`);
  return leader?.email.toLowerCase() === leaderEmail ? team : null;
}

/**
 * Round 2 is open to a team only when all three are true: its Round 1 payment
 * is verified, its Round 1 evaluation is complete, and an admin selected it.
 * The database enforces the same rule again (round2_eligible in 0013).
 */
export async function round2Open(
  supabase: SupabaseClient,
  team: {
    id: string;
    registration_status: string;
    shortlisted_at: string | null;
  },
): Promise<boolean> {
  if (team.registration_status !== "confirmed" || !team.shortlisted_at)
    return false;
  const [payment, evaluation] = await Promise.all([
    supabase
      .from("payments")
      .select("payment_status")
      .eq("team_id", team.id)
      .eq("round", 1)
      .maybeSingle(),
    supabase
      .from("ppt_submissions")
      .select("evaluation_status")
      .eq("team_id", team.id)
      .maybeSingle(),
  ]);
  const error = payment.error ?? evaluation.error;
  if (error) throw new Error(`round 2 eligibility: ${error.message}`);
  return (
    payment.data?.payment_status === "approved" &&
    evaluation.data?.evaluation_status === "completed"
  );
}

/** The Team ID that a payment's transaction ID belongs to, if any. */
export async function teamCodeByTransaction(
  supabase: SupabaseClient,
  transactionId: unknown,
): Promise<string | null> {
  if (!isValidTransactionId(transactionId)) return null;
  const { data, error } = await supabase
    .from("payments")
    .select("teams(team_id)")
    .eq("transaction_id", normalizeTransactionId(transactionId as string))
    .maybeSingle();
  if (error) throw new Error(`payments: ${error.message}`);
  return (
    (data as { teams: { team_id: string } | null } | null)?.teams?.team_id ??
    null
  );
}

interface Student {
  memberNumber: number;
  registrationNumber: string;
  email: string;
}
const studentKeys = (members: Student[]) =>
  members
    .map((m) =>
      [m.memberNumber, m.registrationNumber, m.email].join("|").toLowerCase(),
    )
    .sort()
    .join("\n");

/** True when both lists name the same students in the same places. */
export const sameStudents = (a: Student[], b: Student[]) =>
  a.length > 0 && studentKeys(a) === studentKeys(b);

/**
 * The saved registration that a repeated submission belongs to: same Round 1
 * transaction ID and exactly the same students. This is how a team whose first
 * answer was lost still gets its Team ID. Anyone else gets null.
 */
export async function findSameRegistration(
  supabase: SupabaseClient,
  transactionId: string,
  members: Student[],
): Promise<{
  teamId: string;
  paymentStatus: string;
  registrationStatus: string;
} | null> {
  const { data, error } = await supabase
    .from("payments")
    .select(
      "payment_status, teams(team_id, registration_status, team_members(member_number, registration_number, email))",
    )
    .eq("transaction_id", transactionId)
    .eq("round", 1)
    .maybeSingle();
  if (error) throw new Error(`payments: ${error.message}`);
  const team = data?.teams as unknown as {
    team_id: string;
    registration_status: string;
    team_members: {
      member_number: number;
      registration_number: string;
      email: string;
    }[];
  } | null;
  if (!data || !team) return null;
  const saved = team.team_members.map((m) => ({
    memberNumber: m.member_number,
    registrationNumber: m.registration_number,
    email: m.email,
  }));
  return sameStudents(saved, members)
    ? {
        teamId: team.team_id,
        paymentStatus: data.payment_status,
        registrationStatus: team.registration_status,
      }
    : null;
}
