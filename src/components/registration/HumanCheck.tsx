import { useEffect, useRef, useState } from "react";

interface Turnstile {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
}
const SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const turnstile = () =>
  (window as Window & { turnstile?: Turnstile }).turnstile;

/** The public Turnstile site key, or null while the human check is off. */
export function captchaSiteKey(): string | null {
  return (
    (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() ||
    null
  );
}

let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error("blocked"));
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * Cloudflare Turnstile. Renders nothing until a site key is configured; the
 * server decides (supabase/functions/_shared/captcha.ts).
 */
export function HumanCheck({
  onToken,
}: {
  onToken: (token: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const report = useRef(onToken);
  const [failed, setFailed] = useState(false);
  const siteKey = captchaSiteKey();
  useEffect(() => {
    report.current = onToken;
  });
  useEffect(() => {
    if (!siteKey) return;
    let id: string | undefined;
    let gone = false;
    loadScript()
      .then(() => {
        if (gone || !box.current) return;
        id = turnstile()?.render(box.current, {
          sitekey: siteKey,
          action: "team-id",
          theme: "dark",
          size: "flexible",
          callback: (token: string) => {
            setFailed(false);
            report.current(token);
          },
          "expired-callback": () => report.current(null),
          "error-callback": () => {
            setFailed(true);
            report.current(null);
          },
        });
      })
      .catch(() => {
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      if (id) turnstile()?.remove(id);
    };
  }, [siteKey]);
  if (!siteKey) return null;
  return (
    <div className="relative mt-4">
      <div ref={box} data-testid="human-check" />
      {failed ? (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-300">
          The human check could not load. Check your connection or turn off your
          ad blocker, then reload this page.
        </p>
      ) : null}
    </div>
  );
}
