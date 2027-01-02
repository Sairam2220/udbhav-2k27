import { useMemo, useRef } from "react";
import { Upload, X } from "lucide-react";
import { FieldShell } from "@/components/registration/FormField";
import {
  ACCEPTED_SCREENSHOT_TYPES,
  MAX_SCREENSHOT_BYTES,
  getPaymentQrSrc,
} from "@/lib/registration/data";
import { getUpiPayee, qrPath, upiLink } from "@/lib/registration/upi";

/** Payment fields shared by the Round 1 wizard and the Round 2 page. */

export function checkScreenshot(file: File): string | null {
  if (!(ACCEPTED_SCREENSHOT_TYPES as readonly string[]).includes(file.type)) {
    return "Only PNG, JPEG or WebP images are accepted.";
  }
  if (file.size > MAX_SCREENSHOT_BYTES) return "Image must be 5 MB or smaller.";
  return null;
}

/**
 * The payment QR code. It is made for this team: scanning it opens the UPI app
 * with the amount and the Team ID filled in. Each round has its own code. The
 * organisers' own picture, without an amount, can stand in for Round 1 only.
 */
export function PaymentQr(props: {
  round: 1 | 2;
  amount: number;
  reference: string;
  /** The Round 2 account. Round 1 has its own in the build settings. */
  payee?: { id: string; name: string } | null;
}) {
  return (
    <figure className="flex w-60 shrink-0 flex-col items-center gap-2">
      <figcaption className="text-center text-base font-semibold text-emerald-100">
        {`Round ${props.round} Payment QR`}
      </figcaption>
      <QrPicture {...props} />
    </figure>
  );
}

function QrPicture({
  round,
  amount,
  reference,
  payee: round2Payee = null,
}: {
  round: 1 | 2;
  amount: number;
  reference: string;
  /** The Round 2 account. Round 1 has its own in the build settings. */
  payee?: { id: string; name: string } | null;
}) {
  const payee = round === 1 ? getUpiPayee() : round2Payee;
  // The bank statement shows which round a payment belongs to.
  const note = round === 1 ? reference : `${reference} Round 2`;
  const link = payee && upiLink(payee, amount, note);
  const qr = useMemo(() => (link ? qrPath(link) : null), [link]);
  const src = round === 1 ? getPaymentQrSrc() : null;
  const frame =
    "h-60 w-60 shrink-0 rounded-2xl bg-white shadow-[0_0_28px_-8px_rgba(52,211,153,0.8)]";
  const label = `UDBHAV 2K27 Round ${round} payment QR code for ₹${amount}`;
  if (qr)
    return (
      <svg
        role="img"
        aria-label={label}
        data-testid="payment-qr"
        viewBox={`0 0 ${qr.size} ${qr.size}`}
        shapeRendering="crispEdges"
        className={frame}
      >
        <path d={qr.path} fill="#000" />
      </svg>
    );
  return src ? (
    <img src={src} alt={label} className={`${frame} object-contain p-2`} />
  ) : (
    <div className="flex h-60 w-60 shrink-0 items-center justify-center rounded-2xl border border-dashed border-emerald-400/30 bg-[#052419]/60 p-4 text-center text-sm leading-snug text-sage-muted">
      {`Round ${round} QR code will be configured by the organisers`}
    </div>
  );
}

export function ScreenshotField({
  file,
  error,
  label = "Payment Screenshot",
  required = true,
  onFile,
}: {
  file: File | null;
  error?: string;
  label?: string;
  required?: boolean;
  onFile: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <FieldShell
      label={label}
      htmlFor="payment-screenshot"
      error={error}
      required={required}
    >
      <input
        ref={inputRef}
        id="payment-screenshot"
        type="file"
        accept={ACCEPTED_SCREENSHOT_TYPES.join(",")}
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/30 bg-emerald-950/40 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-sage-bright">
              {file.name}
            </p>
            <p className="text-xs text-sage-dim">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onFile(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="rounded-lg border border-emerald-400/25 p-2 text-sage-muted transition-colors hover:border-rose-400/50 hover:text-rose-300"
            aria-label="Remove screenshot"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-400/30 bg-[#052419]/60 px-4 py-8 text-center transition-colors hover:border-emerald-400/55"
        >
          <Upload className="h-7 w-7 text-emerald-300" aria-hidden="true" />
          <span className="text-sm font-medium text-sage-bright">
            Click to upload payment screenshot
          </span>
          <span className="text-xs text-sage-dim">
            PNG, JPEG or WebP up to 5 MB
          </span>
        </button>
      )}
    </FieldShell>
  );
}
