import { Link } from "react-router-dom";
import { ArrowRight, Phone } from "lucide-react";
import { ROUTES } from "@/constants/routes";

/** The organisers' numbers for a payment that needs a correction. */
export function CorrectionPhones({ phones }: { phones: readonly string[] }) {
  if (phones.length === 0) return null;
  return (
    <div data-testid="correction-phones">
      <p className="text-sm font-semibold text-white">
        Need help? Call the organisers
      </p>
      <ul className="mt-2 flex flex-wrap gap-2.5">
        {phones.map((phone) => (
          <li key={phone}>
            <a
              href={`tel:${phone}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-950/50 px-4 py-2 text-base font-semibold text-emerald-200 tabular-nums hover:border-emerald-300 hover:text-white"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              {phone}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the reviewer wrote, word for word. */
export function CorrectionReason({ reason }: { reason: string | null }) {
  return (
    <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-3.5">
      <p className="text-sm font-semibold text-amber-200">
        What you need to correct
      </p>
      <p
        data-testid="correction-reason"
        className="mt-1 text-base leading-relaxed break-words whitespace-pre-line text-white"
      >
        {reason ?? "Please check your payment details."}
      </p>
    </div>
  );
}

/** Reason, button and phone numbers. Shown only while a correction is required. */
export function CorrectionNotice({
  teamId,
  reason,
  phones,
}: {
  teamId: string;
  reason: string | null;
  phones: readonly string[];
}) {
  return (
    <div className="mt-4 space-y-4" data-testid="correction-notice">
      <CorrectionReason reason={reason} />
      <Link
        to={`${ROUTES.CORRECT_PAYMENT}?team=${encodeURIComponent(teamId)}`}
        className="cta-energy relative flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-5 py-3.5 text-center text-base font-bold text-emerald-950"
      >
        Correct &amp; Resubmit Payment
        <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
      </Link>
      <CorrectionPhones phones={phones} />
    </div>
  );
}
