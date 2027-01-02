// UDBHAV 2K27 — the rules shared by "Know Your Status", the public PPT
// submission and the Admin Panel. Every answer is read from the database at
// the moment of the request.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { driveConfigured } from "./drive.ts";

export const MAX_PPT_BYTES = 25 * 1024 * 1024;

export type PaymentState =
  "approved" | "pending" | "rejected" | "correction_required";

/** Anything that is not clearly decided counts as pending. */
export const paymentState = (
  status: string | null | undefined,
): PaymentState =>
  status === "approved" || status === "rejected"
    ? status
    : status === "correction_requested"
      ? "correction_required"
      : "pending";

export const STATUS_TEXT: Record<PaymentState, string> = {
  approved: "Your Round 1 payment has been verified successfully.",
  pending:
    "Your payment is currently under verification. Please wait for confirmation.",
  rejected: "Your payment was not approved. Please contact the organisers.",
  correction_required:
    "Your payment needs a correction. Read the reason below, then correct and resubmit your payment. You do not need to register again.",
};
export const ELIGIBILITY_TEXT: Record<PaymentState, string> = {
  approved: "Your payment is verified. You are eligible to submit your PPT.",
  pending:
    "Your payment is still under verification. PPT submission is unavailable until your payment is approved.",
  rejected: "Your payment was not approved. You cannot submit your PPT.",
  correction_required:
    "Please correct your payment before submitting your PPT.",
};
export const TEAM_NOT_FOUND =
  "Team ID not found. Please check your Team ID and try again.";

/** The Team ID in its stored form, or null when it cannot be one. */
export function readTeamId(value: unknown): string | null {
  const id = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^UDB27-T-[0-9]{4,9}$/.test(id) ? id : null;
}

/** Only what a visitor may see. No contact, payment or internal details. */
export async function publicTeam(admin: SupabaseClient, code: string) {
  const { data: team, error } = await admin
    .from("teams")
    .select("id, team_id, team_name, domain_id, shortlisted_at")
    .eq("team_id", code)
    .maybeSingle();
  if (error) throw new Error(`teams: ${error.message}`);
  if (!team) return null;
  const { data: payment, error: paymentError } = await admin
    .from("payments")
    .select("payment_status, rejection_reason")
    .eq("team_id", team.id)
    .eq("round", 1)
    .maybeSingle();
  if (paymentError) throw new Error(`payments: ${paymentError.message}`);
  const state = paymentState(payment?.payment_status);
  return {
    ...team,
    payment: state,
    /** What to correct; null in every other state. */
    correctionReason:
      state === "correction_required"
        ? ((payment?.rejection_reason ?? null) as string | null)
        : null,
  };
}

export interface PptSettings {
  visible: boolean;
  /** The admin's switch; the deadline is checked separately. */
  open: boolean;
  deadline: string | null;
  resubmission: boolean;
  folderId: string | null;
}
export async function pptSettings(admin: SupabaseClient): Promise<PptSettings> {
  const { data, error } = await admin
    .from("homepage_feature")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error(`homepage_feature: ${error.message}`);
  return {
    visible: data?.ppt_submission_visible === true,
    open: data?.ppt_submission_open === true,
    deadline: data?.ppt_submission_deadline ?? null,
    resubmission: data?.ppt_resubmission_allowed === true,
    folderId: data?.ppt_drive_folder_id ?? null,
  };
}

/** Why nothing can be sent right now, or null while the window is open. */
export function closedReason(settings: PptSettings): string | null {
  if (settings.deadline && Date.parse(settings.deadline) <= Date.now())
    return "The PPT submission deadline has passed.";
  if (!settings.open || !settings.folderId || !driveConfigured())
    return "PPT submission is closed right now.";
  return null;
}
