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
import { adminApi, formatDateTime, publicContentApi } from "@/lib/adminApi";
import { WHATSAPP_GROUPS, defaultWhatsAppUrls } from "@/lib/registration/data";

/** The invite links of the two groups. The server lets only admins save them. */
export function WhatsAppLinksSection() {
  const { data, error, loading, reload } = useLoad(
    publicContentApi.whatsappLinks,
  );
  const [links, setLinks] = useState({ captains: "", avengers: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!data) return;
    const urls = data.savedAt ? data : defaultWhatsAppUrls();
    setLinks({ captains: urls.captains ?? "", avengers: urls.avengers ?? "" });
  }, [data]);

  if (!data)
    return loading ? (
      <EmptyState>Loading the WhatsApp links…</EmptyState>
    ) : (
      <Alert tone="error">{error}</Alert>
    );

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const res = await adminApi.saveWhatsAppLinks(links);
    setBusy(false);
    setMessage(
      res.ok
        ? { tone: "success", text: "Saved. Visitors see the links now." }
        : {
            tone: "error",
            text: res.errors[0] ?? "Could not save the WhatsApp links.",
          },
    );
    if (res.ok) await reload();
  };

  return (
    <AdminCard
      title="WhatsApp groups"
      subtitle={
        data.savedAt
          ? `Last saved ${formatDateTime(data.savedAt)}.`
          : "Not saved here yet. The website uses the links of its build settings, if there are any."
      }
    >
      <form onSubmit={(e) => void save(e)} noValidate className="space-y-5">
        {WHATSAPP_GROUPS.map(({ id, title, audience }) => (
          <div key={id}>
            <label htmlFor={`whatsapp-${id}`} className={adminLabelClass}>
              {title} ({audience})
            </label>
            <input
              id={`whatsapp-${id}`}
              type="url"
              inputMode="url"
              autoComplete="off"
              maxLength={300}
              value={links[id]}
              placeholder="https://chat.whatsapp.com/…"
              onChange={(e) => {
                setMessage(null);
                setLinks((all) => ({ ...all, [id]: e.target.value }));
              }}
              className={adminInputClass}
            />
          </div>
        ))}
        <p className="text-sm text-slate-300">
          Visitors see a Join WhatsApp Group button, not the link itself. Leave
          a field empty to show “Link coming soon”. Anyone who opens the
          registration page can use the buttons.
        </p>
        {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
        <button type="submit" disabled={busy} className={primaryButtonClass}>
          {busy ? "Saving…" : "Save links"}
        </button>
      </form>
    </AdminCard>
  );
}
