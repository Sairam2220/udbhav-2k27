// UDBHAV 2K27 — the switch and the UPI account of Round 2 payments. Only an
// admin reads or saves them (admin-api). A selected team gets the account from
// get-registration while Round 2 is open; nobody else does.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, jsonResponse } from "./cors.ts";

export interface Round2Settings {
  open: boolean;
  upiId: string | null;
  upiName: string | null;
}

/** Null when the settings cannot be read. */
export async function round2Settings(
  admin: SupabaseClient,
): Promise<Round2Settings | null> {
  const { data, error } = await admin
    .from("homepage_feature")
    // Every column, so a database without these settings yet reads as closed.
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) {
    console.error("round 2 settings", error.message);
    return null;
  }
  return {
    open: data?.round2_payment_open === true,
    upiId: data?.round2_upi_id ?? null,
    upiName: data?.round2_upi_name ?? null,
  };
}

/** Closed is also the answer when the settings cannot be read. */
export const round2PaymentsOpen = async (
  admin: SupabaseClient,
): Promise<boolean> => (await round2Settings(admin))?.open === true;

export async function readRound2Settings(
  admin: SupabaseClient,
): Promise<Response> {
  const settings = await round2Settings(admin);
  return settings
    ? jsonResponse({ ok: true, ...settings })
    : errorResponse("Could not load the Round 2 settings.", 500);
}

/** Admin only. */
export async function saveRound2Settings(
  admin: SupabaseClient,
  actor: Actor,
  body: Record<string, unknown>,
): Promise<Response> {
  const text = (value: unknown) =>
    typeof value === "string" ? value.trim() : "";
  const upiId = text(body.upiId) || null;
  const upiName = text(body.upiName) || null;
  const { open } = body;
  if (typeof open !== "boolean")
    return errorResponse("open must be true or false.", 422);
  if (upiId && !/^[\w.-]{2,100}@[a-z][a-z0-9.-]{1,60}$/i.test(upiId))
    return errorResponse("Enter a valid UPI ID, like name@bank.", 422);
  if (upiName && upiName.length > 80)
    return errorResponse("The account holder name is too long.", 422);
  if (open && (!upiId || !upiName))
    return errorResponse(
      "Enter the UPI ID and the account holder name before you open Round 2 payments.",
      422,
    );
  const before = await round2Settings(admin);
  if (!before)
    return errorResponse("Could not save the Round 2 settings.", 500);
  const { error } = await admin.from("homepage_feature").upsert(
    {
      id: 1,
      round2_payment_open: open,
      round2_upi_id: upiId,
      round2_upi_name: upiName,
      updated_by: actor.id,
    },
    { onConflict: "id" },
  );
  if (error) return errorResponse("Could not save the Round 2 settings.", 500);
  const changes = [
    before.open !== open && (open ? "payments opened" : "payments closed"),
    before.upiId !== upiId && "UPI ID changed",
    before.upiName !== upiName && "account holder name changed",
  ].filter(Boolean);
  if (changes.length)
    await writeAudit(
      admin,
      actor,
      "round2_payment_settings_changed",
      "homepage_feature",
      "1",
      // What changed, not the account itself.
      { details: { note: changes.join(", ") } },
    );
  return await readRound2Settings(admin);
}
