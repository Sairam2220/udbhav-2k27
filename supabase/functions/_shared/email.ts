// UDBHAV 2K27 — shared server-side email helpers (Edge Functions only).
//
// Sends transactional emails through Gmail SMTP SSL (smtp.gmail.com:465) via
// denomailer, and records every notification in `public.email_logs` so the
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

import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";

export type EmailType =
  | "registration_confirmation"
  | "payment_approved"
  | "payment_rejected"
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

/** Deliver via Gmail SMTP SSL (smtp.gmail.com:465). Throws on failure. */
export async function sendViaGmail(
  cfg: SmtpConfig,
  msg: EmailMessage,
): Promise<void> {
  const client = new SMTPClient({
    connection: {
      hostname: "smtp.gmail.com",
      port: 465,
      tls: true,
      auth: { username: cfg.username, password: cfg.password },
    },
  });
  try {
    await client.send({
      from: `${cfg.fromName} <${cfg.fromEmail}>`,
      to: msg.toName ? `${msg.toName} <${msg.to}>` : msg.to,
      subject: msg.subject,
      content: msg.text,
      html: msg.html,
    });
  } finally {
    try {
      await client.close();
    } catch {
      // ignore
    }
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
    })
    .select("id")
    .single();

  let logId: string | undefined = claimed.data?.id;

  if (!logId) {
    // Likely a duplicate. Locate the existing row and decide:
    //   sent             -> skip (never send twice)
    //   pending/sending  -> skip (already claimed / in flight)
    //   failed           -> retry it
    let query = admin
      .from("email_logs")
      .select("id, status")
      .eq("email_type", emailType)
      .eq("dedupe_key", dedupeKey);
    query =
      teamRowId === null ? query.is("team_id", null) : query.eq("team_id", teamRowId);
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
    if (existing.data.status !== "failed") {
      return {
        status: "skipped",
        logId: existing.data.id,
        reason: "already_pending",
      };
    }
    logId = existing.data.id;
  }

  return attemptSend(admin, logId!, to, recipientName, subject, html, text);
}

/** Attempt SMTP delivery for an existing email_logs row. */
async function attemptSend(
  admin: SupabaseClient,
  logId: string,
  to: string,
  toName: string | null,
  subject: string,
  html: string,
  text: string,
): Promise<SendNotificationResult> {
  const cfg = smtpConfig();
  if (!cfg) {
    await admin
      .from("email_logs")
      .update({
        status: "failed",
        last_error:
          "Gmail SMTP is not configured (GMAIL_USERNAME / GMAIL_APP_PASSWORD missing).",
        attempts: 1,
      })
      .eq("id", logId);
    return {
      status: "failed",
      logId,
      error: "Gmail SMTP is not configured.",
    };
  }

  await admin
    .from("email_logs")
    .update({ status: "sending", last_error: null })
    .eq("id", logId);

  try {
    await sendViaGmail(cfg, { to, toName, subject, html, text });
    // Increment attempts on every try (we update after success/failure).
    const { data: cur } = await admin
      .from("email_logs")
      .select("attempts")
      .eq("id", logId)
      .maybeSingle();
    await admin
      .from("email_logs")
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
        last_error: null,
        attempts: Number(cur?.attempts ?? 0) + 1,
      })
      .eq("id", logId);
    return { status: "sent", logId };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const { data: cur } = await admin
      .from("email_logs")
      .select("attempts")
      .eq("id", logId)
      .maybeSingle();
    await admin
      .from("email_logs")
      .update({
        status: "failed",
        last_error: message.slice(0, 1000),
        attempts: Number(cur?.attempts ?? 0) + 1,
      })
      .eq("id", logId);
    console.error("email send failed", {
      logId,
      to: to.slice(0, 3) + "***",
      message,
    });
    return { status: "failed", logId, error: message };
  }
}

/** Retry a failed email_logs row (also re-sends with the stored template). */
export async function retryEmailLog(
  admin: SupabaseClient,
  logId: string,
): Promise<SendNotificationResult> {
  const { data: row, error } = await admin
    .from("email_logs")
    .select(
      "id, email_type, team_id, team_code, payment_id, recipient_email, recipient_name, subject, status",
    )
    .eq("id", logId)
    .maybeSingle();
  if (error || !row) {
    return { status: "failed", error: "Email log not found." };
  }
  if (row.status === "sent") {
    return { status: "skipped", logId, reason: "already_sent" };
  }

  const content = await buildTemplateForRow(admin, row);
  if (!content) {
    return {
      status: "failed",
      logId,
      error: "Could not rebuild the email content.",
    };
  }

  return attemptSend(
    admin,
    logId,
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
  site: "https://udbhav-2k27.vercel.app",
  contact: "csi@srkrcoding.club",
};

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#020c09;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#020c09;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;background:#041a13;border:1px solid #0f3d2e;border-radius:16px;overflow:hidden;">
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
          <p style="margin:16px 0 0 0;font-size:11px;color:#475569;">This is an automated email from ${escapeHtml(BRAND.eventName)}.</p>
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
  const amountText =
    data.amount != null ? `₹${data.amount}` : "as per team size";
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
      ["Domain", data.domainId.toUpperCase()],
      ["Problem Statement", data.problemStatementId],
      ["Transaction ID", data.transactionId],
      ["Fee", amountText],
    ])}
    <tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 8px 0;color:#ecfdf5;font-weight:bold;">What happens next</p>
      <p style="margin:0 0 8px 0;">1. Our organisers will verify your payment screenshot and details.</p>
      <p style="margin:0 0 8px 0;">2. Once approved, your registration is <strong>confirmed</strong> and you will receive another email.</p>
      <p style="margin:0 0 8px 0;">3. Keep your <strong>Team ID (${escapeHtml(data.teamCode)})</strong> safe — you will need it for status lookups and event updates.</p>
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
    `Domain: ${data.domainId.toUpperCase()}`,
    `Problem Statement: ${data.problemStatementId}`,
    `Transaction ID: ${data.transactionId}`,
    `Fee: ${amountText}`,
    "",
    "What happens next:",
    "1. Our organisers will verify your payment screenshot and details.",
    "2. Once approved, your registration is confirmed and you will receive another email.",
    `3. Keep your Team ID (${data.teamCode}) safe for status lookups and event updates.`,
    "",
    `Warm regards,`,
    `${BRAND.club}`,
    `${BRAND.college}`,
  ].join("\n");
  return { subject, html, text };
}

export interface PaymentEmailData {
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
  const subject = `Payment approved — ${data.teamCode} is confirmed · ${BRAND.eventName}`;
  const html = layout(
    "Payment approved — registration confirmed",
    `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px 0;">Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,</p>
      <p style="margin:0 0 12px 0;">Great news! We have verified your payment for <strong>${escapeHtml(BRAND.eventName)}</strong>. Your team's registration is now <strong>confirmed</strong>.</p>
    </td></tr>
    ${detailsTable([
      ["Team Name", data.teamName],
      ["Team ID", data.teamCode],
      ["Transaction ID", data.transactionId],
      ["Amount Paid", data.amount != null ? `₹${data.amount}` : "—"],
      ["Status", "Confirmed"],
    ])}
    <tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 8px 0;">Our team will share further event updates, schedules and instructions by email. Keep your <strong>Team ID (${escapeHtml(data.teamCode)})</strong> handy.</p>
    </td></tr>`,
  );
  const text = [
    `Hello ${data.leaderName},`,
    "",
    `Great news! Your payment for ${BRAND.eventName} has been verified and your team's registration is now confirmed.`,
    "",
    `Team Name: ${data.teamName}`,
    `Team ID: ${data.teamCode}`,
    `Transaction ID: ${data.transactionId}`,
    `Amount Paid: ${data.amount != null ? `₹${data.amount}` : "—"}`,
    "Status: Confirmed",
    "",
    "Our team will share further event updates, schedules and instructions by email.",
    "",
    "Warm regards,",
    BRAND.club,
    BRAND.college,
  ].join("\n");
  return { subject, html, text };
}

export function paymentRejectedEmail(data: PaymentEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = `Payment could not be verified — ${data.teamCode} · ${BRAND.eventName}`;
  const reason =
    data.rejectionReason?.trim() ||
    "The payment details could not be verified.";
  const html = layout(
    "Payment could not be verified",
    `<tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 12px 0;">Hello <strong style="color:#ecfdf5;">${escapeHtml(data.leaderName)}</strong>,</p>
      <p style="margin:0 0 12px 0;">We reviewed the payment submitted for your team in <strong>${escapeHtml(BRAND.eventName)}</strong>, but we could not verify it at this time.</p>
    </td></tr>
    ${detailsTable([
      ["Team Name", data.teamName],
      ["Team ID", data.teamCode],
      ["Transaction ID", data.transactionId],
      ["Amount", data.amount != null ? `₹${data.amount}` : "—"],
      ["Status", "Rejected"],
    ])}
    <tr><td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <p style="margin:0 0 8px 0;color:#ecfdf5;font-weight:bold;">Reason</p>
      <p style="margin:0 0 12px 0;padding:12px 14px;background:#020c09;border:1px solid #7f1d1d;border-radius:10px;color:#fecaca;">${escapeHtml(reason)}</p>
      <p style="margin:0 0 8px 0;">Please contact us at ${escapeHtml(BRAND.contact)} with your Team ID <strong>${escapeHtml(data.teamCode)}</strong> so we can help resolve this.</p>
    </td></tr>`,
  );
  const text = [
    `Hello ${data.leaderName},`,
    "",
    `We reviewed the payment submitted for your team in ${BRAND.eventName}, but we could not verify it at this time.`,
    "",
    `Team Name: ${data.teamName}`,
    `Team ID: ${data.teamCode}`,
    `Transaction ID: ${data.transactionId}`,
    `Amount: ${data.amount != null ? `₹${data.amount}` : "—"}`,
    "Status: Rejected",
    "",
    "Reason:",
    reason,
    "",
    `Please contact us at ${BRAND.contact} with your Team ID ${data.teamCode} so we can help resolve this.`,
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
            .select("amount, transaction_id, rejection_reason")
            .eq("id", row.payment_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
  if (!team || !leader) return null;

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
      leaderName: leader.full_name,
      teamName: team.team_name,
      teamCode: team.team_id,
      amount: payment?.amount != null ? Number(payment.amount) : null,
      transactionId: payment?.transaction_id ?? "",
    });
  }
  if (row.email_type === "payment_rejected") {
    return paymentRejectedEmail({
      leaderName: leader.full_name,
      teamName: team.team_name,
      teamCode: team.team_id,
      amount: payment?.amount != null ? Number(payment.amount) : null,
      transactionId: payment?.transaction_id ?? "",
      rejectionReason: payment?.rejection_reason ?? null,
    });
  }
  return null;
}

/** Send a one-off admin test email (not tied to a team). */
export async function sendTestEmail(
  admin: SupabaseClient,
  recipient: string,
): Promise<SendNotificationResult> {
  const to = recipient.trim().toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
    return { status: "failed", error: "Enter a valid recipient email address." };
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
  });
}
