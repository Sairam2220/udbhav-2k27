import { useEffect, useState, type ReactNode } from "react";
import { CircleCheck, CircleX, Minus, Plus, TriangleAlert } from "lucide-react";
import {
  Alert,
  ConfirmDialog,
  Drawer,
  EmptyState,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { AuditTimeline } from "@/components/admin/AuditTimeline";
import { PaymentEmailPanel } from "@/components/admin/PaymentEmailPanel";
import { useLoad } from "@/hooks/useLoad";
import {
  formatDate,
  formatDateTime,
  paymentApi,
  type PaymentCheck,
  type PaymentDetails,
} from "@/lib/adminApi";
import {
  FEE_PER_MEMBER,
  ROUND_2_FEE_PER_MEMBER,
  formatInr,
} from "@/lib/registration/data";
import { roleLabel } from "@/lib/adminLabels";

type Decision = "approve" | "reject" | "request_correction";
const DECISIONS: Record<
  Decision,
  { tab: string; button: string; done: string; tone: "danger" | "primary" }
> = {
  approve: {
    tab: "Verified",
    button: "Mark as Verified",
    done: "verified",
    tone: "primary",
  },
  request_correction: {
    tab: "Correction Required",
    button: "Request Correction",
    done: "sent back for correction",
    tone: "primary",
  },
  reject: {
    tab: "Reject",
    button: "Reject Permanently",
    done: "rejected",
    tone: "danger",
  },
};

/** Everything a reviewer needs to reconcile and decide one payment. */
export function PaymentReview({
  paymentId,
  isAdmin,
  onClose,
  onChanged,
}: {
  paymentId: string;
  /** Admins may also change or reopen a decision. */
  isAdmin: boolean;
  onClose: () => void;
  /** The payment or its email changed: refresh the list behind this panel. */
  onChanged: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const { data, error, loading, reload } = useLoad(
    () => paymentApi.details(paymentId),
    paymentId,
  );
  return (
    <Drawer
      title={data ? data.team.team_name : "Payment"}
      subtitle={
        data ? `${data.team.team_id} · Round ${data.payment.round}` : undefined
      }
      onClose={onClose}
    >
      {error ? <Alert tone="error">{error}</Alert> : null}
      {data ? (
        <div className="space-y-5">
          {message ? <Alert tone="success">{message}</Alert> : null}
          <Review
            // A new status starts with an empty form.
            key={`${data.payment.payment_status}-${data.payment.reviewed_at}`}
            data={data}
            isAdmin={isAdmin}
            onSaved={(text) => {
              setMessage(text ?? null);
              void reload();
              onChanged();
            }}
          />
        </div>
      ) : loading ? (
        <EmptyState>Loading the payment…</EmptyState>
      ) : null}
    </Drawer>
  );
}

function Review({
  data,
  isAdmin,
  onSaved,
}: {
  data: PaymentDetails;
  isAdmin: boolean;
  onSaved: (message?: string) => void;
}) {
  const { payment, team } = data;
  const undecided = ["pending", "under_review"].includes(
    payment.payment_status,
  );
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <Screenshot paymentId={payment.id} available={payment.has_screenshot} />
        <section>
          <Heading>Checks before approval</Heading>
          <ul className="space-y-2.5">
            {data.checks.map((check) => (
              <CheckRow key={check.id} check={check} />
            ))}
          </ul>
        </section>
        <section>
          <Heading>Registered Avengers</Heading>
          <ol className="space-y-2 text-sm">
            {data.members.map((m) => (
              <li key={m.member_number}>
                <span className="font-medium text-white">
                  {m.member_number}. {m.full_name}
                  {m.member_number === 1 ? " (Team Captain)" : ""}
                </span>
                <span className="block text-slate-400">
                  {m.year_of_study}, {m.branch},{" "}
                  {m.college_type === "Other" ? m.college_name : m.college_type}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="space-y-7">
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <Heading className="mb-0">Payment</Heading>
            <StatusBadge status={payment.payment_status} />
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Item label="Expected amount">
              <strong className="text-lg text-white">
                {formatInr(data.expectedAmount)}
              </strong>
              <span className="block text-xs text-slate-400">
                {`₹${payment.round === 2 ? ROUND_2_FEE_PER_MEMBER : FEE_PER_MEMBER} × ${team.member_count} registered Avengers`}
              </span>
            </Item>
            <Item label="Submitted amount">
              <strong className="text-lg text-white">
                {formatInr(Number(payment.amount ?? 0))}
              </strong>
            </Item>
            <Item label="UPI transaction / reference ID" wide>
              <span className="font-mono text-base break-all text-white">
                {payment.transaction_id}
              </span>
            </Item>
            <Item
              label={
                payment.resubmitted_at ? "Corrected by the team" : "Submitted"
              }
            >
              {formatDateTime(payment.submitted_at ?? payment.created_at)}
            </Item>
            <Item label="Transaction date">
              {payment.received_on
                ? formatDate(payment.received_on)
                : "Not known yet. Take it from the bank or UPI record."}
            </Item>
            {payment.reviewed_at ? (
              <Item label="Decided by" wide>
                {payment.reviewed_by_email ?? "Not recorded"}
                {payment.reviewed_by_role
                  ? ` (${roleLabel(payment.reviewed_by_role)})`
                  : ""}
                , {formatDateTime(payment.reviewed_at)}
              </Item>
            ) : payment.verification_started_email ? (
              <Item label="Opened by" wide>
                {payment.verification_started_email},{" "}
                {formatDateTime(payment.verification_started_at)}
              </Item>
            ) : null}
            {payment.received_amount ? (
              <Item label="Confirmed as received" wide>
                {formatInr(Number(payment.received_amount))}, confirmed{" "}
                {formatDateTime(payment.receipt_confirmed_at)}
              </Item>
            ) : null}
            {payment.rejection_reason ? (
              <Item label="Reason for the team" wide>
                {payment.rejection_reason}
              </Item>
            ) : null}
          </dl>
        </section>

        <section>
          <Heading>Team Captain</Heading>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Item label="Name">{team.leader?.full_name ?? "—"}</Item>
            <Item label="Phone">{team.leader?.phone ?? "—"}</Item>
            <Item label="Email" wide>
              {team.leader?.email ?? "—"}
            </Item>
          </dl>
        </section>

        {undecided ? (
          <DecisionForm data={data} isAdmin={isAdmin} onSaved={onSaved} />
        ) : (
          <PaymentEmailPanel
            paymentId={payment.id}
            state={data.email}
            onSent={() => onSaved()}
          />
        )}
        {isAdmin && !undecided ? (
          <AdminOverride data={data} onSaved={onSaved} />
        ) : null}
        <Notes data={data} onSaved={() => onSaved()} />
        <section>
          <Heading>Verification history</Heading>
          <AuditTimeline entries={data.history} />
        </section>
      </div>
    </div>
  );
}

function Heading({
  children,
  className = "mb-3",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h3
      className={`font-display text-base font-semibold text-white ${className}`}
    >
      {children}
    </h3>
  );
}

function Item({
  label,
  wide = false,
  children,
}: {
  label: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-slate-100">{children}</dd>
    </div>
  );
}

function CheckRow({ check }: { check: PaymentCheck }) {
  const [Icon, color, word] =
    check.status === "pass"
      ? [CircleCheck, "text-emerald-300", "Passed"]
      : check.status === "warning"
        ? [TriangleAlert, "text-amber-300", "Warning"]
        : [CircleX, "text-rose-300", "Blocks approval"];
  return (
    <li className="flex items-start gap-2.5 text-sm">
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} aria-label={word} />
      <span>
        <span className="font-medium text-white">{check.label}</span>
        <span className="block text-slate-300">{check.detail}</span>
      </span>
    </li>
  );
}

const ZOOMS = [1, 1.5, 2, 3, 4];

function Screenshot({
  paymentId,
  available,
}: {
  paymentId: string;
  available: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0);
  useEffect(() => {
    if (!available) return;
    let active = true;
    void paymentApi.screenshotUrl(paymentId).then((res) => {
      if (!active) return;
      if (res.ok) setUrl(res.data.url);
      else setError(res.errors[0] ?? "Could not load the screenshot.");
    });
    return () => {
      active = false;
    };
  }, [paymentId, available]);

  if (!available)
    return <EmptyState>The team did not attach a screenshot.</EmptyState>;
  if (error) return <Alert tone="error">{error}</Alert>;
  return (
    <figure>
      <div className="h-80 overflow-auto rounded-xl border border-slate-800 bg-black/40 sm:h-[28rem]">
        {url ? (
          <img
            src={url}
            alt="Payment screenshot sent by the team"
            onError={() => setError("The screenshot could not be displayed.")}
            style={{ width: `${ZOOMS[zoom]! * 100}%` }}
            className={`max-w-none ${zoom === 0 ? "h-full object-contain" : ""}`}
          />
        ) : null}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          aria-label="Zoom out"
          disabled={zoom === 0}
          onClick={() => setZoom(zoom - 1)}
          className={`${secondaryButtonClass} px-2.5`}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="w-12 text-center text-slate-300 tabular-nums">
          {ZOOMS[zoom]! * 100}%
        </span>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={zoom === ZOOMS.length - 1}
          onClick={() => setZoom(zoom + 1)}
          className={`${secondaryButtonClass} px-2.5`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="ml-auto text-emerald-300 underline underline-offset-4"
          >
            Open full size
          </a>
        ) : null}
      </figcaption>
    </figure>
  );
}

/** Admin only: change or reopen a decision, always with a written reason. */
function AdminOverride({
  data,
  onSaved,
}: {
  data: PaymentDetails;
  onSaved: (message?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reopen = async () => {
    setBusy(true);
    const res = await paymentApi.reopen(data.payment.id, why.trim());
    setBusy(false);
    setAsking(false);
    if (res.ok) onSaved(`${data.team.team_id}: the payment is open again.`);
    else setError(res.errors[0] ?? "Could not reopen the payment.");
  };
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={secondaryButtonClass}
      >
        Change this decision
      </button>
    );
  return (
    <section className="space-y-4 rounded-2xl border border-amber-500/30 p-4 sm:p-5">
      <div>
        <Heading className="mb-1">Change this decision</Heading>
        <p className="text-sm text-slate-300">
          The first decision and your reason stay in the history. Teams and
          revenue are counted again at once.
        </p>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div>
        <label htmlFor="override-reason" className={adminLabelClass}>
          Why does the decision change?
        </label>
        <textarea
          id="override-reason"
          rows={2}
          maxLength={500}
          value={why}
          onChange={(e) => setWhy(e.target.value)}
          className={adminInputClass}
        />
      </div>
      {why.trim() ? (
        <>
          <button
            type="button"
            onClick={() => setAsking(true)}
            className={secondaryButtonClass}
          >
            Reopen for verification
          </button>
          <DecisionForm
            data={data}
            isAdmin
            onSaved={onSaved}
            overrideReason={why.trim()}
          />
        </>
      ) : (
        <p className="text-sm text-slate-400">Write the reason to continue.</p>
      )}
      <ConfirmDialog
        open={asking}
        title="Reopen this payment?"
        message={
          data.payment.payment_status === "approved"
            ? "The amount stops counting as verified revenue until it is verified again. A Round 1 team is no longer confirmed."
            : "The payment goes back to the queue without a decision."
        }
        confirmLabel="Reopen"
        busy={busy}
        onConfirm={() => void reopen()}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}

const DECIDED_AS: Record<string, Decision> = {
  approved: "approve",
  rejected: "reject",
  correction_requested: "request_correction",
};

function DecisionForm({
  data,
  isAdmin,
  overrideReason,
  onSaved,
}: {
  data: PaymentDetails;
  /** Only an admin can reject. */
  isAdmin: boolean;
  /** Set when an admin replaces an existing decision. */
  overrideReason?: string;
  onSaved: (message?: string) => void;
}) {
  const options = (Object.keys(DECISIONS) as Decision[]).filter(
    (d) =>
      d !== DECIDED_AS[data.payment.payment_status] &&
      (isAdmin || d !== "reject"),
  );
  const { payment, team, expectedAmount } = data;
  const [decision, setDecision] = useState<Decision>(options[0]!);
  const [amount, setAmount] = useState("");
  const [receivedOn, setReceivedOn] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [reasonCode, setReasonCode] = useState("");
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blocked = data.checks.filter((c) => c.status === "fail");
  const chosen = DECISIONS[decision];
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });

  const problem =
    decision === "approve"
      ? !amount
        ? "Enter the amount you found in the bank or UPI records."
        : Number(amount) !== expectedAmount
          ? `The amount received must be ${formatInr(expectedAmount)}. If less arrived, request a correction.`
          : !receivedOn || receivedOn > today
            ? "Enter the date the money was received."
            : !confirmed
              ? "Confirm that you found the payment in the bank or UPI records."
              : null
      : !reasonCode
        ? "Choose a reason."
        : !reason.trim()
          ? "Explain the reason to the team."
          : null;

  const submit = async () => {
    setBusy(true);
    const res =
      decision === "approve"
        ? await paymentApi.approve(
            payment.id,
            Number(amount),
            receivedOn,
            overrideReason,
          )
        : await paymentApi.decline(
            decision,
            payment.id,
            reason.trim(),
            reasonCode,
            overrideReason,
          );
    setBusy(false);
    setAsking(false);
    if (res.ok) {
      const { email } = res.data;
      onSaved(
        `${team.team_id}: Round ${payment.round} payment ${chosen.done}. ${
          email?.sentTo
            ? `The email was sent to ${email.sentTo}.`
            : email
              ? `The decision is saved, but the team was not emailed. ${email.error ?? ""} Use Try again below.`
              : "The team has not been emailed yet."
        }`,
      );
    } else setError(res.errors[0] ?? "Could not save the decision.");
  };

  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4 sm:p-5">
      <Heading>Decision</Heading>
      <div
        role="tablist"
        aria-label="Decision"
        className="mb-4 grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-slate-950 p-1"
      >
        {options.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={decision === id}
            onClick={() => {
              setDecision(id);
              setError(null);
            }}
            className={`rounded-md px-2 py-2 text-sm font-medium ${decision === id ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-100"}`}
          >
            {DECISIONS[id].tab}
          </button>
        ))}
      </div>

      {error ? (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setError(problem);
          if (!problem) setAsking(true);
        }}
        className="space-y-4"
      >
        {decision === "approve" ? (
          blocked.length > 0 ? (
            <Alert tone="error">
              Approval is blocked: {blocked.map((c) => c.detail).join(". ")}.
            </Alert>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="received-amount" className={adminLabelClass}>
                    Amount received (₹)
                  </label>
                  <input
                    id="received-amount"
                    inputMode="numeric"
                    value={amount}
                    onChange={(e) =>
                      setAmount(e.target.value.replace(/[^\d.]/g, ""))
                    }
                    className={adminInputClass}
                  />
                </div>
                <div>
                  <label htmlFor="received-on" className={adminLabelClass}>
                    Date received
                  </label>
                  <input
                    id="received-on"
                    type="date"
                    max={today}
                    value={receivedOn}
                    onChange={(e) => setReceivedOn(e.target.value)}
                    className={adminInputClass}
                  />
                </div>
              </div>
              <label className="flex items-start gap-3 text-sm text-slate-200">
                <input
                  id="receipt-confirmed"
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-500"
                />
                I found transaction {payment.transaction_id} in the bank or UPI
                records, and this money was received.
              </label>
            </>
          )
        ) : (
          <>
            <div>
              <label htmlFor="reason-code" className={adminLabelClass}>
                Reason
              </label>
              <select
                id="reason-code"
                value={reasonCode}
                onChange={(e) => setReasonCode(e.target.value)}
                className={adminInputClass}
              >
                <option value="">Choose a reason</option>
                {data.reasonCodes.map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="reject-reason" className={adminLabelClass}>
                Message to the team
              </label>
              <textarea
                id="reject-reason"
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="What is wrong, and what should they send?"
                className={adminInputClass}
              />
            </div>
            <p className="text-xs text-slate-400">
              {decision === "request_correction"
                ? "The team gets this message by email at once, with a link to correct its payment. It is also shown to anyone who checks this Team ID on the website, so do not write private details."
                : "Use this only in exceptional cases. The team cannot send its payment again. Saving does not email the team; you can preview and send the email after this step."}
            </p>
          </>
        )}
        {decision === "approve" && blocked.length > 0 ? null : (
          <button
            type="submit"
            className={
              chosen.tone === "danger"
                ? "w-full rounded-lg bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-400"
                : `${primaryButtonClass} w-full py-2.5`
            }
          >
            {chosen.button}
          </button>
        )}
      </form>

      <ConfirmDialog
        open={asking}
        title={`${chosen.button}?`}
        message={
          decision === "approve"
            ? `${team.team_name} (${team.team_id}), Round ${payment.round}: ${formatInr(expectedAmount)} will be counted as verified revenue${payment.round === 1 ? " and the team will be confirmed" : ""}. The team gets an email now. Only an admin can change this later.`
            : `${team.team_name} (${team.team_id}), Round ${payment.round}. ${
                decision === "reject"
                  ? "This is final: the team cannot send its payment again. For a mistake the team can fix, request a correction instead."
                  : "The team gets an email now and can correct its payment. It keeps its Team ID and registration."
              }`
        }
        confirmLabel="Yes, continue"
        tone={chosen.tone}
        busy={busy}
        onConfirm={() => void submit()}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}

function Notes({
  data,
  onSaved,
}: {
  data: PaymentDetails;
  onSaved: () => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    const res = await paymentApi.addNote(data.payment.id, note.trim());
    setBusy(false);
    setError(res.ok ? null : (res.errors[0] ?? "Could not save the note."));
    if (res.ok) {
      setNote("");
      onSaved();
    }
  };
  return (
    <section>
      <Heading>Internal note</Heading>
      <textarea
        id="payment-note"
        aria-label="Internal note"
        rows={2}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Only admins and Payment Verifiers see this."
        className={adminInputClass}
      />
      {error ? <p className="mt-1 text-sm text-rose-300">{error}</p> : null}
      <button
        type="button"
        onClick={() => void save()}
        disabled={busy || !note.trim()}
        className={`${secondaryButtonClass} mt-2`}
      >
        {busy ? "Saving…" : "Add note"}
      </button>
    </section>
  );
}
