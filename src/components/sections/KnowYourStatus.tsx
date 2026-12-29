import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { PaymentStateNote } from "@/components/ui/PaymentStateNote";
import {
  TEAM_ID_ERROR,
  checkPaymentStatus,
  isTeamId,
  type TeamStatus,
} from "@/lib/pptSubmission";

/**
 * Compact Round 1 payment status search, directly below Register Now. Always
 * shown: it depends on no admin setting, unlike the buttons after it.
 */
export function KnowYourStatus() {
  const [teamId, setTeamId] = useState("");
  const [team, setTeam] = useState<TeamStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async (event: FormEvent) => {
    event.preventDefault();
    // An older answer must never stand next to a new question.
    setTeam(null);
    if (!isTeamId(teamId)) return setError(TEAM_ID_ERROR);
    setError(null);
    setBusy(true);
    const res = await checkPaymentStatus(teamId);
    setBusy(false);
    if (res.ok) setTeam(res.data);
    else setError(res.errors[0] ?? "Could not check the status. Try again.");
  };

  return (
    <div className="w-full max-w-md">
      <form
        onSubmit={(e) => void check(e)}
        noValidate
        role="search"
        aria-label="Know Your Payment Status"
        className="flex flex-col gap-1.5 sm:h-11 sm:flex-row sm:items-center sm:rounded-full sm:border sm:border-emerald-400/25 sm:bg-emerald-950/40 sm:pl-4 sm:focus-within:border-emerald-300/60"
      >
        <label
          htmlFor="status-team-id"
          className="shrink-0 text-center text-[13px] font-medium text-emerald-200"
        >
          Know Your Payment Status
        </label>
        {/* On a phone only the field and button share the rounded box. */}
        <div className="flex h-11 min-w-0 items-center rounded-full border border-emerald-400/25 bg-emerald-950/40 pl-1.5 focus-within:border-emerald-300/60 sm:h-full sm:flex-1 sm:border-0 sm:bg-transparent sm:pl-0">
          <input
            id="status-team-id"
            value={teamId}
            onChange={(e) => {
              setTeamId(e.target.value);
              setTeam(null);
            }}
            placeholder="Team ID"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={24}
            aria-invalid={Boolean(error)}
            aria-describedby="status-result"
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-white placeholder:text-sage-dim focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-full shrink-0 items-center gap-1.5 rounded-r-full border-l border-emerald-400/20 px-3.5 text-[13px] font-medium text-emerald-200 transition-colors hover:text-white disabled:opacity-60"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {busy ? "Checking…" : "Check Status"}
          </button>
        </div>
      </form>
      <div id="status-result" aria-live="polite">
        {error ? (
          <p className="mt-2.5 text-center text-sm text-rose-200">{error}</p>
        ) : null}
        {team ? (
          <div
            data-testid="status-card"
            className="mt-3 rounded-2xl border border-emerald-400/20 bg-[#04160f]/90 px-4 py-3.5"
          >
            <p className="mb-2.5 font-semibold break-words text-white">
              {team.teamName}
            </p>
            <PaymentStateNote
              status={team.paymentStatus}
              message={team.message}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
