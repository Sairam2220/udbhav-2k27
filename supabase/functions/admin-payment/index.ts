// UDBHAV 2K27 — admin-payment Edge Function
// Payment verification for Admins and Payment Verifiers. The caller's JWT and
// role are checked on every request; Lab Leads / Tech Leads are refused.
//
// A screenshot is never proof of payment. To approve, the reviewer must confirm
// the amount and date they found in the bank / UPI records. The decision runs
// in one database transaction (decide_payment), which repeats every rule,
// locks the payment and writes the audit entry.
//
// "Approve" and "request_correction" email the team at once. When that fails the
// decision stays, and the reviewer sends the email again with send_email. The
// email about a rejection is always previewed and sent by hand.
//
// Actions (POST JSON):
//   { action: "me" }
//   { action: "queue" }                     every payment with its status
//   { action: "activity", page }            the caller's own audit entries
//   { action: "email_history", page, status, search }
//   { action: "details" | "screenshot_url" | "email_preview", paymentId }
//   { action: "add_note", paymentId, note }
//   { action: "approve", paymentId, receiptConfirmed: true, receivedAmount, receivedOn }
//   { action: "request_correction", paymentId, reason, reasonCode }
//   { action: "send_email", paymentId, emailType, recipient, resend }
// Admin only:
//   { action: "reject", paymentId, reason, reasonCode }   final for the team
//   { action: "reopen", paymentId, overrideReason }
//   any decision with overrideReason        replaces the existing decision

import {
  authFailure,
  errorResponse,
  forbidden,
  handleOptions,
  jsonResponse,
  requirePaymentReviewer,
  serviceClient,
} from "../_shared/auth.ts";
import { recordSignIn, writeAudit, type Actor } from "../_shared/audit.ts";
import { todayInIndia } from "../_shared/db.ts";
import { monitored } from "../_shared/events.ts";
import { registrationStage } from "../_shared/metrics.ts";
import {
  buildPaymentEmail,
  EMAIL_LOG_COLUMNS,
  emailState,
  PAYMENT_EMAIL_TYPES,
  sendDecisionEmail,
  sendPaymentEmail,
  type PaymentEmailLog,
} from "../_shared/paymentEmails.ts";
import { loadPaymentQueue } from "../_shared/paymentQueue.ts";
import {
  expectedAmount,
  normalizeTransactionId,
  paymentChecks,
  transactionIndex,
} from "../_shared/payments.ts";

const BUCKET = "payment-screenshots";
const PAGE_SIZE = 50;
const REASON_CODES = [
  "Payment not received",
  "Wrong amount",
  "Transaction ID not found",
  "Transaction ID already used",
  "Screenshot unclear",
  "Wrong round or team",
  "Other",
];
const DECISIONS: Record<
  string,
  "approved" | "rejected" | "correction_requested"
> = {
  approve: "approved",
  reject: "rejected",
  request_correction: "correction_requested",
};
/** decide_payment() exceptions, in words an admin can act on. */
const DECISION_ERRORS: [string, string, number][] = [
  ["PAYMENT_NOT_FOUND", "Payment not found.", 404],
  ["PAYMENT_FINALIZED", "Payment has already been finalized.", 409],
  [
    "AMOUNT_MISMATCH",
    "The submitted amount does not match the fee for this round.",
    422,
  ],
  [
    "RECEIPT_NOT_CONFIRMED",
    "The amount received must equal the expected fee.",
    422,
  ],
  ["SCREENSHOT_MISSING", "There is no screenshot for this payment.", 422],
  [
    "REGISTRATION_INCOMPLETE",
    "The team's Avenger details are incomplete.",
    422,
  ],
  [
    "TEAM_NOT_SHORTLISTED",
    "Round 2 needs a verified Round 1 payment, a completed evaluation and an admin's selection.",
    422,
  ],
  [
    "DUPLICATE_TRANSACTION",
    "Another payment uses the same transaction ID.",
    409,
  ],
  ["REVIEWER_REQUIRED", "Payment Verifier access required.", 403],
  ["REJECT_ADMIN_ONLY", "Only an admin can reject a payment.", 403],
  ["ADMIN_REQUIRED", "Only an admin can change a decision.", 403],
  ["OVERRIDE_REASON_REQUIRED", "Write why the decision changes.", 422],
  ["SAME_DECISION", "The payment already has this decision.", 409],
  ["PAYMENT_NOT_DECIDED", "This payment has no decision to change.", 409],
];

const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const admin = serviceClient();
  let caller: Awaited<ReturnType<typeof requirePaymentReviewer>>;
  try {
    caller = await requirePaymentReviewer(req, admin);
  } catch (err) {
    // Neither may look like "no access".
    return authFailure("admin-payment", err, "Could not verify your access.");
  }
  if (!caller) return forbidden("Payment Verifier access required.");
  const actor: Actor = {
    id: caller.id,
    email: caller.email,
    role: caller.role,
  };
  await recordSignIn(admin, actor, caller.token);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }
  const action = s(body.action);

  if (action === "me") {
    // Also for an admin who is a Payment Verifier too; others have no row.
    const now = new Date().toISOString();
    const ownRow = (changes: Record<string, string>) =>
      admin
        .from("payment_verifiers")
        .update(changes)
        .eq("user_id", caller.id)
        .eq("is_active", true);
    await ownRow({ last_login_at: now });
    await ownRow({ accepted_at: now }).is("accepted_at", null);
    return jsonResponse({
      ok: true,
      role: caller.role,
      email: caller.email,
      fullName: caller.fullName,
    });
  }
  if (action === "queue")
    return jsonResponse({ ok: true, payments: await loadPaymentQueue(admin) });

  const page = Math.max(1, Math.floor(Number(body.page)) || 1);
  const rows = [(page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1] as const;
  if (action === "activity") {
    const { data, error, count } = await admin
      .from("audit_log")
      .select(
        "id, actor_email, actor_role, action, entity, entity_id, previous_value, new_value, details, created_at",
        { count: "exact" },
      )
      .eq("actor_user_id", caller.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(...rows);
    if (error) return errorResponse("Could not load your activity.", 500);
    return jsonResponse({
      ok: true,
      entries: data,
      total: count ?? 0,
      pageSize: PAGE_SIZE,
    });
  }
  if (action === "email_history") {
    let query = admin
      .from("email_logs")
      .select(
        `${EMAIL_LOG_COLUMNS}, team_code, recipient_name, subject, attempts, is_resend, provider_response`,
        { count: "exact" },
      )
      .in("email_type", PAYMENT_EMAIL_TYPES)
      .order("created_at", { ascending: false })
      .order("id");
    if (["pending", "sending", "sent", "failed"].includes(s(body.status)))
      query = query.eq("status", s(body.status));
    const search = s(body.search).replace(/[%_,()"\\]/g, "");
    if (search)
      query = query.or(
        `team_code.ilike.%${search}%,recipient_email.ilike.%${search}%,sent_by_email.ilike.%${search}%`,
      );
    const { data, error, count } = await query.range(...rows);
    if (error) return errorResponse("Could not load the emails.", 500);
    return jsonResponse({
      ok: true,
      emails: data,
      total: count ?? 0,
      pageSize: PAGE_SIZE,
    });
  }

  const paymentId = s(body.paymentId);
  if (!paymentId) return errorResponse("paymentId is required.", 400);

  const { data: payment, error: payError } = await admin
    .from("payments")
    .select(
      "id, team_id, round, transaction_id, screenshot_path, amount, payment_status, rejection_reason, reviewed_at, submitted_at, verification_started_at, verification_started_email, reviewed_by_email, reviewed_by_role, received_amount, received_on, receipt_confirmed_at, resubmitted_at, created_at",
    )
    .eq("id", paymentId)
    .maybeSingle();
  if (payError || !payment) return errorResponse("Payment not found.", 404);

  if (action === "screenshot_url") {
    if (!payment.screenshot_path)
      return errorResponse("No screenshot on file.", 404);
    const { data: signed, error } = await admin.storage
      .from(BUCKET)
      .createSignedUrl(payment.screenshot_path, 600);
    if (error || !signed)
      return errorResponse("Could not create signed URL.", 500);
    return jsonResponse({ ok: true, url: signed.signedUrl, expiresIn: 600 });
  }

  if (action === "add_note") {
    const note = s(body.note).slice(0, 2000);
    if (!note) return errorResponse("Write a note first.", 422);
    const saved = await writeAudit(
      admin,
      actor,
      "payment_note_added",
      "payments",
      payment.id,
      { teamRef: payment.team_id, details: { note, round: payment.round } },
    );
    return saved.ok
      ? jsonResponse({ ok: true })
      : errorResponse("Could not save the note.", 500);
  }

  if (action === "details") {
    // Opening an undecided payment starts its verification.
    if (
      !payment.verification_started_at &&
      ["pending", "under_review"].includes(payment.payment_status)
    ) {
      const startedAt = new Date().toISOString();
      const { data: started } = await admin
        .from("payments")
        .update({
          verification_started_at: startedAt,
          verification_started_by: actor.id,
          verification_started_email: actor.email,
        })
        .eq("id", payment.id)
        .is("verification_started_at", null)
        .in("payment_status", ["pending", "under_review"])
        .select("id");
      if (started?.length) {
        payment.verification_started_at = startedAt;
        payment.verification_started_email = actor.email;
        await writeAudit(
          admin,
          actor,
          "payment_verification_started",
          "payments",
          payment.id,
          { teamRef: payment.team_id, details: { round: payment.round } },
        );
      }
    }
    const [teamRes, membersRes, historyRes, index, emailsRes] =
      await Promise.all([
        admin
          .from("teams")
          .select(
            "id, team_id, team_name, team_size, domain_id, problem_statement_id, registration_status, shortlisted_at, created_at",
          )
          .eq("id", payment.team_id)
          .maybeSingle(),
        admin
          .from("team_members")
          .select(
            "member_number, full_name, year_of_study, branch, college_type, college_name, email, whatsapp_mobile_number",
          )
          .eq("team_id", payment.team_id)
          .order("member_number"),
        admin
          .from("audit_log")
          .select(
            "id, actor_email, actor_role, action, previous_value, new_value, details, created_at",
          )
          .eq("entity", "payments")
          .eq("entity_id", payment.id)
          .order("created_at", { ascending: false })
          .limit(200),
        transactionIndex(admin),
        admin
          .from("email_logs")
          .select(EMAIL_LOG_COLUMNS)
          .eq("payment_id", payment.id),
      ]);
    if (
      teamRes.error ||
      !teamRes.data ||
      membersRes.error ||
      historyRes.error ||
      emailsRes.error
    )
      return errorResponse("Could not load the payment details.", 500);
    const team = teamRes.data;
    const memberCount = membersRes.data.length;
    const leader = membersRes.data.find((m) => m.member_number === 1);
    const duplicates = (
      index.get(normalizeTransactionId(payment.transaction_id)) ?? []
    )
      .filter((p) => p.id !== payment.id)
      .map((p) => p.teamCode);
    const { screenshot_path, ...visible } = payment;
    return jsonResponse({
      ok: true,
      payment: { ...visible, has_screenshot: Boolean(screenshot_path) },
      team: {
        ...team,
        member_count: memberCount,
        stage:
          payment.round === 1
            ? registrationStage(team, memberCount === team.team_size, payment)
            : null,
        leader: leader && {
          full_name: leader.full_name,
          email: leader.email,
          phone: leader.whatsapp_mobile_number,
        },
      },
      expectedAmount: expectedAmount(payment.round, memberCount),
      checks: paymentChecks({ payment, team, memberCount, duplicates }),
      reasonCodes: REASON_CODES,
      members: membersRes.data.map(
        ({ email: _e, whatsapp_mobile_number: _p, ...m }) => m,
      ),
      email: emailState(payment, emailsRes.data as PaymentEmailLog[]),
      history: historyRes.data,
    });
  }

  if (action === "email_preview") {
    const built = await buildPaymentEmail(admin, payment.id, true);
    if (!built?.email)
      return errorResponse("Decide the payment before sending an email.", 409);
    const { type, recipient, recipientName, subject, html } = built.email;
    return jsonResponse({
      ok: true,
      state: built.state,
      email: { type, recipient, recipientName, subject, html },
    });
  }

  if (action === "send_email") {
    const sent = await sendPaymentEmail(admin, actor, payment.id, {
      type: s(body.emailType),
      recipient: s(body.recipient),
      resend: body.resend === true,
    });
    return sent.ok
      ? jsonResponse({ ok: true, state: sent.state })
      : errorResponse(sent.message, sent.status);
  }

  const failed = (error: { message?: string } | null) => {
    const message = error?.message ?? "";
    const known = DECISION_ERRORS.find(([code]) => message.includes(code));
    if (known) return errorResponse(known[1], known[2]);
    console.error("payment decision failed", error);
    return errorResponse("Could not update payment.", 500);
  };
  const overrideReason = s(body.overrideReason).slice(0, 500);
  if ((overrideReason || action === "reopen") && caller.role !== "admin")
    return forbidden("Only an admin can change a decision.");

  if (action === "reopen") {
    const { error } = await admin.rpc("reopen_payment", {
      p_payment: payment.id,
      p_actor: actor.id,
      p_actor_email: actor.email,
      p_reason: overrideReason,
    });
    return error
      ? failed(error)
      : jsonResponse({ ok: true, paymentStatus: "under_review" });
  }

  const decision = DECISIONS[action];
  if (!decision) return errorResponse("Unknown action.", 400);
  if (decision === "rejected" && caller.role !== "admin")
    return forbidden(
      "Only an admin can reject a payment. Request a correction instead.",
    );

  const reason = s(body.reason).slice(0, 500);
  const reasonCode = s(body.reasonCode);
  const receivedAmount = Number(body.receivedAmount);
  const receivedOn = s(body.receivedOn);
  if (decision === "approved") {
    if (body.receiptConfirmed !== true)
      return errorResponse(
        "Confirm that the payment was received in the bank or UPI records.",
        422,
      );
    if (!Number.isFinite(receivedAmount) || receivedAmount <= 0)
      return errorResponse("Enter the amount received.", 422);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(receivedOn) ||
      Number.isNaN(Date.parse(receivedOn)) ||
      receivedOn > todayInIndia()
    )
      return errorResponse("Enter the date the payment was received.", 422);
  } else {
    if (!reason) return errorResponse("A reason is required.", 422);
    if (!REASON_CODES.includes(reasonCode))
      return errorResponse("Choose a reason category.", 422);
  }

  const { data: decided, error: decideError } = await admin.rpc(
    overrideReason ? "override_payment" : "decide_payment",
    {
      p_payment: payment.id,
      p_decision: decision,
      p_actor: actor.id,
      p_actor_email: actor.email,
      p_reason: reason || null,
      p_reason_code: reasonCode || null,
      p_received_amount: decision === "approved" ? receivedAmount : null,
      p_received_on: decision === "approved" ? receivedOn : null,
      ...(overrideReason ? { p_override_reason: overrideReason } : {}),
    },
  );
  if (decideError || !decided?.length) return failed(decideError);

  return jsonResponse({
    ok: true,
    paymentStatus: decided[0].payment_status,
    registrationStatus: decided[0].registration_status,
    /** Null: this decision sends no email by itself. */
    email:
      decision === "rejected"
        ? null
        : await sendDecisionEmail(admin, actor, payment.id),
  });
}

Deno.serve(monitored("admin-payment", handle));
