import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { CircleCheck } from "lucide-react";
import {
  CorrectionPhones,
  CorrectionReason,
} from "@/components/registration/CorrectionNotice";
import { FormAlert } from "@/components/registration/FormAlert";
import { TextField } from "@/components/registration/FormField";
import {
  PaymentQr,
  ScreenshotField,
  checkScreenshot,
} from "@/components/registration/PaymentFields";
import { TeamIdCard } from "@/components/registration/TeamIdCard";
import { ROUTES } from "@/constants/routes";
import {
  fileToBase64,
  getRegistration,
  submitRound2Payment,
  type RegistrationLookup,
  type TeamAccess,
} from "@/lib/registration/api";
import {
  PAYMENT_STATUS_LABELS,
  formatInr,
  isValidEmail,
  isValidTransactionId,
  type ErrorMap,
  type PaymentStatus,
} from "@/lib/registration/data";

const buttonClass =
  "cta-energy inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-3.5 text-base font-bold text-emerald-950 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * A team corrects a payment that the organisers sent back. It opens the private
 * link of its email (#token), or gives its Team ID and Team Captain email. The same
 * registration and payment are updated. A team that lost its Team ID finds it
 * here with its transaction ID (?find=utr).
 */
export function CorrectPaymentPage() {
  const token = useLocation().hash.slice(1);
  const [params, setParams] = useSearchParams();
  const byUtr = params.get("find") === "utr";
  const [teamId, setTeamId] = useState(params.get("team") ?? "");
  const [paidUtr, setPaidUtr] = useState("");
  const [email, setEmail] = useState("");
  const [access, setAccess] = useState<TeamAccess | null>(null);
  const [team, setTeam] = useState<RegistrationLookup | null>(null);
  const [transactionId, setTransactionId] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(Boolean(token));
  const [sent, setSent] = useState(false);

  const open = useCallback(async (key: TeamAccess) => {
    setBusy(true);
    setFailure(null);
    const res = await getRegistration(key);
    setBusy(false);
    if (!res.ok)
      return setFailure(res.errors[0] ?? "Could not find this team.");
    const sentBack = correctable(res.data);
    setAccess(key);
    setTeam(res.data);
    setTransactionId(sentBack?.payment.transactionId ?? "");
  }, []);
  useEffect(() => {
    if (token) void open({ correctionToken: token });
  }, [token, open]);

  const lookup = (event: FormEvent) => {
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
    void open({
      ...(byUtr ? { transactionId: paidUtr } : { teamId: teamId.trim() }),
      email: email.trim(),
    });
  };

  const correction = team && correctable(team);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!team || !access || !correction) return;
    const e: ErrorMap = {};
    if (!isValidTransactionId(transactionId))
      e.transactionId = "Enter the UTR of your payment (12 digits for UPI).";
    else if (
      !screenshot &&
      transactionId.replace(/\s/g, "").toUpperCase() ===
        correction.payment.transactionId.replace(/\s/g, "").toUpperCase()
    )
      e.screenshot =
        "Nothing has changed yet. Change the transaction ID or upload a new screenshot.";
    setErrors(e);
    setFailure(null);
    if (Object.keys(e).length > 0) return;
    setBusy(true);
    const res = await submitRound2Payment({
      round: correction.round,
      ...("correctionToken" in access
        ? access
        : { teamId: team.team.teamId, email: access.email }),
      payment: {
        transactionId: transactionId.trim(),
        ...(screenshot
          ? {
              screenshotBase64: await fileToBase64(screenshot),
              screenshotMime: screenshot.type,
            }
          : {}),
      },
    });
    setBusy(false);
    if (res.ok) {
      setSent(true);
      window.scrollTo({ top: 0 });
    } else setFailure(res.errors[0] ?? "Could not send the correction.");
  };

  const startOver = () => {
    setTeam(null);
    setAccess(null);
    setFailure(null);
    setErrors({});
    setScreenshot(null);
  };

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-5 pt-8 pb-20 sm:px-8 sm:pt-10">
      <h1 className="font-display text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-white sm:text-5xl">
        {byUtr ? "Find Your Team" : "Correct Your Payment"}
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-sage-bright/90">
        {byUtr
          ? "See your Team ID and payment status."
          : "Correct the payment the organisers sent back. You do not need to register again, and your Team ID stays the same."}
      </p>

      <div className="register-glass mt-7 rounded-3xl p-5 sm:p-8">
        {failure ? <FormAlert>{failure}</FormAlert> : null}

        {!team ? (
          busy && token ? (
            <p role="status" className="text-base text-sage-bright">
              Opening your correction…
            </p>
          ) : (
            <form onSubmit={lookup} noValidate className="space-y-5">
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
                  id="correct-team-id"
                  label="Team ID"
                  value={teamId}
                  onChange={setTeamId}
                  error={errors.teamId}
                  placeholder="UDB27-T-1000"
                  required
                />
              )}
              <TextField
                id="correct-email"
                label="Team Captain Email"
                type="email"
                value={email}
                onChange={setEmail}
                error={errors.email}
                placeholder="The email used at registration"
                required
              />
              <button type="submit" disabled={busy} className={buttonClass}>
                {busy ? "Checking…" : "Continue"}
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
          )
        ) : sent ? (
          <div className="space-y-5">
            <div role="status" className="flex items-start gap-3">
              <CircleCheck
                className="mt-0.5 h-7 w-7 shrink-0 text-emerald-300"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Your correction was sent
                </h2>
                <p className="mt-1.5 text-base leading-relaxed text-sage-bright">
                  Your payment is under review again. Our organisers will check
                  it and update your payment status.
                </p>
              </div>
            </div>
            <TeamIdCard teamId={team.team.teamId} teamName={team.team.teamName}>
              Your Team ID has not changed. Use it to check your payment status.
            </TeamIdCard>
            <Link to={ROUTES.PAYMENT_STATUS} className={buttonClass}>
              Know Your Payment Status
            </Link>
          </div>
        ) : correction ? (
          <form
            onSubmit={(e) => void submit(e)}
            noValidate
            className="space-y-6"
          >
            <TeamHeading team={team} onChange={startOver} />
            <CorrectionReason reason={correction.payment.rejectionReason} />
            <TextField
              id="transactionId"
              label="Transaction ID / UTR Number"
              value={transactionId}
              onChange={setTransactionId}
              error={errors.transactionId}
              required
            />
            <ScreenshotField
              file={screenshot}
              error={errors.screenshot}
              label="New Payment Screenshot"
              required={false}
              onFile={(file) => {
                const problem = file ? checkScreenshot(file) : null;
                setErrors((e) => ({ ...e, screenshot: problem ?? "" }));
                setScreenshot(problem ? null : file);
              }}
            />
            <p className="-mt-3 text-sm text-sage-bright/90">
              Upload a new screenshot if the reason above asks for one.
              Otherwise we keep the screenshot you already sent.
            </p>
            <details className="rounded-xl border border-emerald-400/25 px-4 py-3">
              <summary className="cursor-pointer text-sm font-semibold text-emerald-200">
                Do you need to pay again?
              </summary>
              <p className="my-3 text-sm leading-relaxed text-sage-bright">
                Pay only if the reason above asks you to. The fee of your team
                is {formatInr(Number(correction.payment.amount))}.
              </p>
              <PaymentQr
                round={correction.round}
                amount={Number(correction.payment.amount)}
                reference={team.team.teamId}
                payee={team.round2Payee}
              />
            </details>
            <button type="submit" disabled={busy} className={buttonClass}>
              {busy ? "Sending…" : "Resubmit Payment"}
            </button>
            <CorrectionPhones phones={team.correctionPhones ?? []} />
          </form>
        ) : (
          <div className="space-y-4">
            <TeamHeading team={team} onChange={startOver} />
            <p role="status" className="text-base text-sage-bright">
              Payment:{" "}
              <strong className="font-semibold text-white">
                {PAYMENT_STATUS_LABELS[
                  team.payment?.paymentStatus as PaymentStatus
                ] ?? "Not found"}
              </strong>
              .{" "}
              {team.payment?.paymentStatus === "rejected"
                ? "Please contact the organisers."
                : "No correction is needed."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/** The payment the organisers sent back: Round 1 first. */
function correctable(team: RegistrationLookup) {
  for (const [round, payment] of [
    [1, team.payment],
    [2, team.round2Payment],
  ] as const)
    if (payment?.paymentStatus === "correction_requested")
      return { round, payment };
  return null;
}

function TeamHeading({
  team,
  onChange,
}: {
  team: RegistrationLookup;
  onChange: () => void;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-bold break-words text-white">
          {team.team.teamName}
        </h2>
        <p className="mt-1 font-mono text-lg font-semibold text-emerald-300">
          {team.team.teamId}
        </p>
      </div>
      <button
        type="button"
        onClick={onChange}
        className="py-1 text-sm text-sage-bright underline underline-offset-4 hover:text-white"
      >
        Change team
      </button>
    </div>
  );
}
