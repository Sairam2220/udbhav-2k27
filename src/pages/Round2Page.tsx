import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { siteConfig } from "@/config/site";
import { useLoad } from "@/hooks/useLoad";
import { publicContentApi } from "@/lib/adminApi";
import { FormAlert } from "@/components/registration/FormAlert";
import { TextField } from "@/components/registration/FormField";
import {
  PaymentQr,
  ScreenshotField,
  checkScreenshot,
} from "@/components/registration/PaymentFields";
import {
  fileToBase64,
  getRegistration,
  submitRound2Payment,
  type RegistrationLookup,
} from "@/lib/registration/api";
import {
  FEE_PER_MEMBER,
  PAYMENT_STATUS_LABELS,
  ROUND_2_FEE_PER_MEMBER,
  formatInr,
  isValidEmail,
  isValidTransactionId,
  type ErrorMap,
  type PaymentStatus,
} from "@/lib/registration/data";

const buttonClass =
  "cta-energy inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-3 text-sm font-bold tracking-wide text-emerald-950 uppercase disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

/**
 * A team finds itself by Team ID and Team Captain email, sees its payment status
 * and corrects a Round 1 payment. While an admin keeps Round 2 payments open, a
 * selected team also pays the Round 2 fee here; the server sets the amount.
 * A team that lost its Team ID finds it with its transaction ID (?find=utr).
 */
export function Round2Page() {
  // Nothing about Round 2 payments is shown until an admin opens them.
  const { data: status } = useLoad(publicContentApi.round2Status);
  const round2Shown = status?.open === true;
  const [teamId, setTeamId] = useState("");
  const [params, setParams] = useSearchParams();
  const byUtr = params.get("find") === "utr";
  const [paidUtr, setPaidUtr] = useState("");
  const [email, setEmail] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [team, setTeam] = useState<RegistrationLookup | null>(null);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (knownId?: string) => {
    const res = await getRegistration(
      byUtr && !knownId
        ? { transactionId: paidUtr }
        : { teamId: knownId ?? teamId.trim() },
      email.trim(),
    );
    if (res.ok) setTeam(res.data);
    else setFailure(res.errors[0] ?? "Could not find this team.");
  };

  const handleLookup = async (event: FormEvent) => {
    event.preventDefault();
    const e: ErrorMap = {};
    if (byUtr) {
      if (!isValidTransactionId(paidUtr))
        e.paidUtr = "Enter the UTR of your payment.";
    } else if (!teamId.trim()) e.teamId = "Enter your Team ID.";
    if (!isValidEmail(email)) e.email = "Enter the Team Captain's email.";
    setErrors(e);
    setFailure(null);
    if (Object.keys(e).length > 0) return;
    setBusy(true);
    await load();
    setBusy(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const e: ErrorMap = {};
    if (!isValidTransactionId(transactionId))
      e.transactionId = "Enter the UTR of your payment (12 digits for UPI).";
    if (!screenshot) e.screenshot = "Upload your payment screenshot.";
    setErrors(e);
    setFailure(null);
    if (!team || !screenshot || Object.keys(e).length > 0) return;
    setBusy(true);
    const res = await submitRound2Payment({
      round,
      teamId: team.team.teamId,
      email: email.trim(),
      payment: {
        transactionId: transactionId.trim(),
        screenshotBase64: await fileToBase64(screenshot),
        screenshotMime: screenshot.type,
      },
    });
    if (res.ok) {
      setTransactionId("");
      setScreenshot(null);
      await load(team.team.teamId);
    } else {
      setFailure(res.errors[0] ?? "Could not submit the payment.");
    }
    setBusy(false);
  };

  const handleFile = (file: File | null) => {
    const problem = file ? checkScreenshot(file) : null;
    setErrors((e) => ({ ...e, screenshot: problem ?? "" }));
    setScreenshot(problem ? null : file);
  };

  const needsResend = (status: string | undefined) =>
    status === "rejected" || status === "correction_requested";
  // A Round 1 payment the organisers sent back is fixed first, on this page.
  const round = needsResend(team?.payment?.paymentStatus) ? 1 : 2;
  const payment =
    (round === 1 || !round2Shown ? team?.payment : team?.round2Payment) ?? null;
  const paymentRound = round === 1 || !round2Shown ? 1 : 2;
  const isConfirmed = team?.team.registrationStatus === "confirmed";
  const canPay =
    round === 1 ||
    (team?.team.round2Open && (!payment || needsResend(payment.paymentStatus)));
  const round2 = round2Shown && !byUtr;
  const perMember = round === 1 ? FEE_PER_MEMBER : ROUND_2_FEE_PER_MEMBER;
  const fee = perMember * (team?.team.teamSize ?? 0);

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-5 pt-8 pb-20 sm:px-8 sm:pt-10">
      <h1 className="font-display text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-white sm:text-5xl">
        {round2 ? "Round 2 Payment" : "Find Your Team"}
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-sage-bright/90">
        {!round2 ? (
          "See your Team ID and payment status."
        ) : (
          <>
            For teams shortlisted after Round 1. The fee is{" "}
            <strong className="font-semibold text-white">
              {formatInr(ROUND_2_FEE_PER_MEMBER)} per Avenger
            </strong>
            .
          </>
        )}
      </p>

      <div className="register-glass mt-7 rounded-3xl p-5 sm:p-8">
        {failure ? <FormAlert>{failure}</FormAlert> : null}

        {!team ? (
          <form
            onSubmit={(e) => void handleLookup(e)}
            noValidate
            className="space-y-5"
          >
            {byUtr ? (
              <TextField
                id="paid-utr"
                label="Transaction ID / UTR of your payment"
                value={paidUtr}
                onChange={setPaidUtr}
                error={errors.paidUtr}
                required
              />
            ) : (
              <TextField
                id="round2-team-id"
                label="Team ID"
                value={teamId}
                onChange={setTeamId}
                error={errors.teamId}
                placeholder="UDB27-T-1001"
                required
              />
            )}
            <TextField
              id="round2-email"
              label="Team Captain Email"
              type="email"
              value={email}
              onChange={setEmail}
              error={errors.email}
              placeholder="The email used at registration"
              required
            />
            <button type="submit" disabled={busy} className={buttonClass}>
              {busy ? "Checking…" : "Find My Team"}
            </button>
            <button
              type="button"
              onClick={() => {
                setErrors({});
                setFailure(null);
                setParams(byUtr ? {} : { find: "utr" }, { replace: true });
              }}
              className="block py-1 text-sm text-sage-bright underline underline-offset-4 hover:text-white"
            >
              {byUtr ? "I know my Team ID" : "Lost your Team ID?"}
            </button>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  {team.team.teamName}
                </h2>
                <p className="mt-1 font-mono text-sm text-emerald-300">
                  {team.team.teamId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTeam(null);
                  setFailure(null);
                }}
                className="py-1 text-sm text-sage-bright underline underline-offset-4 hover:text-white"
              >
                Change team
              </button>
            </div>

            <div role="status">
              {round === 2 && !isConfirmed ? (
                <p className="mt-5 text-base leading-relaxed text-sage-bright/90">
                  Your Round 1 payment is not verified yet. Your registration is
                  confirmed after the organisers verify it.
                </p>
              ) : round2Shown && !team.team.round2Open && !payment ? (
                <p className="mt-5 text-base leading-relaxed text-sage-bright/90">
                  This team is not on the Round 2 shortlist. Teams are
                  shortlisted after the Round 1 PPT evaluation.
                </p>
              ) : null}
              {payment ? (
                <p className="mt-5 text-base leading-relaxed text-sage-bright">
                  Round {paymentRound} payment of{" "}
                  {formatInr(Number(payment.amount))} ({payment.transactionId}):{" "}
                  <strong className="font-semibold text-white">
                    {PAYMENT_STATUS_LABELS[
                      payment.paymentStatus as PaymentStatus
                    ] ?? payment.paymentStatus}
                  </strong>
                </p>
              ) : null}
              {needsResend(payment?.paymentStatus) ? (
                <p className="mt-2 text-base leading-relaxed text-rose-200">
                  {payment?.rejectionReason
                    ? `Reason: ${payment.rejectionReason}. `
                    : ""}
                  Submit your payment details again below.
                </p>
              ) : null}
            </div>

            {canPay ? (
              <form
                onSubmit={(e) => void handleSubmit(e)}
                noValidate
                className="mt-6 space-y-5"
              >
                <div className="flex flex-wrap items-center gap-6">
                  <PaymentQr
                    round={round}
                    amount={fee}
                    reference={team.team.teamId}
                    payee={team.round2Payee}
                  />
                  <p className="text-base text-sage-bright/90">
                    Amount to pay
                    <span
                      data-testid="round2-total"
                      className="block font-display text-4xl font-bold text-emerald-100"
                    >
                      {formatInr(fee)}
                    </span>
                    {`₹${perMember} × ${team.team.teamSize} Avengers`}
                  </p>
                </div>
                <TextField
                  id="transactionId"
                  label="Transaction ID / UTR Number"
                  value={transactionId}
                  onChange={setTransactionId}
                  error={errors.transactionId}
                  placeholder="Enter the UTR of your payment"
                  required
                />
                <ScreenshotField
                  file={screenshot}
                  error={errors.screenshot}
                  onFile={handleFile}
                />
                <button type="submit" disabled={busy} className={buttonClass}>
                  {busy ? "Submitting…" : `Submit Round ${round} Payment`}
                </button>
              </form>
            ) : null}
          </>
        )}
      </div>

      <p className="mt-6 text-sm text-sage-bright/90">
        Need help? Write to{" "}
        <a
          href={`mailto:${siteConfig.contact.email}`}
          className="font-medium text-emerald-300 underline underline-offset-4"
        >
          {siteConfig.contact.email}
        </a>
        .
      </p>
    </div>
  );
}
