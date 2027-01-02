import { FunctionsFetchError } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { MemberInput } from "@/lib/registration/data";

export interface SubmitRegistrationArgs {
  team: {
    teamName: string;
    teamSize: number;
    firstYearTeam: boolean;
    domainId: string;
    problemStatementId: string;
    /** Claim token of the Team ID reserved before submission (generate-team-id). */
    claimToken?: string;
  };
  members: MemberInput[];
  payment: {
    transactionId: string;
    amount: number | null;
    screenshotBase64: string;
    screenshotMime: string;
  };
}

export interface SubmitRegistrationResult {
  teamId: string;
  paymentStatus: string;
  registrationStatus: string;
}

export interface TeamIdReservation {
  teamId: string;
  claimToken: string;
}

export interface PaymentLookup {
  transactionId: string;
  amount: number | null;
  paymentStatus: string;
  rejectionReason: string | null;
}

/** How a team is found: its Team ID, or a payment's transaction ID (UTR). */
export type TeamKey = { teamId: string } | { transactionId: string };

/** What opens one team's payment: its email's private link, or key and email. */
export type TeamAccess =
  (TeamKey & { email: string }) | { correctionToken: string };

export interface RegistrationLookup {
  team: {
    teamId: string;
    teamName: string;
    teamSize: number;
    registrationStatus: string;
    /** Set by the organisers after the Round 1 evaluation. */
    shortlisted: boolean;
    /** An admin opened Round 2 payments and this team is selected for them. */
    round2Open: boolean;
  };
  /** Round 1 payment. */
  payment: PaymentLookup | null;
  round2Payment: PaymentLookup | null;
  /** The UPI account for Round 2, only for a team that can pay it now. */
  round2Payee: { id: string; name: string } | null;
  /** Empty unless a payment needs a correction. */
  correctionPhones?: string[];
}

/** Convert a File to a base64 string (without the data: prefix). */
export async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function callFunction<T>(
  name: string,
  body: unknown,
): Promise<{ ok: true; data: T } | { ok: false; errors: string[] }> {
  if (!isSupabaseConfigured || !supabase) {
    // Configuration problem (not a network error): the frontend build is
    // missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.
    return {
      ok: false,
      errors: [
        "Registration service is not configured yet. Please try again later.",
      ],
    };
  }
  try {
    const { data, error } = await supabase.functions.invoke(name, {
      body: body as Record<string, unknown>,
    });
    if (error) {
      // Try to read a JSON error body with details.
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === "function") {
        try {
          const parsed = (await ctx.json()) as {
            error?: string;
            details?: unknown;
          };
          const details = Array.isArray(parsed.details)
            ? (parsed.details as string[])
            : parsed.error
              ? [parsed.error]
              : [];
          return {
            ok: false,
            errors: details.length ? details : ["Request failed."],
          };
        } catch {
          // ignore parse errors
        }
      }
      return {
        ok: false,
        errors: [
          error instanceof FunctionsFetchError
            ? "Could not reach the server. Check your internet connection and try again."
            : error.message || "Request failed.",
        ],
      };
    }
    const payload = data as { ok?: boolean; error?: string; details?: unknown };
    if (payload && payload.ok === false) {
      const details = Array.isArray(payload.details)
        ? (payload.details as string[])
        : [payload.error ?? "Request failed."];
      return { ok: false, errors: details };
    }
    return { ok: true, data: data as T };
  } catch (err) {
    return {
      ok: false,
      errors: [err instanceof Error ? err.message : "Network error."],
    };
  }
}

/**
 * Reserve a unique Team ID as soon as the team details are entered (before
 * final submission). The returned claim token is stored with the wizard state
 * and sent along with the final registration so the same Team ID is saved.
 */
export function generateTeamId(
  teamName: string,
  teamSize: number,
  captchaToken?: string,
) {
  return callFunction<TeamIdReservation>("generate-team-id", {
    teamName,
    teamSize,
    captchaToken,
  });
}

/**
 * Whether the team name or one of the students is already registered, asked
 * before the team pays. The server checks again when the team is saved.
 */
export function checkRegistration(
  teamName: string,
  members: readonly MemberInput[],
) {
  return callFunction<{
    teamNameTaken: boolean;
    members: { memberNumber: number; field: "registrationNumber" | "email" }[];
  }>("submit-registration", {
    action: "check",
    teamName,
    members: members.map((m) => ({
      memberNumber: m.memberNumber,
      registrationNumber: m.registrationNumber,
      email: m.email,
      collegeType: m.collegeType,
      collegeName: m.collegeName,
    })),
  });
}

export function submitRegistration(args: SubmitRegistrationArgs) {
  return callFunction<SubmitRegistrationResult>("submit-registration", args);
}

export function getRegistration(access: TeamAccess) {
  return callFunction<RegistrationLookup>("get-registration", access);
}

/**
 * Submit a shortlisted team's Round 2 payment, or replace a payment of either
 * round that needs a correction. The server sets the amount. Without a screenshot a
 * correction keeps the one that was sent before.
 */
export function submitRound2Payment(
  args: { round: 1 | 2 } & (
    { teamId: string; email: string } | { correctionToken: string }
  ) & {
      payment: {
        transactionId: string;
        screenshotBase64?: string;
        screenshotMime?: string;
      };
    },
) {
  return callFunction<{ paymentStatus: string; amount: number }>(
    "submit-round2-payment",
    args,
  );
}
