// UDBHAV 2K27 — correcting a payment that a reviewer sent back: the private link
// in the email and the phone numbers a team can call.
//
// The link is signed, not stored. Its signature covers the payment and the time
// of the decision, so a link opens one team's payment only, and it stops working
//   * when the team has sent its correction, or an admin changed the decision,
//   * LINK_DAYS days after the decision.
// The team can always continue with its Team ID and its Team Captain's email.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, jsonResponse } from "./cors.ts";
import { SITE_URL } from "./site.ts";

export const LINK_DAYS = 14;
const MAX_PHONES = 4;

interface SentBack {
  id: string;
  payment_status: string;
  reviewed_at: string | null;
}

const encode = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

function decode(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const raw = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/** A key only the Edge Functions can make; it is used for nothing else. */
const linkKey = () =>
  crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(
      `payment-correction|${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}`,
    ),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
const signedText = (payment: SentBack) =>
  new TextEncoder().encode(
    `${payment.id}|${new Date(payment.reviewed_at!).toISOString()}`,
  );

export async function correctionToken(payment: SentBack): Promise<string> {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await linkKey(),
    signedText(payment),
  );
  return `${payment.id}.${encode(new Uint8Array(signature))}`;
}

/** After "#", so the secret part never reaches a server log or another site. */
export const correctionUrl = (token = ""): string =>
  `${SITE_URL}/correct-payment${token ? `#${token}` : ""}`;

/** The team and round a link may correct, or null when it is not valid (now). */
export async function teamByCorrectionToken(
  admin: SupabaseClient,
  token: unknown,
) {
  const [, id, sig] =
    (typeof token === "string" &&
      token.match(/^([0-9a-f-]{36})\.([\w-]{43})$/)) ||
    [];
  const signature = sig && decode(sig);
  if (!id || !signature) return null;
  const { data: payment, error } = await admin
    .from("payments")
    .select("id, team_id, round, payment_status, reviewed_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`payments: ${error.message}`);
  if (payment?.payment_status !== "correction_requested") return null;
  const age = Date.now() - Date.parse(payment.reviewed_at ?? "");
  if (!(age < LINK_DAYS * 86_400_000)) return null;
  if (
    !(await crypto.subtle.verify(
      "HMAC",
      await linkKey(),
      signature,
      signedText(payment),
    ))
  )
    return null;
  const { data: team, error: teamError } = await admin
    .from("teams")
    .select(
      "id, team_id, team_name, team_size, registration_status, shortlisted_at",
    )
    .eq("id", payment.team_id)
    .maybeSingle();
  if (teamError) throw new Error(`teams: ${teamError.message}`);
  return (
    team && { team, round: payment.round === 2 ? (2 as const) : (1 as const) }
  );
}
export const LINK_NOT_VALID =
  "This correction link has expired or was already used. Enter your Team ID and Team Captain email to continue.";

/** Empty when none are saved or they cannot be read. */
export async function correctionPhones(
  admin: SupabaseClient,
): Promise<string[]> {
  const { data, error } = await admin
    .from("homepage_feature")
    // Every column, so a database without this setting yet reads as empty.
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) console.error("correction phones", error.message);
  return (data?.correction_phones as string[] | undefined) ?? [];
}

/** Admin only. */
export async function saveCorrectionPhones(
  admin: SupabaseClient,
  actor: Actor,
  body: Record<string, unknown>,
): Promise<Response> {
  const phones = (Array.isArray(body.phones) ? body.phones : [])
    .map((p) => String(p).replace(/[\s()-]/g, ""))
    .filter(Boolean);
  if (phones.length > MAX_PHONES)
    return errorResponse(`Enter at most ${MAX_PHONES} numbers.`, 422);
  if (phones.some((p) => !/^\+?\d{10,13}$/.test(p)))
    return errorResponse("Enter each phone number with 10 digits.", 422);
  if (new Set(phones).size !== phones.length)
    return errorResponse("The same number is entered twice.", 422);
  const { error } = await admin
    .from("homepage_feature")
    .upsert(
      { id: 1, correction_phones: phones, updated_by: actor.id },
      { onConflict: "id" },
    );
  if (error) return errorResponse("Could not save the phone numbers.", 500);
  await writeAudit(
    admin,
    actor,
    "correction_phones_changed",
    "homepage_feature",
    "1",
    { details: { note: `${phones.length} phone numbers saved` } },
  );
  return jsonResponse({ ok: true, phones });
}
