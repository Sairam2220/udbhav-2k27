import {
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { PAYMENT_STATE_LABELS, type PaymentState } from "@/lib/pptSubmission";

const STYLE: Record<PaymentState, [LucideIcon, string]> = {
  approved: [CircleCheck, "text-emerald-300"],
  pending: [Clock, "text-sky-200"],
  rejected: [CircleX, "text-rose-200"],
  correction_required: [CircleAlert, "text-amber-200"],
};

/** Round 1 payment status with what it means for the team. */
export function PaymentStateNote({
  status,
  message,
}: {
  status: PaymentState;
  message: string;
}) {
  const [Icon, color] = STYLE[status];
  return (
    <div className="flex items-start gap-2.5 text-left">
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${color}`} aria-hidden="true" />
      <div>
        <p
          data-testid="payment-state"
          className={`text-base font-semibold ${color}`}
        >
          {PAYMENT_STATE_LABELS[status]}
        </p>
        <p className="mt-0.5 text-sm leading-relaxed text-sage-bright">
          {message}
        </p>
      </div>
    </div>
  );
}
