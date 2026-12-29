// UDBHAV 2K27 — shared server-side email helpers (Edge Functions only).
//
// Sends transactional emails through Gmail SMTP SSL (smtp.gmail.com:465) via
// Nodemailer, and records every notification in `public.email_logs` so the
// Admin Panel can show delivery status and retry failures.
//
// Reliability rules:
//   * A row is inserted with status "pending" BEFORE any SMTP attempt, with a
//     unique (team_id, email_type, dedupe_key) — the DB guards idempotency.
//   * Status only becomes "sent" after SMTP accepts the message.
//   * Any failure is stored as "failed" with last_error; callers never throw
//     so the registration/payment workflow is never broken by email problems.
//
// Secrets (set with `supabase secrets set ...`, never in frontend code):
//   GMAIL_USERNAME       the Gmail address used to send
//   GMAIL_APP_PASSWORD   a 16-character Gmail App Password (2-Step Verification on)
//   GMAIL_FROM_NAME      optional display name (default "UDBHAV 2K27")
//   GMAIL_FROM_EMAIL     optional From address (default GMAIL_USERNAME)

// Nodemailer replaces denomailer 1.6.0, which raised an unhandled promise
// rejection on a rejected login and took the whole function down with it.
import nodemailer from "npm:nodemailer@11.4.1";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import type { Actor } from "./audit.ts";
import { FEE_PER_MEMBER, ROUND_2_TEAM_FEE } from "./validation.ts";

export type EmailType =
  | "registration_confirmation"
  | "payment_approved"
  | "payment_rejected"
  | "payment_correction_requested"
  | "verifier_invitation"
  | "verifier_access_reset"
  | "test";

export type EmailLogStatus = "pending" | "sending" | "sent" | "failed";

export interface SmtpConfig {
  username: string;
  password: string;
  fromName: string;
  fromEmail: string;
}

export interface EmailMessage {
  to: string;
  toName?: string | null;
  subject: string;
  html: string;
  text: string;
}

export interface SendNotificationArgs {
  admin: SupabaseClient;
  emailType: EmailType;
  teamRowId: string | null;
  teamCode: string | null;
  paymentId?: string | null;
  recipientEmail: string;
  recipientName?: string | null;
  subject: string;
  html: string;
  text: string;
  /** Extra idempotency component (e.g. payment id). Defaults to "". */
  dedupeKey?: string;
  /** The signed-in person who clicked Send. */
  actor: Actor;
  isResend?: boolean;
}

export interface SendNotificationResult {
  status: "sent" | "failed" | "skipped";
  logId?: string;
  error?: string;
  reason?: string;
}

export function smtpConfigured(): boolean {
  return Boolean(
    (Deno.env.get("GMAIL_USERNAME") ?? "").trim() &&
    (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").trim(),
  );
}

export function smtpConfig(): SmtpConfig | null {
  const username = (Deno.env.get("GMAIL_USERNAME") ?? "").trim();
  const password = (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").trim();
  if (!username || !password) return null;
  return {
    username,
    password,
    fromName: (Deno.env.get("GMAIL_FROM_NAME") ?? "UDBHAV 2K27").trim(),
    fromEmail: (Deno.env.get("GMAIL_FROM_EMAIL") ?? username).trim(),
  };
}

/** Escape user-supplied text for safe HTML interpolation. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const SMTP_TIMEOUT_MS = 15_000;

/** Deliver via Gmail SMTP SSL (smtp.gmail.com:465). Returns the
 * server's answer; throws on failure. */
export async function sendViaGmail(
  cfg: SmtpConfig,
  msg: EmailMessage,
): Promise<string> {
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: cfg.username, pass: cfg.password },
    // The registration response waits for this send, so never hang on SMTP.
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  });
  try {
    const info = await transport.sendMail({
      // Name and address are passed separately so that a participant's name is
      // always quoted/encoded and can never alter the address header.
      from: { name: cfg.fromName, address: cfg.fromEmail },
      to: { name: msg.toName ?? "", address: msg.to },
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
    return String(info.response ?? "");
  } finally {
    transport.close();
  }
}

/**
 * Persist a notification row and attempt delivery once.
 * Idempotent: a previous "sent" row for the same (team, type, dedupe key)
 * is returned as skipped and never re-sent.
 */
export async function sendNotification(
  args: SendNotificationArgs,
): Promise<SendNotificationResult> {
  const {
    admin,
    emailType,
    teamRowId,
    teamCode,
    paymentId = null,
    recipientEmail,
    recipientName = null,
    subject,
    html,
    text,
    dedupeKey = "",
    actor,
    isResend = false,
  } = args;

  const to = recipientEmail.trim().toLowerCase();
  if (!to) {
    return { status: "skipped", reason: "no_recipient" };
  }

  // Atomic claim: the unique constraint prevents duplicate notifications.
  // Automated notifications always have a team_id; test emails use a fresh
  // dedupe key (see sendTestEmail) so a NULL team_id is never relied on for
  // idempotency.
  const claimed = await admin
    .from("email_logs")
    .insert({
      email_type: emailType,
      team_id: teamRowId,
      team_code: teamCode,
      payment_id: paymentId,
      recipient_email: to,
      recipient_name: recipientName,
      subject,
      status: "pending",
      dedupe_key: dedupeKey,
      is_resend: isResend,
      ...senderColumns(actor),
    })
    .select("id")
    .single();

  let logId: string | undefined = claimed.data?.id;

  if (!logId) {
    // Likely a duplicate. Locate the existing row and decide:
    //   sent             -> skip (never send twice)
    //   anything else    -> attemptSend claims it, unless it is in flight
    let query = admin
      .from("email_logs")
      .select("id, status")
      .eq("email_type", emailType)
      .eq("dedupe_key", dedupeKey);
    query =
      teamRowId === null
        ? query.is("team_id", null)
        : query.eq("team_id", teamRowId);
    const existing = await query.limit(1).maybeSingle();
    if (!existing.data) {
      return {
        status: "failed",
        error: claimed.error?.message ?? "Could not create an email log entry.",
      };
    }
    if (existing.data.status === "sent") {
      return {
        status: "skipped",
        logId: existing.data.id,
        reason: "already_sent",
      };
    }
    logId = existing.data.id;
  }

  return attemptSend(
    admin,
    logId!,
    actor,
    to,
    recipientName,
    subject,
    html,
    text,
  );
}

/** Record the outcome of one delivery attempt. */
async function finishAttempt(
  admin: SupabaseClient,
  logId: string,
  outcome: Record<string, unknown>,
): Promise<void> {
  const { data: cur } = await admin
    .from("email_logs")
    .select("attempts")
    .eq("id", logId)
    .maybeSingle();
  const { error } = await admin
    .from("email_logs")
    .update({ ...outcome, attempts: Number(cur?.attempts ?? 0) + 1 })
    .eq("id", logId);
  if (error) {
    console.error("email_logs update failed", {
      logId,
      message: error.message,
    });
  }
}

const senderColumns = (actor: Actor) => ({
  sent_by: actor.id,
  sent_by_email: actor.email,
  sent_by_role: actor.role,
});

/** An attempt that never finished may be taken over after this long. */
const STALE_MS = 2 * 60_000;

/** Attempt SMTP delivery for an existing email_logs row. */
async function attemptSend(
  admin: SupabaseClient,
  logId: string,
  actor: Actor,
  to: string,
  toName: string | null,
  subject: string,
  html: string,
  text: string,
): Promise<SendNotificationResult> {
  // Claim the row, so that two clicks can never send the same email twice.
  // (Two plain updates: PostgREST does not support "or" filters on updates.)
  const claimRow = () =>
    admin
      .from("email_logs")
      .update({ status: "sending", last_error: null, ...senderColumns(actor) })
      .eq("id", logId);
  let { data: claim, error: claimError } = await claimRow()
    .in("status", ["pending", "failed"])
    .select("id");
  if (!claimError && !claim?.length)
    ({ data: claim, error: claimError } = await claimRow()
      .eq("status", "sending")
      .lt("updated_at", new Date(Date.now() - STALE_MS).toISOString())
      .select("id"));
  if (claimError)
    return { status: "failed", logId, error: "Could not start sending." };
  if (!claim?.length)
    return { status: "skipped", logId, reason: "already_pending" };

  const cfg = smtpConfig();
  if (!cfg) {
    await finishAttempt(admin, logId, {
      status: "failed",
      last_error:
        "Gmail SMTP is not configured (GMAIL_USERNAME / GMAIL_APP_PASSWORD missing).",
    });
    return {
      status: "failed",
      logId,
      error: "Gmail SMTP is not configured.",
    };
  }

  let response: string;
  try {
    response = await sendViaGmail(cfg, { to, toName, subject, html, text });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await finishAttempt(admin, logId, {
      status: "failed",
      last_error: message.slice(0, 1000),
    });
    console.error("email send failed", {
      logId,
      to: to.slice(0, 3) + "***",
      message,
    });
    return { status: "failed", logId, error: message };
  }
  await finishAttempt(admin, logId, {
    status: "sent",
    sent_at: new Date().toISOString(),
    last_error: null,
    provider_response: response.slice(0, 500),
  });
  return { status: "sent", logId };
}

/** Retry a failed email_logs row, rebuilt from the current data. */
export async function retryEmailLog(
  admin: SupabaseClient,
  logId: string,
  actor: Actor,
): Promise<SendNotificationResult> {
  const { data: row, error } = await admin
    .from("email_logs")
    .select(
      "id, email_type, team_id, team_code, payment_id, recipient_email, recipient_name, subject, status, created_at",
    )
    .eq("id", logId)
    .maybeSingle();
  if (error || !row) {
    return { status: "failed", error: "Email log not found." };
  }
  if (row.status === "sent") {
    return { status: "skipped", logId, reason: "already_sent" };
  }

  if (row.email_type.startsWith("verifier_")) {
    return {
      status: "failed",
      logId,
      error:
        "This link has expired. Send a new one from the Payment Verifiers page.",
    };
  }

  const content = await buildTemplateForRow(admin, row);
  if (!content) {
    return {
      status: "failed",
      logId,
      error:
        "This email no longer matches the current payment, so it was not sent.",
    };
  }

  return attemptSend(
    admin,
    logId,
    actor,
    row.recipient_email,
    row.recipient_name,
    content.subject,
    content.html,
    content.text,
  );
}

/* ------------------------------------------------------------------ */
/* Templates                                                            */
/* ------------------------------------------------------------------ */

export const SITE_URL = "https://udbhav-2k27.vercel.app";

const BRAND = {
  eventName: "UDBHAV 2K27",
  college: "SRKR Engineering College",
  club: "SRKR CSI Club",
  site: SITE_URL,
  contact: "srkreccsibody@gmail.com",
};

const DOMAIN_NAMES: Record<string, string> = {
  aiml: "Artificial Intelligence (AI)",
  iot: "IoT & Smart Automation",
  cyber: "Cybersecurity",
  web: "Web & App Development",
  "first-year": "First-Year UI/UX Track",
  hma: "Healthcare, Medicine & Agriculture",
};

const ROUND_NAMES = {
  1: "Round 1 – Online PPT Submission",
  2: "Round 2 – Build Your Prototype & Showcase",
} as const;

/** The amount with how it is made up, so the two fees are never mixed up. */
function feeText(
  round: 1 | 2,
  teamSize: number,
  amount: number | null,
): string {
  if (amount == null) return "—";
  return round === 2
    ? `₹${amount} (₹${ROUND_2_TEAM_FEE} per team)`
    : `₹${amount} (₹${FEE_PER_MEMBER} × ${teamSize} members)`;
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#020c09;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#020c09;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:620px;background:#041a13;border:1px solid #0f3d2e;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 8px 32px;">
                <p style="margin:0;font-size:12px;letter-spacing:3px;color:#6ee7b7;text-transform:uppercase;">${BRAND.eventName}</p>
                <h1 style="margin:8px 0 0 0;font-size:24px;color:#ecfdf5;">${escapeHtml(title)}</h1>
              </td>
            </tr>
            ${bodyHtml}
            <tr>
              <td style="padding:20px 32px 28px 32px;color:#94a3b8;font-size:13px;line-height:1.6;border-top:1px solid #0f3d2e;">
                <p style="margin:0 0 6px 0;">Questions? Reply to this email or contact ${escapeHtml(BRAND.contact)}.</p>
                <p style="margin:0;">Warm regards,<br /><strong style="color:#ecfdf5;">${escapeHtml(BRAND.club)}</strong><br />${escapeHtml(BRAND.college)}</p>
              </td>
            </tr>
          </table>
          <p style="margin:16px 0 0 0;font-size:11px;color:#475569;">Sent by the organisers of ${escapeHtml(BRAND.eventName)}.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function detailsTable(rows: [string, string][]): string {
  const cells = rows
    .map(
      ([label, value]) => `<tr>
        <td style="color:#94a3b8;font-size:13px;padding:4px 0;">${escapeHtml(label)}</td>
        <td style="color:#e2e8f0;font-size:13px;padding:4px 8px;text-align:right;">${escapeHtml(value)}</td>
      </tr>`,
    )
    .join("");
  return `<tr><td style="padding:8px 32px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="10" style="background:#020c09;border-radius:12px;border:1px solid #0f3d2e;">${cells}</table>
  </td></tr>`;
}

export interface RegistrationEmailData {
  leaderName: string;
  teamName: string;
  teamCode: string;
  teamSize: number;
  domainId: string;
  problemStatementId: string;
  amount: number | null;
  transactionId: string;
}

export function registrationConfirmationEmail(data: RegistrationEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = `Registration received — ${data.teamCode} · ${BRAND.eventName}`;
  const amountText = feeText(1, data.teamSize, data.amount);
  const domainName = DOMAIN_NAMES[data.domainId] ?? data.domainId;
  const html = layout(
    "Registration received",
    `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px 0;">Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,</p>
      <p style="margin:0 0 12px 0;">Thank you for registering for <strong>${escapeHtml(BRAND.eventName)}</strong> at ${escapeHtml(BRAND.college)}, organised by ${escapeHtml(BRAND.club)}. Your team registration has been <strong>saved successfully</strong> and is now awaiting payment verification.</p>
    </td></tr>
    ${detailsTable([
      ["Team Leader", data.leaderName],
      ["Team Name", data.teamName],
      ["Team ID", data.teamCode],
      ["Team Size", String(data.teamSize)],
      ["Domain", domainName],
      ["Problem Statement", data.problemStatementId],
      ["Transaction ID", data.transactionId],
      ["Round 1 Fee", amountText],
    ])}
    <tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 8px 0;color:#ecfdf5;font-weight:bold;">What happens next</p>
      <p style="margin:0 0 8px 0;">1. Our organisers will verify your payment screenshot and details.</p>
      <p style="margin:0 0 8px 0;">2. Once approved, your registration is <strong>confirmed</strong> and you will receive another email.</p>
      <p style="margin:0 0 8px 0;">3. Keep your <strong>Team ID (${escapeHtml(data.teamCode)})</strong> safe — you will need it for status lookups and event updates.</p>
      <p style="margin:0 0 8px 0;">4. Teams shortlisted for Round 2 pay a fixed fee of <strong>₹${ROUND_2_TEAM_FEE} per team</strong>.</p>
    </td></tr>`,
  );
  const text = [
    `Hello ${data.leaderName},`,
    "",
    `Thank you for registering for ${BRAND.eventName} at ${BRAND.college}.`,
    "Your team registration has been saved and is awaiting payment verification.",
    "",
    `Team Leader: ${data.leaderName}`,
    `Team Name: ${data.teamName}`,
    `Team ID: ${data.teamCode}`,
    `Team Size: ${data.teamSize}`,
    `Domain: ${domainName}`,
    `Problem Statement: ${data.problemStatementId}`,
    `Transaction ID: ${data.transactionId}`,
    `Round 1 Fee: ${amountText}`,
    "",
    "What happens next:",
    "1. Our organisers will verify your payment screenshot and details.",
    "2. Once approved, your registration is confirmed and you will receive another email.",
    `3. Keep your Team ID (${data.teamCode}) safe for status lookups and event updates.`,
    `4. Teams shortlisted for Round 2 pay a fixed fee of ₹${ROUND_2_TEAM_FEE} per team.`,
    "",
    `Warm regards,`,
    `${BRAND.club}`,
    `${BRAND.college}`,
  ].join("\n");
  return { subject, html, text };
}

export interface PaymentEmailData {
  round: 1 | 2;
  teamSize: number;
  leaderName: string;
  teamName: string;
  teamCode: string;
  amount: number | null;
  transactionId: string;
  rejectionReason?: string | null;
}

export function paymentApprovedEmail(data: PaymentEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const outcome =
    data.round === 2
      ? "Your team's place in Round 2 is now confirmed."
      : "Your team's registration is now confirmed.";
  const next =
    data.round === 2
      ? "The organisers will share the Round 2 schedule and instructions with your team."
      : `The organisers will share the Round 1 PPT instructions with your team. Teams shortlisted after Round 1 pay ₹${ROUND_2_TEAM_FEE} per team for Round 2.`;
  const subject =
    data.round === 2
      ? `Round 2 payment verified — ${data.teamCode} · ${BRAND.eventName}`
      : `Payment verified — ${data.teamCode} is confirmed · ${BRAND.eventName}`;
  const amountText = feeText(data.round, data.teamSize, data.amount);
  const html = layout(
    data.round === 2
      ? "Round 2 payment verified"
      : "Payment verified — registration confirmed",
    `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px 0;">Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,</p>
      <p style="margin:0 0 12px 0;">Great news! We have verified your payment for <strong>${escapeHtml(BRAND.eventName)}</strong>. ${escapeHtml(outcome)}</p>
    </td></tr>
    ${detailsTable([
      ["Round", ROUND_NAMES[data.round]],
      ["Team Name", data.teamName],
      ["Team ID", data.teamCode],
      ["Transaction ID", data.transactionId],
      ["Verified Amount", amountText],
      ["Payment Status", "Verified"],
    ])}
    <tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 8px 0;color:#ecfdf5;font-weight:bold;">What happens next</p>
      <p style="margin:0 0 8px 0;">${escapeHtml(next)}</p>
      <p style="margin:0 0 8px 0;">Keep your <strong>Team ID (${escapeHtml(data.teamCode)})</strong> handy.</p>
    </td></tr>`,
  );
  const text = [
    `Hello ${data.leaderName},`,
    "",
    `Great news! Your payment for ${BRAND.eventName} has been verified. ${outcome}`,
    "",
    `Round: ${ROUND_NAMES[data.round]}`,
    `Team Name: ${data.teamName}`,
    `Team ID: ${data.teamCode}`,
    `Transaction ID: ${data.transactionId}`,
    `Verified Amount: ${amountText}`,
    "Payment Status: Verified",
    "",
    `What happens next: ${next}`,
    "",
    "Warm regards,",
    BRAND.club,
    BRAND.college,
  ].join("\n");
  return { subject, html, text };
}

/** Rejected, or (with `correction`) corrected payment evidence is needed. */
export function paymentRejectedEmail(
  data: PaymentEmailData,
  correction = false,
): {
  subject: string;
  html: string;
  text: string;
} {
  const problem = correction ? "needs a correction" : "could not be verified";
  const status = correction ? "Correction required" : "Rejected";
  const intro = correction
    ? "we need corrected payment details before we can verify it."
    : "but we could not verify it at this time.";
  // The same page takes corrected Round 1 and Round 2 payments.
  const resubmitUrl = `${SITE_URL}/round-2`;
  const amountText = feeText(data.round, data.teamSize, data.amount);
  const subject = `${data.round === 2 ? "Round 2 payment" : "Payment"} ${problem} — ${data.teamCode} · ${BRAND.eventName}`;
  const reason =
    data.rejectionReason?.trim() ||
    "The payment details could not be verified.";
  const html = layout(
    data.round === 2 ? `Round 2 payment ${problem}` : `Payment ${problem}`,
    `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px 0;">Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,</p>
      <p style="margin:0 0 12px 0;">We reviewed the payment submitted for your team in <strong>${escapeHtml(BRAND.eventName)}</strong>, ${intro.replace(/^we/, "and we")}</p>
    </td></tr>
    ${detailsTable([
      ["Round", ROUND_NAMES[data.round]],
      ["Team Name", data.teamName],
      ["Team ID", data.teamCode],
      ["Transaction ID", data.transactionId],
      ["Amount", amountText],
      ["Payment Status", status],
    ])}
    <tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 8px 0;color:#ecfdf5;font-weight:bold;">Reason</p>
      <p style="margin:0 0 12px 0;padding:12px 14px;background:#020c09;border:1px solid #7f1d1d;border-radius:10px;color:#fecaca;">${escapeHtml(reason)}</p>
      <p style="margin:0 0 8px 0;">You can submit your payment details again at <a href="${resubmitUrl}" style="color:#6ee7b7;">${resubmitUrl}</a> with your Team ID <strong>${escapeHtml(data.teamCode)}</strong> and this email address. For help, write to ${escapeHtml(BRAND.contact)}.</p>
    </td></tr>`,
  );
  const text = [
    `Hello ${data.leaderName},`,
    "",
    `We reviewed the payment submitted for your team in ${BRAND.eventName}, ${intro.replace(/^we/, "and we")}`,
    "",
    `Round: ${ROUND_NAMES[data.round]}`,
    `Team Name: ${data.teamName}`,
    `Team ID: ${data.teamCode}`,
    `Transaction ID: ${data.transactionId}`,
    `Amount: ${amountText}`,
    `Payment Status: ${status}`,
    "",
    "Reason:",
    reason,
    "",
    `You can submit your payment details again at ${resubmitUrl} with your Team ID ${data.teamCode} and this email address. For help, write to ${BRAND.contact}.`,
    "",
    "Warm regards,",
    BRAND.club,
    BRAND.college,
  ].join("\n");
  return { subject, html, text };
}

interface LogRowForTemplate {
  email_type: string;
  team_id: string | null;
  payment_id: string | null;
  recipient_name: string | null;
  created_at: string;
}

/** Rebuild template content for a stored email_logs row (used by retry). */
async function buildTemplateForRow(
  admin: SupabaseClient,
  row: LogRowForTemplate,
): Promise<{ subject: string; html: string; text: string } | null> {
  if (row.email_type === "test") {
    const subject = `UDBHAV 2K27 test email`;
    const html = layout(
      "Test email",
      `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;"><p style="margin:0 0 12px 0;">This is a test email from the UDBHAV 2K27 admin panel to confirm email delivery works.</p></td></tr>`,
    );
    return {
      subject,
      html,
      text: "This is a test email from the UDBHAV 2K27 admin panel.",
    };
  }

  if (!row.team_id) return null;
  const [{ data: team }, { data: leader }, { data: payment }] =
    await Promise.all([
      admin
        .from("teams")
        .select(
          "id, team_id, team_name, team_size, domain_id, problem_statement_id",
        )
        .eq("id", row.team_id)
        .maybeSingle(),
      admin
        .from("team_members")
        .select("full_name, email")
        .eq("team_id", row.team_id)
        .eq("member_number", 1)
        .maybeSingle(),
      row.payment_id
        ? admin
            .from("payments")
            .select(
              "amount, transaction_id, rejection_reason, round, payment_status, reviewed_at",
            )
            .eq("id", row.payment_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
  if (!team || !leader) return null;
  // A rejected payment can be resubmitted; do not retry a decision
  // email that no longer matches the payment.
  if (
    row.email_type.startsWith("payment_") &&
    payment &&
    (row.email_type !== `payment_${payment.payment_status}` ||
      row.created_at < (payment.reviewed_at ?? ""))
  ) {
    return null;
  }

  if (row.email_type === "registration_confirmation") {
    return registrationConfirmationEmail({
      leaderName: leader.full_name,
      teamName: team.team_name,
      teamCode: team.team_id,
      teamSize: Number(team.team_size),
      domainId: team.domain_id,
      problemStatementId: team.problem_statement_id,
      amount: payment?.amount != null ? Number(payment.amount) : null,
      transactionId: payment?.transaction_id ?? "",
    });
  }
  if (row.email_type === "payment_approved") {
    return paymentApprovedEmail({
      round: payment?.round === 2 ? 2 : 1,
      teamSize: Number(team.team_size),
      leaderName: leader.full_name,
      teamName: team.team_name,
      teamCode: team.team_id,
      amount: payment?.amount != null ? Number(payment.amount) : null,
      transactionId: payment?.transaction_id ?? "",
    });
  }
  if (
    row.email_type === "payment_rejected" ||
    row.email_type === "payment_correction_requested"
  ) {
    return paymentRejectedEmail(
      {
        round: payment?.round === 2 ? 2 : 1,
        teamSize: Number(team.team_size),
        leaderName: leader.full_name,
        teamName: team.team_name,
        teamCode: team.team_id,
        amount: payment?.amount != null ? Number(payment.amount) : null,
        transactionId: payment?.transaction_id ?? "",
        rejectionReason: payment?.rejection_reason ?? null,
      },
      row.email_type === "payment_correction_requested",
    );
  }
  return null;
}

/** Send a one-off admin test email (not tied to a team). */
export async function sendTestEmail(
  admin: SupabaseClient,
  recipient: string,
  actor: Actor,
): Promise<SendNotificationResult> {
  const to = recipient.trim().toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
    return {
      status: "failed",
      error: "Enter a valid recipient email address.",
    };
  }
  const subject = "UDBHAV 2K27 test email";
  const html = layout(
    "Test email",
    `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px 0;">This is a test email from the <strong>${escapeHtml(BRAND.eventName)}</strong> admin panel to confirm email delivery is working.</p>
      <p style="margin:0 0 12px 0;">If you are reading this, Gmail SMTP delivery is configured correctly.</p>
    </td></tr>`,
  );
  return sendNotification({
    admin,
    emailType: "test",
    teamRowId: null,
    teamCode: null,
    recipientEmail: to,
    recipientName: null,
    subject,
    html,
    text: `This is a test email from the ${BRAND.eventName} admin panel. Gmail SMTP delivery is working.`,
    // Unique per call so test emails are not deduplicated against each other.
    dedupeKey: `test:${crypto.randomUUID()}`,
    actor,
  });
}

/** Sign-in link for a Payment Verifier. The link itself is never logged. */
export function verifierAccessEmail(data: {
  name: string;
  link: string;
  invitation: boolean;
}): { subject: string; html: string; text: string } {
  const subject = data.invitation
    ? `You are invited as a Payment Verifier · ${BRAND.eventName}`
    : `Set a new password · ${BRAND.eventName} Payment Verifier`;
  const intro = data.invitation
    ? `You have been invited to verify payments for ${BRAND.eventName}. Set your password to open your dashboard.`
    : "An organiser sent you this link so that you can set a new password for your Payment Verifier account.";
  const note =
    "The link works once and expires. If you did not expect this email, ignore it.";
  return {
    subject,
    html: layout(
      data.invitation ? "Payment Verifier invitation" : "Set a new password",
      `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px 0;">Hello <strong style="color:#ecfdf5;">${escapeHtml(data.name)}</strong>,</p>
      <p style="margin:0 0 20px 0;">${escapeHtml(intro)}</p>
      <p style="margin:0 0 20px 0;"><a href="${escapeHtml(data.link)}" style="display:inline-block;background:#10b981;color:#022c22;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:10px;">Set password</a></p>
      <p style="margin:0 0 8px 0;font-size:13px;color:#94a3b8;">${escapeHtml(note)}</p>
    </td></tr>`,
    ),
    text: [
      `Hello ${data.name},`,
      "",
      intro,
      "",
      data.link,
      "",
      note,
      "",
      BRAND.club,
      BRAND.college,
    ].join("\n"),
  };
}
