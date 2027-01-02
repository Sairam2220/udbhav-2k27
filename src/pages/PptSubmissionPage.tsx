import { useRef, useState, type FormEvent } from "react";
import { FileUp } from "lucide-react";
import { FormAlert } from "@/components/registration/FormAlert";
import { FieldShell, TextField } from "@/components/registration/FormField";
import { ActionLink } from "@/components/ui/ActionLink";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PaymentStateNote } from "@/components/ui/PaymentStateNote";
import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { findDomain } from "@/data/heroDomains";
import { useLoad } from "@/hooks/useLoad";
import { formatBytes } from "@/lib/adminApi";
import {
  TEAM_ID_ERROR,
  checkPptEligibility,
  formatIst,
  getPptWindow,
  isTeamId,
  submitPpt,
  type PptEligibility,
} from "@/lib/pptSubmission";

const buttonClass =
  "cta-energy inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-3 text-sm font-bold tracking-wide text-emerald-950 uppercase disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

/**
 * A team with a verified Round 1 payment sends its PPT here. The server closes
 * this page while an admin hides it and checks everything again on submission.
 */
export function PptSubmissionPage() {
  const { data, error, loading } = useLoad(getPptWindow);
  const [teamId, setTeamId] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [team, setTeam] = useState<PptEligibility | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  /** State changes too late to stop the second of two quick clicks. */
  const sending = useRef(false);

  const check = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    const wrongId = isTeamId(teamId) ? null : TEAM_ID_ERROR;
    const wrongEmail = /^\S+@\S+\.\S+$/.test(email.trim())
      ? null
      : "Enter the Team Captain's email.";
    setFieldError(wrongId);
    setEmailError(wrongEmail);
    if (wrongId || wrongEmail) return;
    setBusy(true);
    const res = await checkPptEligibility(teamId, email);
    setBusy(false);
    if (res.ok) setTeam(res.data);
    else setFailure(res.errors[0] ?? "Could not check your team. Try again.");
  };

  const choose = (next: File | null) => {
    setFailure(null);
    const problem = !next
      ? null
      : !/\.pptx?$/i.test(next.name)
        ? "Choose a .ppt or .pptx file."
        : next.size > (team?.maxBytes ?? 0)
          ? `This file is ${formatBytes(next.size)}. The limit is 25 MB.`
          : next.size === 0
            ? "This file is empty."
            : null;
    setFieldError(problem);
    setFile(problem ? null : next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current || !team) return;
    if (!file) return setFieldError("Choose your PPT file.");
    sending.current = true;
    setFailure(null);
    setProgress(0);
    const res = await submitPpt(team.teamId, email, file, setProgress);
    sending.current = false;
    setProgress(null);
    if (res.ok) {
      setSent(true);
      setFile(null);
      setTeam({ ...team, submittedAt: res.data.submittedAt, canSubmit: false });
    } else setFailure(res.errors[0] ?? "Your PPT was not submitted.");
  };

  const reset = () => {
    setTeam(null);
    setEmail("");
    setFile(null);
    setFieldError(null);
    setFailure(null);
    setSent(false);
  };

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-5 pt-14 pb-20 sm:px-8 sm:pt-20">
      <Breadcrumbs
        items={[
          { label: "Home", to: ROUTES.HOME },
          { label: "PPT Submission" },
        ]}
      />
      <h1 className="font-display text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-white sm:text-5xl">
        PPT Submission
      </h1>

      {!data ? (
        <div className="surface-card mt-8 rounded-2xl px-6 py-12 text-center">
          {error ? (
            <>
              <h2 className="font-display text-2xl font-semibold text-white">
                PPT submission is not available
              </h2>
              <p className="mx-auto mt-3 mb-7 max-w-md text-sage-muted">
                It is not open to teams right now. Please check back later.
              </p>
              <ActionLink
                to={ROUTES.HOME}
                label="Back to Home"
                variant="outline"
              />
            </>
          ) : (
            <p role="status" className="text-sage-muted">
              {loading ? "Loading…" : ""}
            </p>
          )}
        </div>
      ) : (
        <>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-sage-bright/90">
            For teams with a verified Round 1 payment.
            {data.deadline ? (
              <>
                {" "}
                {data.open ? "Submit" : "The deadline was"}
                {data.open ? " before " : " "}
                <strong className="font-semibold text-white">
                  {formatIst(data.deadline)}
                </strong>
                .
              </>
            ) : null}
          </p>
          {data.closedReason ? (
            <p
              role="status"
              className="mt-5 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100"
            >
              {data.closedReason} You can still check your team below.
            </p>
          ) : null}

          <div className="register-glass mt-7 rounded-3xl p-5 sm:p-8">
            {failure ? <FormAlert>{failure}</FormAlert> : null}
            {!team ? (
              <form
                onSubmit={(e) => void check(e)}
                noValidate
                className="space-y-5"
              >
                <TextField
                  id="ppt-team-id"
                  label="Team ID"
                  value={teamId}
                  onChange={setTeamId}
                  error={fieldError ?? undefined}
                  placeholder="UDB27-T-1001"
                  autoComplete="off"
                  maxLength={24}
                  required
                />
                <TextField
                  id="ppt-email"
                  label="Team Captain's email"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  error={emailError ?? undefined}
                  hint="The email Avenger 1 used to register"
                  autoComplete="email"
                  required
                />
                <button type="submit" disabled={busy} className={buttonClass}>
                  {busy ? "Checking…" : "Continue"}
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => void submit(e)}
                noValidate
                className="space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <PaymentStateNote
                    status={team.paymentStatus}
                    message={team.message}
                  />
                  <button
                    type="button"
                    disabled={progress !== null}
                    onClick={reset}
                    className="shrink-0 py-0.5 text-sm text-sage-bright underline underline-offset-4 hover:text-white disabled:opacity-50"
                  >
                    Change team
                  </button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ReadOnly id="ppt-id" label="Team ID" value={team.teamId} />
                  <ReadOnly
                    id="ppt-domain"
                    label="Domain"
                    value={findDomain(team.domainId)?.name ?? team.domainId}
                  />
                  <ReadOnly
                    id="ppt-team-name"
                    label="Team Name"
                    value={team.teamName}
                    className="sm:col-span-2"
                  />
                </div>

                {team.submittedAt ? (
                  <p
                    role="status"
                    className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100"
                  >
                    {sent
                      ? "Your PPT was submitted successfully."
                      : "Your PPT has been received."}{" "}
                    Submitted {formatIst(team.submittedAt)}.
                    {!sent && team.canSubmit
                      ? " You can replace it with a new file."
                      : ""}
                  </p>
                ) : null}

                {team.canSubmit ? (
                  <>
                    <FieldShell
                      label="PPT File"
                      htmlFor="ppt-upload"
                      error={fieldError ?? undefined}
                      hint=".ppt or .pptx, up to 25 MB, without a password or macros"
                      required
                    >
                      <label
                        htmlFor="ppt-upload"
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-emerald-400/35 bg-[#052419]/80 px-4 py-4 text-sm text-sage-bright hover:border-emerald-300/70 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-400/60 ${progress !== null ? "pointer-events-none opacity-60" : ""}`}
                      >
                        <FileUp
                          className="h-6 w-6 shrink-0 text-emerald-300"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 break-words">
                          {file
                            ? `${file.name} (${formatBytes(file.size)})`
                            : "Choose your PPT file"}
                        </span>
                        <input
                          id="ppt-upload"
                          type="file"
                          accept=".ppt,.pptx"
                          disabled={progress !== null}
                          className="sr-only"
                          onChange={(e) => {
                            choose(e.target.files?.[0] ?? null);
                            // Lets the same file be chosen again.
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </FieldShell>
                    {progress !== null ? (
                      <div>
                        <div
                          role="progressbar"
                          aria-label="Upload progress"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={progress}
                          className="h-2 overflow-hidden rounded-full bg-emerald-950"
                        >
                          <div
                            className="h-full rounded-full bg-emerald-400 transition-[width]"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <p
                          role="status"
                          className="mt-2 text-sm text-sage-muted"
                        >
                          {progress < 100
                            ? `Uploading ${progress}%`
                            : "Uploaded. Checking and saving your PPT…"}
                        </p>
                      </div>
                    ) : null}
                    <button
                      type="submit"
                      disabled={progress !== null}
                      className={buttonClass}
                    >
                      {progress !== null
                        ? "Submitting…"
                        : team.submittedAt
                          ? "Replace PPT"
                          : "Submit PPT"}
                    </button>
                  </>
                ) : null}
              </form>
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
        </>
      )}
    </div>
  );
}

function ReadOnly({
  id,
  label,
  value,
  className,
}: {
  id: string;
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <FieldShell label={label} htmlFor={id} className={className}>
      <input
        id={id}
        value={value}
        readOnly
        className="w-full rounded-xl border border-emerald-400/15 bg-emerald-950/40 px-4 py-3 text-sm text-sage-bright focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50"
      />
    </FieldShell>
  );
}
