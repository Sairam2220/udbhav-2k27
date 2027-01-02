import { useEffect, useState, type FormEvent } from "react";
import {
  AdminCard,
  Alert,
  EmptyState,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
} from "@/components/admin/AdminShell";
import { PaymentQr } from "@/components/registration/PaymentFields";
import { useLoad } from "@/hooks/useLoad";
import { adminApi } from "@/lib/adminApi";
import { ROUND_2_FEE_PER_MEMBER, formatInr } from "@/lib/registration/data";

/**
 * Round 2 payments stay off the website until an admin opens them here. The
 * server lets only admins read or save these settings.
 */
export function Round2PaymentSection() {
  const { data, error, loading, reload } = useLoad(adminApi.round2Settings);
  const [upiId, setUpiId] = useState("");
  const [upiName, setUpiName] = useState("");
  const [size, setSize] = useState(4);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!data) return;
    setUpiId(data.upiId ?? "");
    setUpiName(data.upiName ?? "");
  }, [data]);

  if (!data)
    return loading ? (
      <EmptyState>Loading the Round 2 settings…</EmptyState>
    ) : (
      <Alert tone="error">{error}</Alert>
    );

  const save = async (open: boolean) => {
    setBusy(true);
    const res = await adminApi.saveRound2Settings({ open, upiId, upiName });
    setBusy(false);
    if (!res.ok)
      return setMessage({
        tone: "error",
        text: res.errors[0] ?? "Could not save the Round 2 settings.",
      });
    setMessage({
      tone: "success",
      text:
        open === data.open
          ? "Saved."
          : open
            ? "Round 2 payments are open for selected teams."
            : "Round 2 payments are closed and hidden from the website.",
    });
    await reload();
  };

  const payee =
    data.upiId && data.upiName ? { id: data.upiId, name: data.upiName } : null;
  const fee = size * ROUND_2_FEE_PER_MEMBER;

  return (
    <div className="space-y-6">
      <AdminCard
        title={`Round 2 payment: ${data.open ? "Open" : "Closed"}`}
        subtitle={
          data.open
            ? "Selected teams can pay on the Round 2 payment page of the website."
            : "The website shows no Round 2 payment page, QR code or form."
        }
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void save(data.open);
          }}
          noValidate
          className="space-y-5"
        >
          <div>
            <label htmlFor="round2-upi-id" className={adminLabelClass}>
              Round 2 UPI ID
            </label>
            <input
              id="round2-upi-id"
              value={upiId}
              placeholder="name@bank"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={160}
              onChange={(e) => {
                setMessage(null);
                setUpiId(e.target.value);
              }}
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="round2-upi-name" className={adminLabelClass}>
              Account holder name
            </label>
            <input
              id="round2-upi-name"
              value={upiName}
              placeholder="As shown in the UPI app"
              autoComplete="off"
              maxLength={80}
              onChange={(e) => {
                setMessage(null);
                setUpiName(e.target.value);
              }}
              className={adminInputClass}
            />
          </div>
          {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className={primaryButtonClass}
            >
              {busy ? "Saving…" : "Save details"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void save(!data.open)}
              className="rounded-lg border border-slate-600 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:border-emerald-400 disabled:opacity-60"
            >
              {data.open ? "Close Round 2 payments" : "Open Round 2 payments"}
            </button>
          </div>
        </form>
      </AdminCard>

      <AdminCard
        title="QR code preview"
        subtitle="Only to check the account and the amount. Each team gets its own code with its Team ID."
      >
        {payee ? (
          <div className="flex flex-wrap items-center gap-6">
            <PaymentQr
              round={2}
              payee={payee}
              amount={fee}
              reference="UDBHAV 2K27"
            />
            <div className="space-y-3">
              <div
                role="radiogroup"
                aria-label="Team size"
                className="flex flex-wrap gap-1.5"
              >
                {[4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={size === n}
                    onClick={() => setSize(n)}
                    className={`rounded-lg px-3.5 py-2 text-sm font-medium ${size === n ? "bg-[#0f3b2b] text-emerald-200" : "bg-slate-900/90 text-slate-300 hover:text-white"}`}
                  >
                    {n} Avengers
                  </button>
                ))}
              </div>
              <p className="text-3xl font-bold text-white">{formatInr(fee)}</p>
              <p className="text-sm text-slate-300">
                {formatInr(ROUND_2_FEE_PER_MEMBER)} × {size} Avengers
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-300">
            Save the UPI ID and the account holder name to see the code.
          </p>
        )}
      </AdminCard>
    </div>
  );
}
