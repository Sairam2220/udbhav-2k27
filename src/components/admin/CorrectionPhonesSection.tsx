import { useEffect, useState, type FormEvent } from "react";
import {
  AdminCard,
  Alert,
  EmptyState,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
} from "@/components/admin/AdminShell";
import { useLoad } from "@/hooks/useLoad";
import { adminApi } from "@/lib/adminApi";

/** The numbers a team sees when its payment needs a correction. */
export function CorrectionPhonesSection() {
  const { data, error, loading, reload } = useLoad(adminApi.correctionPhones);
  const [phones, setPhones] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (data) setPhones([data.phones[0] ?? "", data.phones[1] ?? ""]);
  }, [data]);

  if (!data)
    return loading ? (
      <EmptyState>Loading the phone numbers…</EmptyState>
    ) : (
      <Alert tone="error">{error}</Alert>
    );

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const res = await adminApi.saveCorrectionPhones(phones);
    setBusy(false);
    setMessage(
      res.ok
        ? { tone: "success", text: "Saved. Teams see these numbers now." }
        : {
            tone: "error",
            text: res.errors[0] ?? "Could not save the phone numbers.",
          },
    );
    if (res.ok) await reload();
  };

  return (
    <AdminCard
      title="Phone numbers for payment corrections"
      subtitle="Teams see them only when their payment needs a correction: on the website and in the Payment Correction Required email."
    >
      <form onSubmit={(e) => void save(e)} noValidate className="space-y-5">
        {data.phones.length === 0 ? (
          <Alert tone="error">
            No numbers are saved. A team whose payment needs a correction sees
            no phone number.
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {phones.map((phone, i) => (
            <div key={i}>
              <label
                htmlFor={`correction-phone-${i + 1}`}
                className={adminLabelClass}
              >
                Phone number {i + 1}
              </label>
              <input
                id={`correction-phone-${i + 1}`}
                type="tel"
                autoComplete="off"
                maxLength={20}
                value={phone}
                onChange={(e) => {
                  setMessage(null);
                  setPhones((all) =>
                    all.map((p, n) => (n === i ? e.target.value : p)),
                  );
                }}
                className={adminInputClass}
              />
            </div>
          ))}
        </div>
        {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
        <button type="submit" disabled={busy} className={primaryButtonClass}>
          {busy ? "Saving…" : "Save numbers"}
        </button>
      </form>
    </AdminCard>
  );
}
