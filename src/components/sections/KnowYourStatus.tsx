import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { CorrectionNotice } from "@/components/registration/CorrectionNotice";
import { PaymentStateNote } from "@/components/ui/PaymentStateNote";
import {
  TEAM_ID_ERROR,
  checkPaymentStatus,
  isTeamId,
  type TeamStatus,
} from "@/lib/pptSubmission";

/** Round 1 payment status search by Team ID. */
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
    <div className="w-full">
      <form
        onSubmit={(e) => void check(e)}
        noValidate
        role="search"
        aria-label="Know Your Payment Status"
      >
        <label
          htmlFor="status-team-id"
          className="mb-1.5 block text-[13px] font-medium text-emerald-200"
        >
          Team ID
        </label>
        <div className="flex h-11 min-w-0 items-center rounded-full border border-emerald-400/25 bg-emerald-950/40 pl-1.5 focus-within:border-emerald-300/60">
          <input
            id="status-team-id"
            value={teamId}
            onChange={(e) => {
              setTeamId(e.target.value);
              setTeam(null);
            }}
            placeholder="UDB27-T-1000"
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
        {error ? <p className="mt-2.5 text-sm text-rose-200">{error}</p> : null}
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
            {team.correction ? (
              <CorrectionNotice
                teamId={teamId.trim().toUpperCase()}
                reason={team.correction.reason}
                phones={team.correction.phones}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
