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
import {
  correctionPhones,
  correctionToken,
  correctionUrl,
  LINK_DAYS,
} from "./corrections.ts";
import { SITE_URL } from "./site.ts";
import { FEE_PER_MEMBER, ROUND_2_FEE_PER_MEMBER } from "./validation.ts";

export type EmailType =
  | "registration_confirmation"
  | "payment_approved"
  | "payment_rejected"
  | "payment_correction_requested"
  | "resubmission_notice"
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
  /** The signed-in person who caused it; null when a team did. */
  actor: Actor | null;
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

const senderColumns = (actor: Actor | null) => ({
  sent_by: actor?.id ?? null,
  sent_by_email: actor?.email ?? null,
  sent_by_role: actor?.role ?? null,
});

/** An attempt that never finished may be taken over after this long. */
const STALE_MS = 2 * 60_000;

/** Attempt SMTP delivery for an existing email_logs row. */
async function attemptSend(
  admin: SupabaseClient,
  logId: string,
  actor: Actor | null,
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

const BRAND = {
  eventName: "UDBHAV 2K27",
  college: "SRKR Engineering College",
  club: "SRKR CSI Club",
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

/** The amount with how it is made up, so the two fees are never mixed up. */
function feeText(
  round: 1 | 2,
  teamSize: number,
  amount: number | null,
): string {
  if (amount == null) return "—";
  const fee = round === 2 ? ROUND_2_FEE_PER_MEMBER : FEE_PER_MEMBER;
  return `₹${amount} (₹${fee} × ${teamSize} Avengers)`;
}

const DEFAULT_HELP = `Questions? Reply to this email or contact ${BRAND.contact}.`;

function layout(title: string, bodyHtml: string, help = DEFAULT_HELP): string {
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
                ${help ? `<p style="margin:0 0 6px 0;">${escapeHtml(help)}</p>` : ""}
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

const paragraph = (html: string) => `<p style="margin:0 0 12px 0;">${html}</p>`;
const section = (html: string) =>
  `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">${html}</td></tr>`;
const heading = (text: string) =>
  `<p style="margin:0 0 8px 0;color:#ecfdf5;font-weight:bold;">${escapeHtml(text)}</p>`;

/** The Team ID, larger than anything else in the email. */
const teamIdBox = (teamCode: string) =>
  `<tr><td style="padding:8px 32px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#06281d;border:2px solid #34d399;border-radius:12px;">
      <tr><td align="center" style="padding:18px 12px;">
        <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:2px;color:#6ee7b7;text-transform:uppercase;">Your Team ID</p>
        <p style="margin:0;font-family:'Courier New',Courier,monospace;font-size:28px;font-weight:bold;color:#ecfdf5;">${escapeHtml(teamCode)}</p>
        <p style="margin:8px 0 0 0;font-size:13px;color:#cbd5e1;">Save it for future use.</p>
      </td></tr>
    </table>
  </td></tr>`;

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
  const rows: [string, string][] = [
    ["Team Name", data.teamName],
    ["Domain", DOMAIN_NAMES[data.domainId] ?? data.domainId],
    ["Problem Statement", data.problemStatementId],
    ["Transaction ID", data.transactionId],
    ["Round 1 Fee", feeText(1, data.teamSize, data.amount)],
  ];
  const html = layout(
    "Registration received",
    `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px 0;">Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,</p>
      <p style="margin:0 0 12px 0;">Your registration is saved. Your payment is under review.</p>
    </td></tr>
    ${teamIdBox(data.teamCode)}
    ${detailsTable(rows)}`,
  );
  const text = [
    `Hello ${data.leaderName},`,
    "",
    "Your registration is saved. Your payment is under review.",
    "",
    `YOUR TEAM ID: ${data.teamCode}`,
    "Save it for future use.",
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    ...signature,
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

interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

const signature = ["", "Warm regards,", BRAND.club, BRAND.college];

export function paymentApprovedEmail(data: PaymentEmailData): EmailContent {
  const round2 = data.round === 2;
  const title = `${round2 ? "Round 2 " : ""}Payment Verified Successfully`;
  const intro = round2
    ? "Your payment is verified. Your team's place in Round 2 is confirmed."
    : "Your payment is verified. Your team is confirmed.";
  const rows: [string, string][] = [
    ["Team Name", data.teamName],
    ["Payment Status", "Verified"],
    ["Verified Amount", feeText(data.round, data.teamSize, data.amount)],
  ];
  return {
    subject: `${title} — ${data.teamCode} · ${BRAND.eventName}`,
    html: layout(
      title,
      section(
        paragraph(
          `Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,`,
        ) + paragraph(escapeHtml(intro)),
      ) +
        teamIdBox(data.teamCode) +
        detailsTable(rows),
    ),
    text: [
      `Hello ${data.leaderName},`,
      "",
      intro,
      "",
      `YOUR TEAM ID: ${data.teamCode}`,
      "Save it for future use.",
      "",
      ...rows.map(([label, value]) => `${label}: ${value}`),
      ...signature,
    ].join("\n"),
  };
}

export interface CorrectionEmailData extends PaymentEmailData {
  /** The team's own link to the correction page. */
  url: string;
  phones: string[];
}

export function paymentCorrectionEmail(
  data: CorrectionEmailData,
): EmailContent {
  const title = `${data.round === 2 ? "Round 2 " : ""}Payment Correction Required`;
  const reason =
    data.rejectionReason?.trim() || "The payment details need a correction.";
  const intro =
    "Your payment needs a correction. Your Team ID stays the same, and you do not need to register again.";
  const valid = `Only for your team. Works once, for ${LINK_DAYS} days.`;
  const rows: [string, string][] = [
    ["Team Name", data.teamName],
    ["Payment Status", "Correction required"],
    ["Transaction ID you sent", data.transactionId],
  ];
  const callLink = (phone: string) =>
    `<a href="tel:${escapeHtml(phone)}" style="color:#6ee7b7;font-size:17px;font-weight:bold;text-decoration:none;">${escapeHtml(phone)}</a>`;
  return {
    subject: `${title} — ${data.teamCode} · ${BRAND.eventName}`,
    html: layout(
      title,
      section(
        paragraph(
          `Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,`,
        ) + paragraph(escapeHtml(intro)),
      ) +
        teamIdBox(data.teamCode) +
        section(
          heading("What you need to correct") +
            `<p style="margin:0 0 4px 0;padding:12px 14px;background:#020c09;border:1px solid #b45309;border-radius:10px;color:#fde68a;white-space:pre-line;">${escapeHtml(reason)}</p>`,
        ) +
        `<tr><td align="center" style="padding:16px 32px;">
          <a href="${escapeHtml(data.url)}" style="display:inline-block;padding:14px 28px;background:#34d399;border-radius:999px;color:#022c22;font-size:16px;font-weight:bold;text-decoration:none;">Correct &amp; Resubmit Payment</a>
          <p style="margin:12px 0 0 0;font-size:12px;color:#94a3b8;">${escapeHtml(valid)}</p>
        </td></tr>` +
        detailsTable(rows) +
        (data.phones.length
          ? section(
              heading("Need help? Call the organisers") +
                paragraph(data.phones.map(callLink).join("<br />")),
            )
          : ""),
      "",
    ),
    text: [
      `Hello ${data.leaderName},`,
      "",
      intro,
      "",
      `YOUR TEAM ID: ${data.teamCode}`,
      "",
      "What you need to correct:",
      reason,
      "",
      `Correct & Resubmit Payment: ${data.url}`,
      valid,
      "",
      ...rows.map(([label, value]) => `${label}: ${value}`),
      ...(data.phones.length
        ? ["", `Need help? Call the organisers: ${data.phones.join(", ")}`]
        : []),
      ...signature,
    ].join("\n"),
  };
}

/** Final: only an admin rejects a payment, and the team cannot send it again. */
export function paymentRejectedEmail(data: PaymentEmailData): EmailContent {
  const title = `${data.round === 2 ? "Round 2 payment" : "Payment"} not approved`;
  const reason =
    data.rejectionReason?.trim() || "The payment could not be verified.";
  const intro = "Your payment was not approved. This decision is final.";
  const rows: [string, string][] = [
    ["Team Name", data.teamName],
    ["Payment Status", "Not approved"],
    ["Transaction ID", data.transactionId],
  ];
  return {
    subject: `${title} — ${data.teamCode} · ${BRAND.eventName}`,
    html: layout(
      title,
      section(
        paragraph(
          `Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,`,
        ) + paragraph(escapeHtml(intro)),
      ) +
        teamIdBox(data.teamCode) +
        detailsTable(rows) +
        section(
          heading("Reason") +
            `<p style="margin:0 0 12px 0;padding:12px 14px;background:#020c09;border:1px solid #7f1d1d;border-radius:10px;color:#fecaca;white-space:pre-line;">${escapeHtml(reason)}</p>`,
        ),
    ),
    text: [
      `Hello ${data.leaderName},`,
      "",
      intro,
      "",
      `YOUR TEAM ID: ${data.teamCode}`,
      ...rows.map(([label, value]) => `${label}: ${value}`),
      "",
      "Reason:",
      reason,
      "",
      DEFAULT_HELP,
      ...signature,
    ].join("\n"),
  };
}

/** To the reviewer who asked for the correction. */
export function resubmissionNoticeEmail(data: {
  round: number;
  teamName: string;
  teamCode: string;
  transactionId: string;
}): EmailContent {
  const url = `${SITE_URL}/verifier`;
  const title = "A corrected payment is waiting";
  const intro = `${data.teamName} corrected its Round ${data.round} payment. It is in the Pending list again. Please check it in the bank or UPI records.`;
  const rows: [string, string][] = [
    ["Team ID", data.teamCode],
    ["Team Name", data.teamName],
    ["Round", String(data.round)],
    ["Transaction ID", data.transactionId],
  ];
  return {
    subject: `Corrected payment to verify — ${data.teamCode} · ${BRAND.eventName}`,
    html: layout(
      title,
      section(paragraph(escapeHtml(intro))) +
        detailsTable(rows) +
        section(
          paragraph(
            `<a href="${url}" style="color:#6ee7b7;">Open the payment queue</a>`,
          ),
        ),
      "",
    ),
    text: [
      intro,
      "",
      ...rows.map(([label, value]) => `${label}: ${value}`),
      "",
      `Payment queue: ${url}`,
    ].join("\n"),
  };
}

/** The email for a payment's decision, or null while it has none. */
export async function decisionEmail(
  admin: SupabaseClient,
  payment: { id: string; payment_status: string; reviewed_at: string | null },
  data: PaymentEmailData,
  /** Without the secret link, for a reviewer to look at. */
  preview = false,
): Promise<EmailContent | null> {
  switch (payment.payment_status) {
    case "approved":
      return paymentApprovedEmail(data);
    case "rejected":
      return paymentRejectedEmail(data);
    case "correction_requested":
      return paymentCorrectionEmail({
        ...data,
        url: correctionUrl(preview ? "" : await correctionToken(payment)),
        phones: await correctionPhones(admin),
      });
  }
  return null;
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
              "id, amount, transaction_id, rejection_reason, round, payment_status, reviewed_at",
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
  if (!payment) return null;
  if (row.email_type === "resubmission_notice") {
    // Only while the corrected payment still waits for a decision.
    return ["pending", "under_review"].includes(payment.payment_status)
      ? resubmissionNoticeEmail({
          round: payment.round,
          teamName: team.team_name,
          teamCode: team.team_id,
          transactionId: payment.transaction_id,
        })
      : null;
  }
  if (row.email_type.startsWith("payment_"))
    return await decisionEmail(admin, payment, {
      round: payment.round === 2 ? 2 : 1,
      teamSize: Number(team.team_size),
      leaderName: leader.full_name,
      teamName: team.team_name,
      teamCode: team.team_id,
      amount: payment.amount == null ? null : Number(payment.amount),
      transactionId: payment.transaction_id,
      rejectionReason: payment.rejection_reason,
    });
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
