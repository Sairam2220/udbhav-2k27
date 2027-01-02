import { useEffect, useRef, useState } from "react";
import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { MagicButton } from "@/components/ui/MagicButton";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

const NUMBER_FORMAT = new Intl.NumberFormat("en-IN");

function parsePrizeAmount(raw: string | null) {
  if (!raw) return null;
  const match = raw.match(/^([^\d]*)([\d,]+)(.*)$/);
  if (!match) return null;
  const target = Number(match[2]!.replace(/,/g, ""));
  if (!Number.isFinite(target) || target <= 0) return null;
  return { prefix: match[1] ?? "", target, suffix: match[3] ?? "" };
}

/** Special Prizes: the prize pool with a scroll-triggered count-up and tiers. */
export function HomeCta() {
  const { ref, isVisible } = useReveal<HTMLElement>();
  const { prizePool } = siteConfig;
  const parsed = parsePrizeAmount(prizePool.amount);

  const amountRef = useRef<HTMLParagraphElement>(null);
  const [displayValue, setDisplayValue] = useState<number>(parsed?.target ?? 0);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    if (!parsed) return;
    const el = amountRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      setDisplayValue(parsed.target);
      setLanded(true);
      return;
    }

    setDisplayValue(0);
    let rafId = 0;
    let started = false;

    const startCount = () => {
      if (started) return;
      started = true;
      const duration = 1650;
      const startTime = performance.now();

      const tick = (now: number) => {
        const progress = Math.min((now - startTime) / duration, 1);
        // Ease-out quartic: fast initial climb, smooth settle into the final number
        const eased = 1 - Math.pow(1 - progress, 4);
        const current = Math.round(eased * parsed.target);
        setDisplayValue(current);

        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDisplayValue(parsed.target);
          setLanded(true);
        }
      };

      rafId = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          startCount();
          observer.disconnect();
        }
      },
      { threshold: 0.45 },
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [parsed?.target]);

  const formattedAmount = parsed
    ? `${parsed.prefix}${NUMBER_FORMAT.format(displayValue)}${parsed.suffix}`
    : (prizePool.amount ?? prizePool.teaserLabel);

  return (
    <section
      ref={ref}
      id="special-prizes"
      className="surface-glow relative overflow-hidden py-16 sm:py-24"
    >
      <div
        className={`reveal relative mx-auto max-w-5xl px-5 text-center sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading title="Special Prizes" align="center" />

        <p className="mt-8 text-base text-sage-bright/90">Total prize pool</p>
        <p
          ref={amountRef}
          aria-label={prizePool.amount ?? prizePool.teaserLabel}
          className={`mt-1 bg-gradient-to-b from-white via-emerald-100 to-emerald-400 bg-clip-text pb-2 font-display text-7xl leading-none font-bold tracking-tight text-transparent tabular-nums transition-transform duration-500 ease-out sm:text-8xl lg:text-9xl ${
            landed
              ? "scale-100 drop-shadow-[0_0_44px_rgba(52,211,153,0.55)]"
              : "scale-[0.97] drop-shadow-[0_0_28px_rgba(52,211,153,0.28)]"
          }`}
        >
          {formattedAmount}
        </p>

        <ul className="mt-10 grid grid-cols-1 divide-y divide-emerald-200/20 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {prizePool.tiers.map((tier) => (
            <li key={tier.label} className="px-6 py-5 sm:py-2">
              <h3 className="font-display text-xl font-semibold text-white">
                {tier.label}
              </h3>
              <p className="mt-1 text-sm text-sage-muted">{tier.detail}</p>
            </li>
          ))}
        </ul>

        <div className="mt-11 flex justify-center">
          <MagicButton
            to={ROUTES.REGISTER}
            label="Register for UDBHAV 2K27"
            variant="simple"
          />
        </div>
      </div>
    </section>
  );
}
