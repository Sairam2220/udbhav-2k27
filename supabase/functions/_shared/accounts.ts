// UDBHAV 2K27 — sign-in accounts of the staff roles. Called from admin-api
// only, after the caller has been confirmed as an admin.
//
// One email address has one Supabase Auth account. Each role is a row in its
// own table (admin_users, lab_tech_leads, payment_verifiers) that points to
// that account, so one person can hold several roles. Nothing is emailed: for
// a new account the admin sets the first password and shares it privately.

import type { SupabaseClient, User } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse } from "./cors.ts";

export const MIN_PASSWORD = 8;
const PAGE = 1000;

/** undefined when Supabase Auth could not be read. */
async function findAccount(
  admin: SupabaseClient,
  email: string,
): Promise<User | null | undefined> {
  // Only staff have accounts, so this is normally a single short page.
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: PAGE,
    });
    if (error) {
      console.error("listUsers failed", error.message);
      return undefined;
    }
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length === 0) return null;
  }
  return undefined;
}

/**
 * The account of this email address, created only if there is none. The
 * password of an account that is in use is never changed here.
 */
export async function accountFor(
  admin: SupabaseClient,
  person: { email: string; fullName: string; password: string },
): Promise<{ userId: string; created: boolean } | { response: Response }> {
  const { email, fullName, password } = person;
  const fail = (message: string, status: number) => ({
    response: errorResponse(message, status),
  });
  const existing = await findAccount(admin, email);
  if (existing === undefined)
    return fail("Could not check this email address. Please try again.", 502);

  // An old invitation that was never used has no password yet.
  const unused = existing !== null && !existing.email_confirmed_at;
  if ((!existing || unused) && password.length < MIN_PASSWORD)
    return fail(
      `This email has no sign-in account yet. Enter a password of at least ${MIN_PASSWORD} characters for it.`,
      422,
    );

  if (!existing) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      // Marks the address as confirmed, so Supabase sends no email either.
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error || !data.user)
      return fail(error?.message ?? "Could not create the account.", 400);
    return { userId: data.user.id, created: true };
  }

  // Sent by Supabase Auth, but missing from the type of this version.
  const bannedUntil = (existing as { banned_until?: string }).banned_until;
  const banned = Boolean(bannedUntil && new Date(bannedUntil) > new Date());
  if (unused || banned) {
    // Removing a Payment Verifier used to block the whole account.
    const { error } = await admin.auth.admin.updateUserById(existing.id, {
      ...(unused ? { password, email_confirm: true } : {}),
      ...(banned ? { ban_duration: "none" } : {}),
    });
    if (error) return fail("Could not restore the account.", 502);
  }
  return { userId: existing.id, created: false };
}

/** Set a new password. Returns the refusal, or null when it is saved. */
export async function resetPassword(
  admin: SupabaseClient,
  actorId: string,
  userId: string,
  password: string,
): Promise<Response | null> {
  if (password.length < MIN_PASSWORD)
    return errorResponse(
      `Password must be at least ${MIN_PASSWORD} characters.`,
      422,
    );
  // The password belongs to the account, not to the role. One admin must not
  // be able to take over another admin's account through a second role.
  if (userId !== actorId) {
    const { data, error } = await admin
      .from("admin_users")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return errorResponse("Could not check this account.", 500);
    if (data)
      return errorResponse(
        "This person is also an Admin, so their password cannot be changed here.",
        409,
      );
  }
  const { error } = await admin.auth.admin.updateUserById(userId, {
    password,
    email_confirm: true,
  });
  return error ? errorResponse("Could not reset password.", 500) : null;
}
