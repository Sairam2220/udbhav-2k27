import { useRef } from "react";
import { Upload, X } from "lucide-react";
import { FieldShell } from "@/components/registration/FormField";
import {
  ACCEPTED_SCREENSHOT_TYPES,
  MAX_SCREENSHOT_BYTES,
  getPaymentQrSrc,
} from "@/lib/registration/data";

/** Payment fields shared by the Round 1 wizard and the Round 2 page. */

export function checkScreenshot(file: File): string | null {
  if (!(ACCEPTED_SCREENSHOT_TYPES as readonly string[]).includes(file.type)) {
    return "Only PNG, JPEG or WebP images are accepted.";
  }
  if (file.size > MAX_SCREENSHOT_BYTES) return "Image must be 5 MB or smaller.";
  return null;
}

export function PaymentQr() {
  const src = getPaymentQrSrc();
  return src ? (
    <img
      src={src}
      alt="UDBHAV 2K27 payment QR code"
      className="h-36 w-36 shrink-0 rounded-xl border border-emerald-400/30 bg-white object-contain p-1.5 shadow-[0_0_28px_-8px_rgba(52,211,153,0.8)] sm:h-40 sm:w-40"
    />
  ) : (
    <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-xl border border-dashed border-emerald-400/30 bg-[#052419]/60 p-2 text-center text-xs leading-snug text-sage-muted sm:h-40 sm:w-40">
      QR code will be configured by the organisers
    </div>
  );
}

export function ScreenshotField({
  file,
  error,
  onFile,
}: {
  file: File | null;
  error?: string;
  onFile: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <FieldShell
      label="Payment Screenshot"
      htmlFor="payment-screenshot"
      error={error}
      hint="PNG, JPEG or WebP — max 5 MB. Screenshot is stored privately."
      required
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
