// UDBHAV 2K27 — shared database helpers for Edge Functions.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";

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

/**
 * The team for a Team ID, only when the email is its leader's. Callers answer
 * the same "not found" for a wrong ID and a wrong email.
 */
export async function findTeamByLeader(
  supabase: SupabaseClient,
  teamId: unknown,
  email: unknown,
) {
  const code = typeof teamId === "string" ? teamId.trim().toUpperCase() : "";
  const leaderEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!code || !leaderEmail) return null;
  const { data: team } = await supabase
    .from("teams")
    .select(
      "id, team_id, team_name, team_size, registration_status, shortlisted_at",
    )
    .eq("team_id", code)
    .maybeSingle();
  if (!team) return null;
  const { data: leader } = await supabase
    .from("team_members")
    .select("email")
    .eq("team_id", team.id)
    .eq("member_number", 1)
    .maybeSingle();
  return leader?.email.toLowerCase() === leaderEmail ? team : null;
}
