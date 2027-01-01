import { useState } from "react";
import { AdminCard, Alert } from "@/components/admin/AdminShell";
import { adminApi, type HomeButtons } from "@/lib/adminApi";

const TEXT = {
  samplePpt: {
    name: "Sample PPT",
    shown: "The Sample PPT button is shown below Know Your Payment Status.",
    hidden: "The Sample PPT button is hidden.",
  },
  taskBoard: {
    name: "Hackathon Task Board",
    shown:
      "Visitors can open the board and read every task. They never see internal remarks.",
    hidden:
      "Visitors cannot see or open the board. Leads keep working on their tasks.",
  },
  pptSubmission: {
    name: "PPT Submission",
    shown:
      "The PPT Submission button is shown below Know Your Payment Status. The settings below decide whether teams can submit.",
    hidden:
      "Visitors cannot see or open PPT Submission. Submitted PPTs are kept.",
  },
};

/** Admin only: shows or hides one of the buttons below Know Your Payment Status. */
export function HomeButtonVisibility({
  button,
  visible,
  note,
  onChanged,
}: {
  button: keyof HomeButtons;
  visible: boolean;
  /** Something the admin should know about the button's content. */
  note?: string;
  onChanged: () => void;
}) {
  const { name, shown, hidden } = TEXT[button];
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const change = async (next: boolean) => {
    if (next === visible) return;
    setBusy(true);
    const res = await adminApi.homeButtonVisibility(button, next);
    setBusy(false);
    if (!res.ok)
      return setMessage({
        tone: "error",
        text: res.errors[0] ?? "Could not save the visibility.",
      });
    setMessage({
      tone: "success",
      text: next
        ? `${name} is now on the Home Page.`
        : `${name} is now hidden from the Home Page.`,
    });
    onChanged();
  };

  return (
    <AdminCard title={`${name} – Home Page Visibility`}>
      {message ? (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div
          role="radiogroup"
          aria-label={`${name} – Home Page Visibility`}
          className="grid w-full grid-cols-2 gap-1 rounded-lg bg-slate-950 p-1 sm:w-auto"
        >
          {(
            [
              [true, "Show on Home Page"],
              [false, "Hide from Home Page"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={visible === value}
              disabled={busy}
              onClick={() => void change(value)}
              className={`rounded-md px-4 py-2 text-sm font-medium disabled:opacity-60 ${
                visible === value
                  ? value
                    ? "bg-emerald-500 text-emerald-950"
                    : "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="min-w-0 flex-1 basis-64 text-sm text-slate-300">
          {visible ? shown : hidden}
          {note ? <span className="block text-amber-200">{note}</span> : null}
        </p>
      </div>
    </AdminCard>
  );
}
