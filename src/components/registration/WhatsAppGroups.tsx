import { MessageCircle } from "lucide-react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useLoad } from "@/hooks/useLoad";
import { publicContentApi } from "@/lib/adminApi";
import { WHATSAPP_GROUPS, defaultWhatsAppUrls } from "@/lib/registration/data";

const pillClass =
  "rounded-full border border-emerald-400/20 bg-emerald-950/30 px-5 py-3 text-center text-sm text-sage-muted";

/**
 * The two WhatsApp groups. An admin saves their links in the Admin Panel, and a
 * change shows without a new build of the website. With `paymentNotice`, a note
 * between the groups and their buttons says when a join request is accepted.
 */
export function WhatsAppGroups({
  paymentNotice = false,
}: {
  paymentNotice?: boolean;
}) {
  const { data, loading, reload } = useLoad(publicContentApi.whatsappLinks);
  useAutoRefresh(() => void reload(), 60_000);
  const urls = data?.savedAt ? data : defaultWhatsAppUrls();
  const waiting = loading && !data;

  const join = (id: (typeof WHATSAPP_GROUPS)[number]["id"], title: string) =>
    waiting ? (
      <p className={pillClass}>Loading…</p>
    ) : urls[id] ? (
      <a
        href={urls[id]}
        aria-label={`Join WhatsApp Group: ${title}`}
        target="_blank"
        rel="noreferrer noopener"
        className="cta-energy relative flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-5 py-3 text-sm font-bold text-emerald-950 transition-all duration-200 active:scale-[0.98]"
      >
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
        Join WhatsApp Group
      </a>
    ) : (
      <p className={pillClass}>Link coming soon</p>
    );

  return (
    <div className="grid gap-4 sm:grid-cols-2" data-testid="whatsapp-groups">
      {WHATSAPP_GROUPS.map(({ id, title, audience }) => (
        <section
          key={id}
          aria-label={`${title} — ${audience}`}
          className="flex flex-col rounded-2xl border border-emerald-400/25 bg-[linear-gradient(150deg,rgba(6,32,22,0.85)_0%,rgba(2,12,8,0.9)_100%)] p-5"
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/10 text-emerald-300 shadow-[0_0_20px_-6px_rgba(52,211,153,0.9)]"
              aria-hidden="true"
            >
              <MessageCircle className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-base leading-snug font-bold text-white">
                {title}
              </h3>
              <p className="mt-0.5 text-sm font-semibold text-emerald-300">
                {audience}
              </p>
            </div>
          </div>
          {paymentNotice ? null : (
            <div className="mt-auto pt-4">{join(id, title)}</div>
          )}
        </section>
      ))}
      {paymentNotice ? (
        <>
          <p
            data-testid="whatsapp-notice"
            className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-5 py-4 text-base leading-relaxed text-sage-bright sm:col-span-2"
          >
            After your payment is successfully verified by the organisers, your
            request to join the respective WhatsApp group will be accepted.
            Please wait until your payment verification is complete.
          </p>
          {WHATSAPP_GROUPS.map(({ id, title }) => (
            <div key={id} data-group={id}>
              <p
                className="mb-2 text-center text-sm font-semibold text-white"
                aria-hidden="true"
              >
                {title}
              </p>
              {join(id, title)}
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}
