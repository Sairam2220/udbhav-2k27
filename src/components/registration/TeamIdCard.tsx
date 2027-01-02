import { useEffect, useState } from "react";
import { Check, Copy, Fingerprint } from "lucide-react";

/** The Team ID, impossible to miss, with a button that copies it. */
export function TeamIdCard({
  teamId,
  teamName,
  children,
}: {
  teamId: string;
  teamName: string;
  /** What the team should do with the ID at this point. */
  children: string;
}) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(null), 2500);
    return () => window.clearTimeout(id);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(teamId);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  };

  return (
    <section
      aria-label="Your Team ID"
      data-testid="team-id-card"
      className="rounded-2xl border-2 border-emerald-300/70 bg-emerald-400/12 px-3 py-5 text-center shadow-[0_0_40px_-14px_rgba(52,211,153,0.9)] sm:p-6"
    >
      <p className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-200">
        <Fingerprint className="h-5 w-5" aria-hidden="true" />
        Your Team ID
      </p>
      <p
        data-testid="team-id-large"
        className="mt-2 font-mono text-[clamp(1.25rem,6.6vw,1.7rem)] leading-tight font-bold whitespace-nowrap text-white select-all sm:text-4xl"
      >
        {teamId}
      </p>
      <p className="mt-1.5 text-base break-words text-sage-bright">
        Team Name:{" "}
        <strong className="font-semibold text-white">{teamName}</strong>
      </p>
      <button
        type="button"
        onClick={() => void copy()}
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-400 px-6 py-2.5 text-sm font-bold text-emerald-950 transition-colors hover:bg-emerald-300"
      >
        {copied === "yes" ? (
          <Check className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
        {copied === "yes" ? "Copied" : "Copy Team ID"}
      </button>
      <p role="status" className="sr-only">
        {copied === "yes" ? "Team ID copied" : ""}
      </p>
      {copied === "failed" ? (
        <p className="mt-2 text-sm text-amber-200">
          Copying did not work. Write the Team ID down or take a screenshot.
        </p>
      ) : null}
      <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-sage-bright">
        {children}
      </p>
    </section>
  );
}
