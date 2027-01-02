// UDBHAV 2K27 — payment emails. "Payment verified" and "Correction required" go
// out with the decision (admin-payment). A rejection, a resend and a second try
// after a failure are sent when an admin or a Payment Verifier clicks Send.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import {
  decisionEmail,
  resubmissionNoticeEmail,
  sendNotification,
  smtpConfigured,
} from "./email.ts";

export const PAYMENT_EMAIL_TYPES = [
  "payment_approved",
  "payment_rejected",
  "payment_correction_requested",
] as const;
type PaymentEmailType = (typeof PAYMENT_EMAIL_TYPES)[number];

export interface PaymentEmailLog {
  id: string;
  payment_id: string | null;
  email_type: string;
  status: string;
  recipient_email: string;
  last_error: string | null;
  sent_at: string | null;
  sent_by_email: string | null;
  created_at: string;
}
export const EMAIL_LOG_COLUMNS =
  "id, payment_id, email_type, status, recipient_email, last_error, sent_at, sent_by_email, created_at";

export interface EmailState {
  /** "not_due" until the payment is decided. */
  status: "not_due" | "not_sent" | "sending" | "sent" | "failed";
  type: PaymentEmailType | null;
  sentAt: string | null;
  sentBy: string | null;
  recipient: string | null;
  error: string | null;
  /** Successful sends for the current decision, resends included. */
  count: number;
}

/** Whether the team has been told about the payment's current decision. */
export function emailState(
  payment: { payment_status: string; reviewed_at: string | null },
  logs: PaymentEmailLog[],
): EmailState {
  const type =
    PAYMENT_EMAIL_TYPES.find(
      (t) => t === `payment_${payment.payment_status}`,
    ) ?? null;
  const own = type
    ? logs
        .filter(
          (l) =>
            l.email_type === type &&
            Date.parse(l.created_at) >= Date.parse(payment.reviewed_at ?? "0"),
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
    : [];
  const sent = own
    .filter((l) => l.status === "sent")
    .sort((a, b) => (b.sent_at ?? "").localeCompare(a.sent_at ?? ""));
  const latest = own[0];
  const shown = sent[0] ?? latest;
  return {
    status: !type
      ? "not_due"
      : sent.length
        ? "sent"
        : !latest
          ? "not_sent"
          : latest.status === "failed"
            ? "failed"
            : "sending",
    type,
    sentAt: sent[0]?.sent_at ?? null,
    sentBy: shown?.sent_by_email ?? null,
    recipient: shown?.recipient_email ?? null,
    error: latest?.status === "failed" ? latest.last_error : null,
    count: sent.length,
  };
}

/** The email for the payment's current decision, with its real recipient. */
export async function buildPaymentEmail(
  admin: SupabaseClient,
  paymentId: string,
  preview = false,
) {
  const { data: payment, error } = await admin
    .from("payments")
    .select(
      "id, team_id, round, amount, transaction_id, payment_status, rejection_reason, reviewed_at",
    )
    .eq("id", paymentId)
    .maybeSingle();
  if (error || !payment) return null;
  const [team, leader, logs] = await Promise.all([
    admin
      .from("teams")
      .select("id, team_id, team_name, team_size")
      .eq("id", payment.team_id)
      .single(),
    admin
      .from("team_members")
      .select("full_name, email")
      .eq("team_id", payment.team_id)
      .eq("member_number", 1)
      .single(),
    admin
      .from("email_logs")
      .select(EMAIL_LOG_COLUMNS)
      .eq("payment_id", payment.id),
  ]);
  if (team.error || leader.error || logs.error)
    throw new Error("Could not load the email details.");
  const state = emailState(payment, logs.data as PaymentEmailLog[]);
  if (!state.type) return { state, email: null };
  const data = {
    round: payment.round === 2 ? (2 as const) : (1 as const),
    teamSize: Number(team.data.team_size),
    leaderName: leader.data.full_name,
    teamName: team.data.team_name,
    teamCode: team.data.team_id,
    amount: payment.amount == null ? null : Number(payment.amount),
    transactionId: payment.transaction_id,
    rejectionReason: payment.rejection_reason,
  };
  const content = (await decisionEmail(admin, payment, data, preview))!;
  return {
    state,
    email: {
      type: state.type,
      teamRowId: team.data.id as string,
      teamCode: team.data.team_id as string,
      recipient: String(leader.data.email).trim().toLowerCase(),
      recipientName: leader.data.full_name as string,
      // Names one decision: a new decision gets its own email.
      key: `payment:${payment.id}:${payment.reviewed_at}`,
      ...content,
    },
  };
}

export type SendOutcome =
  | { ok: true; state: EmailState }
  | { ok: false; status: number; message: string };

/**
 * Send (or, only when asked for explicitly, resend) the email that was
 * previewed. `expected` is what the person saw; if the payment or the
 * recipient changed since, nothing is sent.
 */
export async function sendPaymentEmail(
  admin: SupabaseClient,
  actor: Actor,
  paymentId: string,
  expected: { type: string; recipient: string; resend: boolean },
): Promise<SendOutcome> {
  const built = await buildPaymentEmail(admin, paymentId);
  if (!built?.email)
    return {
      ok: false,
      status: 409,
      message: "Decide the payment before sending an email.",
    };
  const { email, state } = built;
  if (
    expected.type !== email.type ||
    expected.recipient.trim().toLowerCase() !== email.recipient
  )
    return {
      ok: false,
      status: 409,
      message:
        "The payment changed since you opened this preview. Review the new preview first.",
    };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.recipient))
    return {
      ok: false,
      status: 422,
      message: "The Team Captain's email address is not valid.",
    };
  if (state.status === "sent" && !expected.resend)
    return {
      ok: false,
      status: 409,
      message: "This email was already sent. Use Resend to send it again.",
    };
  const isResend = state.status === "sent";
  const result = await sendNotification({
    admin,
    actor,
    emailType: email.type,
    teamRowId: email.teamRowId,
    teamCode: email.teamCode,
    paymentId,
    recipientEmail: email.recipient,
    recipientName: email.recipientName,
    subject: email.subject,
    html: email.html,
    text: email.text,
    // The count makes a double click on Resend one email, not two.
    dedupeKey: isResend ? `${email.key}:resend:${state.count}` : email.key,
    isResend,
  });
  if (result.status === "skipped")
    return {
      ok: false,
      status: 409,
      message:
        result.reason === "already_sent"
          ? "This email was already sent."
          : "This email is being sent right now.",
    };
  await writeAudit(
    admin,
    actor,
    result.status === "failed"
      ? "email_failed"
      : isResend
        ? "email_resent"
        : "email_sent",
    "payments",
    paymentId,
    {
      teamRef: email.teamRowId,
      details: {
        team_id: email.teamCode,
        email_type: email.type,
        recipient: email.recipient,
        email_log_id: result.logId,
        error: result.error,
      },
    },
  );
  if (result.status === "failed")
    return {
      ok: false,
      status: 502,
      message: smtpConfigured()
        ? `The email was not sent: ${result.error ?? "unknown error"}`
        : "The email was not sent: Gmail is not configured.",
    };
  const after = await buildPaymentEmail(admin, paymentId);
  return { ok: true, state: after!.state };
}

/**
 * Send the email of a decision that was just made. The decision is already
 * saved: whatever goes wrong here is logged and reported, never thrown.
 */
export async function sendDecisionEmail(
  admin: SupabaseClient,
  actor: Actor,
  paymentId: string,
): Promise<{ sentTo: string | null; error: string | null }> {
  try {
    const email = (await buildPaymentEmail(admin, paymentId))?.email;
    if (!email) throw new Error("no email for this payment");
    const sent = await sendPaymentEmail(admin, actor, paymentId, {
      type: email.type,
      recipient: email.recipient,
      resend: false,
    });
    return sent.ok
      ? { sentTo: email.recipient, error: null }
      : { sentTo: null, error: sent.message };
  } catch (err) {
    console.error("decision email failed", (err as Error).message);
    return { sentTo: null, error: "The email was not sent." };
  }
}

/**
 * Tell the reviewer who asked for the correction that it arrived. When that
 * person cannot verify payments any more, every active Payment Verifier is told,
 * and without one, the admins. Never throws: the correction is already saved.
 */
export async function notifyResubmission(
  admin: SupabaseClient,
  payment: {
    id: string;
    round: number;
    transactionId: string;
    reviewedBy: string | null;
    reviewedByEmail: string | null;
  },
  team: { id: string; team_id: string; team_name: string },
): Promise<void> {
  try {
    const { data: role } = payment.reviewedBy
      ? await admin.rpc("payment_reviewer_role", { p_user: payment.reviewedBy })
      : { data: null };
    let recipients =
      role && payment.reviewedByEmail ? [payment.reviewedByEmail] : [];
    if (!recipients.length) {
      const { data } = await admin
        .from("payment_verifiers")
        .select("email")
        .eq("is_active", true)
        .is("revoked_at", null)
        .not("user_id", "is", null);
      recipients = (data ?? []).map((v) => v.email);
    }
    if (!recipients.length) {
      const { data } = await admin.from("admin_users").select("email");
      recipients = (data ?? []).map((a) => a.email);
    }
    const { data: row } = await admin
      .from("payments")
      .select("resubmitted_at")
      .eq("id", payment.id)
      .maybeSingle();
    const content = resubmissionNoticeEmail({
      round: payment.round,
      teamName: team.team_name,
      teamCode: team.team_id,
      transactionId: payment.transactionId,
    });
    await Promise.all(
      recipients.map((to) =>
        sendNotification({
          admin,
          actor: null,
          emailType: "resubmission_notice",
          teamRowId: team.id,
          teamCode: team.team_id,
          paymentId: payment.id,
          recipientEmail: to,
          ...content,
          // One email per correction and person.
          dedupeKey: `resubmitted:${payment.id}:${row?.resubmitted_at}:${to.toLowerCase()}`,
        }),
      ),
    );
  } catch (err) {
    console.error("resubmission notice failed", (err as Error).message);
  }
}
