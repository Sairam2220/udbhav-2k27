import { invoke, type ApiResult } from "@/lib/adminApi";
import { isSupabaseConfigured } from "@/lib/supabase";

export type PaymentState =
  "approved" | "pending" | "rejected" | "correction_required";

export const PAYMENT_STATE_LABELS: Record<PaymentState, string> = {
  approved: "Payment Verified",
  pending: "Payment Under Review",
  rejected: "Payment Not Approved",
  correction_required: "Corrections Required – Action Needed",
};

export interface TeamStatus {
  teamName: string;
  paymentStatus: PaymentState;
  message: string;
  /** Only while a correction is required. */
  correction?: { reason: string | null; phones: string[] };
}
export interface PptWindow {
  open: boolean;
  closedReason: string | null;
  deadline: string | null;
  maxBytes: number;
}
export interface PptEligibility extends TeamStatus, PptWindow {
  teamId: string;
  domainId: string;
  eligible: boolean;
  submittedAt: string | null;
  canSubmit: boolean;
}

/** The same shape the server accepts; it decides whether the team exists. */
export const isTeamId = (value: string) =>
  /^UDB27-T-\d{4,9}$/i.test(value.trim());
export const TEAM_ID_ERROR = "Enter your Team ID, for example UDB27-T-1001.";

/**
 * Only the two answers meant for visitors are passed on. Anything else (no
 * connection, or a server that is not updated yet) becomes one plain message.
 */
export async function checkPaymentStatus(
  teamId: string,
): Promise<ApiResult<TeamStatus>> {
  const res = await invoke<TeamStatus>("get-registration", {
    action: "payment_status",
    teamId: teamId.trim(),
  });
  if (res.ok ? res.data.teamName && res.data.paymentStatus : false) return res;
  const message = res.ok ? "" : (res.errors[0] ?? "");
  return {
    ok: false,
    errors: [
      /^(Team ID not found|Too many attempts)/.test(message)
        ? message
        : "Payment status cannot be checked right now. Please try again later.",
    ],
  };
}
export const getPptWindow = () =>
  invoke<PptWindow>("submit-ppt", { action: "window" });
export const checkPptEligibility = (teamId: string, email: string) =>
  invoke<PptEligibility>("submit-ppt", {
    action: "check",
    teamId: teamId.trim(),
    email: email.trim(),
  });

/** Upload with progress, which fetch() cannot report. */
export function submitPpt(
  teamId: string,
  email: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<ApiResult<{ submittedAt: string | null }>> {
  const failed = (message: string) => ({
    ok: false as const,
    errors: [message],
  });
  if (!isSupabaseConfigured)
    return Promise.resolve(failed("This service is not available right now."));
  return new Promise((resolve) => {
    const form = new FormData();
    form.append("teamId", teamId);
    form.append("email", email.trim());
    form.append("file", file);
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      `${import.meta.env.VITE_SUPABASE_URL as string}/functions/v1/submit-ppt`,
    );
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("Authorization", `Bearer ${key}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let body: { ok?: boolean; error?: string; submittedAt?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // answered below as a failure
      }
      resolve(
        xhr.status === 200 && body.ok
          ? { ok: true, data: { submittedAt: body.submittedAt ?? null } }
          : failed(
              body.error ?? "Your PPT was not submitted. Please try again.",
            ),
      );
    };
    xhr.onerror = () =>
      resolve(
        failed(
          "The connection was lost. Check your Team ID again to see whether your PPT was received.",
        ),
      );
    xhr.send(form);
  });
}

/** Date and time in India, whatever the visitor's own time zone is. */
export function formatIst(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return "—";
  return `${date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })} IST`;
}
