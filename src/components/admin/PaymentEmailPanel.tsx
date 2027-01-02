import { useState } from "react";
import { Mail, Send } from "lucide-react";
import {
  Alert,
  EmptyState,
  StatusBadge,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import {
  formatDateTime,
  paymentApi,
  type EmailState,
  type PaymentEmail,
} from "@/lib/adminApi";
import { emailTypeLabel } from "@/lib/adminLabels";

const BUTTONS: Record<string, string> = {
  payment_approved: "Send Payment Verified Email",
  payment_rejected: "Send Payment Rejected Email",
  payment_correction_requested: "Send Correction Required Email",
};

/**
 * The email about one decision. "Verified" and "Correction" are emailed with the
 * decision; here a reviewer sends a failed one again, resends it, or sends the
 * email about a rejection after seeing the preview.
 */
export function PaymentEmailPanel({
  paymentId,
  state,
  onSent,
}: {
  paymentId: string;
  state: EmailState;
  onSent: () => void;
}) {
  const [preview, setPreview] = useState<PaymentEmail | null>(null);
  const [busy, setBusy] = useState<"preview" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  if (!state.type) return null;
  const sent = state.status === "sent";

  const open = async () => {
    setBusy("preview");
    setError(null);
    setSentTo(null);
    const res = await paymentApi.emailPreview(paymentId);
    setBusy(null);
    if (res.ok) setPreview(res.data.email);
    else setError(res.errors[0] ?? "Could not load the preview.");
  };
  const send = async () => {
    if (!preview) return;
    setBusy("send");
    setError(null);
    const res = await paymentApi.sendEmail(paymentId, preview, sent);
    setBusy(null);
    if (res.ok) {
      setSentTo(preview.recipient);
      setPreview(null);
    } else setError(res.errors[0] ?? "The email was not sent.");
    // A failure is recorded too, so the status changes either way.
    onSent();
  };

  return (
    <section
      aria-label="Email to the team"
      className="rounded-2xl border border-slate-700 bg-slate-900 p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-white">
          Email to the team
        </h3>
        <StatusBadge status={state.status} />
      </div>
      <div className="space-y-4 text-sm text-slate-300">
        {sentTo ? <Alert tone="success">Email sent to {sentTo}.</Alert> : null}
        {error ? <Alert tone="error">{error}</Alert> : null}
        {sent ? (
          <p>
            {emailTypeLabel(state.type)} email sent to{" "}
            <strong className="break-all text-white">{state.recipient}</strong>{" "}
            on {formatDateTime(state.sentAt)}
            {state.sentBy ? ` by ${state.sentBy}` : ""}.
            {state.count > 1 ? ` Sent ${state.count} times.` : ""}
          </p>
        ) : state.status === "failed" ? (
          <p>
            The last attempt failed{state.error ? `: ${state.error}` : "."} The
            team has not received this email.
          </p>
        ) : state.status === "sending" ? (
          <p>
            This email is being sent. If it stays like this for two minutes, try
            again.
          </p>
        ) : (
          <p>
            The team has not been told about this decision yet. Send the email
            here.
          </p>
        )}

        {preview ? (
          <div className="space-y-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="text-slate-400">To</dt>
              <dd className="font-semibold break-all text-white">
                {preview.recipientName} &lt;{preview.recipient}&gt;
              </dd>
              <dt className="text-slate-400">Subject</dt>
              <dd className="text-white">{preview.subject}</dd>
            </dl>
            {preview.type === "payment_correction_requested" ? (
              <p className="text-xs text-slate-400">
                The team&apos;s email has its own private correction link, which
                this preview does not show.
              </p>
            ) : null}
            <iframe
              title="Email preview"
              srcDoc={preview.html}
              sandbox=""
              className="h-96 w-full rounded-xl border border-slate-700 bg-slate-950"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void send()}
                disabled={busy !== null}
                className={primaryButtonClass}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {busy === "send"
                  ? "Sending…"
                  : sent
                    ? "Resend Email"
                    : "Send Email"}
              </button>
              <button
                type="button"
                onClick={() => setPreview(null)}
                disabled={busy === "send"}
                className={secondaryButtonClass}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : busy === "preview" ? (
          <EmptyState>Loading the preview…</EmptyState>
        ) : (
          <button
            type="button"
            onClick={() => void open()}
            className={sent ? secondaryButtonClass : primaryButtonClass}
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            {sent
              ? "Resend…"
              : state.status === "failed"
                ? "Try again"
                : BUTTONS[state.type]}
          </button>
        )}
      </div>
    </section>
  );
}
