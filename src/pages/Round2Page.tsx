import { useState, type FormEvent } from "react";
import { siteConfig } from "@/config/site";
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
  ROUND_2_TEAM_FEE,
  formatInr,
  isValidEmail,
  isValidTransactionId,
  type ErrorMap,
  type PaymentStatus,
} from "@/lib/registration/data";

const buttonClass =
  "cta-energy inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-3 text-sm font-bold tracking-wide text-emerald-950 uppercase disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

/**
 * Round 2 payment for shortlisted teams: find the team by Team ID and leader
 * email, then submit the fixed team fee. The server checks the shortlist and
 * sets the amount.
 */
export function Round2Page() {
  const [teamId, setTeamId] = useState("");
  const [email, setEmail] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [team, setTeam] = useState<RegistrationLookup | null>(null);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await getRegistration(teamId.trim(), email.trim());
    if (res.ok) setTeam(res.data);
    else setFailure(res.errors[0] ?? "Could not find this team.");
  };

  const handleLookup = async (event: FormEvent) => {
    event.preventDefault();
    const e: ErrorMap = {};
    if (!teamId.trim()) e.teamId = "Enter your Team ID.";
    if (!isValidEmail(email)) e.email = "Enter the team leader's email.";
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
      e.transactionId = "Enter a valid transaction ID or UTR number.";
    if (!screenshot) e.screenshot = "Upload your payment screenshot.";
    setErrors(e);
    setFailure(null);
    if (!screenshot || Object.keys(e).length > 0) return;
    setBusy(true);
    const res = await submitRound2Payment({
      round,
      teamId: teamId.trim(),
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
      await load();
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
  const payment = (round === 1 ? team?.payment : team?.round2Payment) ?? null;
  const canPay =
    round === 1 ||
    (team?.team.shortlisted &&
      (!payment || needsResend(payment.paymentStatus)));
  const fee =
    round === 1 && team
      ? FEE_PER_MEMBER * team.team.teamSize
      : ROUND_2_TEAM_FEE;

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-5 pt-8 pb-20 sm:px-8 sm:pt-10">
      <h1 className="font-display text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-white sm:text-5xl">
        Round 2 Payment
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-sage-bright/90">
        For teams shortlisted after Round 1. The fee is{" "}
        <strong className="font-semibold text-white">
          {formatInr(ROUND_2_TEAM_FEE)} per team
        </strong>
        , whatever your team size.
      </p>

      <div className="register-glass mt-7 rounded-3xl p-5 sm:p-8">
        {failure ? <FormAlert>{failure}</FormAlert> : null}

        {!team ? (
          <form
            onSubmit={(e) => void handleLookup(e)}
            noValidate
            className="space-y-5"
          >
            <TextField
              id="round2-team-id"
              label="Team ID"
              value={teamId}
              onChange={setTeamId}
              error={errors.teamId}
              placeholder="UDB27-T-1001"
              required
            />
            <TextField
              id="round2-email"
              label="Team Leader Email"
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
              {!team.team.shortlisted && round === 2 ? (
                <p className="mt-5 text-base leading-relaxed text-sage-bright/90">
                  This team is not on the Round 2 shortlist. Teams are
                  shortlisted after the Round 1 PPT evaluation.
                </p>
              ) : null}
              {payment ? (
                <p className="mt-5 text-base leading-relaxed text-sage-bright">
                  Round {round} payment of {formatInr(Number(payment.amount))} (
                  {payment.transactionId}):{" "}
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
                  <PaymentQr />
                  <p className="text-base text-sage-bright/90">
                    Amount to pay
                    <span
                      data-testid="round2-total"
                      className="block font-display text-4xl font-bold text-emerald-100"
                    >
                      {formatInr(fee)}
                    </span>
                    {round === 1
                      ? `₹${FEE_PER_MEMBER} × ${team.team.teamSize} Avengers`
                      : "Fixed fee per team"}
                  </p>
                </div>
                <TextField
                  id="transactionId"
                  label="Transaction ID / UTR Number"
                  value={transactionId}
                  onChange={setTransactionId}
                  error={errors.transactionId}
                  placeholder="Enter the UPI / bank transaction ID or UTR"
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
