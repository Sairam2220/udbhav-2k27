import { useState } from "react";
import {
  Alert,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import {
  fileToBase64,
  formatBytes,
  formatDateTime,
  saveBlob,
  type EvaluationApi,
  type EvaluationStatus,
  type SubmissionRow,
} from "@/lib/adminApi";

const MAX_BYTES = 25 * 1024 * 1024;

/** Record a team's PPT and evaluate it. */
export function EvaluationForm({
  teamId,
  submission,
  locked,
  api,
  onSaved,
}: {
  teamId: string;
  submission: SubmissionRow | null;
  /** Shortlisted teams can only be re-evaluated by an admin. */
  locked: boolean;
  api: EvaluationApi;
  onSaved: () => void;
}) {
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (
    request: () => Promise<{ ok: true } | { ok: false; errors: string[] }>,
    done: string,
  ) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    const res = await request();
    setBusy(false);
    if (res.ok) {
      setSuccess(done);
      setReplacing(false);
      onSaved();
    } else setError(res.errors[0] ?? "Could not save.");
  };

  const open = async () => {
    // Opened first, so the browser does not block it as a pop-up.
    const tab = window.open("", "_blank");
    const res = await api.submissionUrl(teamId);
    if (res.ok && !res.data.url) {
      tab?.close();
      const file = await api.submissionFile(teamId);
      if (file.ok) saveBlob(file.data, submission?.file_name ?? "presentation");
      else setError(file.errors[0] ?? "Could not open the PPT.");
    } else if (res.ok && res.data.url && tab) {
      tab.opener = null;
      tab.location.href = res.data.url;
    } else {
      tab?.close();
      if (!res.ok) setError(res.errors[0] ?? "Could not open the PPT.");
    }
  };

  return (
    <div className="space-y-5">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}

      {submission ? (
        <div className="text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="received" />
            <button
              type="button"
              onClick={() => void open()}
              className="font-medium break-all text-emerald-300 underline underline-offset-4"
            >
              {submission.file_name ?? "Open the link"}
            </button>
            {submission.file_size ? (
              <span className="text-slate-400">
                {formatBytes(submission.file_size)}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            Recorded {formatDateTime(submission.submitted_at)} by{" "}
            {submission.recorded_by_email ?? "the team"}
            {submission.evaluation_status !== "completed" && !locked ? (
              <>
                {" · "}
                <button
                  type="button"
                  onClick={() => setReplacing((v) => !v)}
                  className="text-slate-300 underline underline-offset-4"
                >
                  {replacing ? "Keep this PPT" : "Replace"}
                </button>
              </>
            ) : null}
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-300">
          No PPT on file. Add the one this team sent.
        </p>
      )}

      {(!submission || replacing) && !locked ? (
        <SubmissionForm
          busy={busy}
          onError={setError}
          onSubmit={(payload) =>
            void run(
              () => api.submissionSave({ teamId, ...payload }),
              "PPT saved.",
            )
          }
        />
      ) : null}

      {submission ? (
        <ReviewForm
          key={submission.evaluated_at ?? submission.submitted_at}
          submission={submission}
          locked={locked}
          busy={busy}
          onSubmit={(payload) =>
            void run(
              () => api.evaluationSave({ teamId, ...payload }),
              "Evaluation saved.",
            )
          }
        />
      ) : null}
    </div>
  );
}

function SubmissionForm({
  busy,
  onError,
  onSubmit,
}: {
  busy: boolean;
  onError: (message: string | null) => void;
  onSubmit: (payload: {
    fileName?: string;
    fileBase64?: string;
    externalUrl?: string;
  }) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const submit = async () => {
    onError(null);
    if (file) {
      if (!/\.(pptx?|pdf)$/i.test(file.name))
        return onError("Choose a PPT, PPTX or PDF file.");
      if (file.size > MAX_BYTES)
        return onError("The file must be 25 MB or smaller.");
      onSubmit({ fileName: file.name, fileBase64: await fileToBase64(file) });
    } else if (/^https:\/\/\S+$/.test(url.trim())) {
      onSubmit({ externalUrl: url.trim() });
    } else onError("Choose a file or enter an https:// link.");
  };
  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <div>
        <label htmlFor="ppt-file" className={adminLabelClass}>
          PPT, PPTX or PDF, up to 25 MB
        </label>
        <input
          id="ppt-file"
          type="file"
          accept=".ppt,.pptx,.pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-slate-100"
        />
      </div>
      <div>
        <label htmlFor="ppt-url" className={adminLabelClass}>
          Or a link
        </label>
        <input
          id="ppt-url"
          type="url"
          value={url}
          disabled={Boolean(file)}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://drive.google.com/…"
          className={adminInputClass}
        />
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void submit()}
        className={secondaryButtonClass}
      >
        {busy ? "Saving…" : "Save PPT"}
      </button>
    </div>
  );
}

function ReviewForm({
  submission,
  locked,
  busy,
  onSubmit,
}: {
  submission: SubmissionRow;
  locked: boolean;
  busy: boolean;
  onSubmit: (payload: {
    status: EvaluationStatus;
    score: number | null;
    recommended: boolean | null;
    notes: string;
  }) => void;
}) {
  const [status, setStatus] = useState(submission.evaluation_status);
  const [score, setScore] = useState(submission.score?.toString() ?? "");
  const [recommended, setRecommended] = useState(submission.recommended);
  const [notes, setNotes] = useState(submission.evaluation_notes ?? "");
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const value = score.trim() === "" ? null : Number(score);
        const issue =
          value !== null &&
          (!Number.isInteger(value) || value < 0 || value > 100)
            ? "The score must be a whole number from 0 to 100."
            : status === "completed" && (value === null || recommended === null)
              ? "Enter a score and a recommendation to complete the evaluation."
              : null;
        setProblem(issue);
        if (!issue) onSubmit({ status, score: value, recommended, notes });
      }}
    >
      <fieldset disabled={locked || busy} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="evaluation-status" className={adminLabelClass}>
              Evaluation
            </label>
            <select
              id="evaluation-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as EvaluationStatus)}
              className={adminInputClass}
            >
              <option value="not_started">Not started</option>
              <option value="in_review">In review</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label htmlFor="evaluation-score" className={adminLabelClass}>
              Score out of 100
            </label>
            <input
              id="evaluation-score"
              inputMode="numeric"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              className={adminInputClass}
            />
          </div>
        </div>
        <div role="radiogroup" aria-label="Recommend for Round 2">
          <p className={adminLabelClass}>Recommend for Round 2</p>
          <div className="flex gap-2">
            {[
              [true, "Recommend"],
              [false, "Do not recommend"],
            ].map(([value, label]) => (
              <label
                key={String(label)}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-400 ${recommended === value ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-100" : "border-slate-700 text-slate-300"}`}
              >
                <input
                  type="radio"
                  name="recommended"
                  className="sr-only"
                  checked={recommended === value}
                  onChange={() => setRecommended(value as boolean)}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="evaluation-notes" className={adminLabelClass}>
            Confidential notes
          </label>
          <textarea
            id="evaluation-notes"
            rows={4}
            maxLength={4000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={adminInputClass}
          />
          <p className="mt-1 text-xs text-slate-400">
            Visible to admins and the leads of this domain. Never to the team.
          </p>
        </div>
        {problem ? <p className="text-sm text-rose-300">{problem}</p> : null}
        {locked ? (
          <p className="text-sm text-amber-200">
            This team is shortlisted, so only an admin can change its
            evaluation.
          </p>
        ) : (
          <button type="submit" className={primaryButtonClass}>
            {busy ? "Saving…" : "Save Evaluation"}
          </button>
        )}
        {submission.evaluated_at ? (
          <p className="text-xs text-slate-400">
            Last saved {formatDateTime(submission.evaluated_at)} by{" "}
            {submission.evaluated_by_email ?? "unknown"}
          </p>
        ) : null}
      </fieldset>
    </form>
  );
}
