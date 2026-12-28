import { Trophy } from "lucide-react";
import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { ActionLink } from "@/components/ui/ActionLink";
import {
  EnergyBoundary,
  EnergySparks,
  EnergyWires,
} from "@/components/ui/EnergyField";
import { useReveal } from "@/hooks/useReveal";

const CTA_SPARKS = [
  { left: "8%", top: "24%", size: 2, delay: "0s", duration: "5.6s" },
  { left: "30%", top: "78%", size: 2.5, delay: "1.6s", duration: "6.2s" },
  { left: "66%", top: "16%", size: 2, delay: "2.8s", duration: "5.8s" },
  { left: "90%", top: "62%", size: 2, delay: "1s", duration: "6s" },
] as const;

/**
 * Homepage closing call-to-action — prize pool highlight leading into registration.
 */
export function HomeCta() {
  const { ref, isVisible } = useReveal<HTMLElement>();
  const { prizePool, event } = siteConfig;
  const displayAmount = prizePool.amount ?? prizePool.teaserLabel;

  return (
    <section
      ref={ref}
      id="home-cta"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#020a08_0%,#061b13_50%,#020a08_100%)] py-20 sm:py-28"
    >
      {/* Section 04 texture: radial spotlight + scanlines around prize card */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_50%,rgba(52,211,153,0.12),transparent_72%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-scanlines opacity-40"
        aria-hidden="true"
      />
      <EnergyBoundary />
      <EnergyWires
        variant="wide"
        intensity={0.6}
        className="h-full w-full opacity-40"
      />
      <EnergySparks sparks={CTA_SPARKS} />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <div className="relative overflow-hidden rounded-[2rem] border border-emerald-400/20 bg-gradient-to-b from-[#071911] via-[#040f0a] to-[#020705] p-8 sm:p-12 lg:p-16">
          {/* Background image, heavily darkened */}
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.18]"
            style={{ backgroundImage: "url('/images/section-bg.jpg')" }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#040f0a]/70 via-[#020705]/80 to-[#020705]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[44rem] max-w-full -translate-x-1/2 rounded-full bg-emerald-500/16 blur-[100px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/60 to-transparent"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-3xl text-center">
            <div className="icon-glow mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 shadow-[0_0_32px_-8px_rgba(16,185,129,0.65)]">
              <Trophy className="h-10 w-10" aria-hidden="true" />
            </div>

            <p className="mt-6 font-mono text-xs font-medium tracking-[0.24em] text-emerald-400 uppercase">
              05 // Prize Pool
            </p>

            <h2 className="mt-4 font-display text-4xl font-bold tracking-tight text-sage-bright sm:text-5xl lg:text-6xl">
              <span className="bg-gradient-to-r from-emerald-100 via-emerald-300 to-emerald-500 bg-clip-text text-transparent">
                {displayAmount}
              </span>
            </h2>

            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-sage-muted">
              {prizePool.subtitle}
            </p>

            <p className="mt-4 font-mono text-[11px] tracking-[0.2em] text-emerald-300/90 uppercase">
              {event.dates} · {event.teamSize} · {siteConfig.eventType}
            </p>
          </div>

          <div className="relative mt-12 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {prizePool.tiers.map((tier) => (
              <div
                key={tier.label}
                className="reveal-child flex flex-col items-center rounded-2xl border border-emerald-400/14 bg-emerald-950/25 px-6 py-6 text-center backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-400/35 hover:shadow-[0_20px_50px_-28px_rgba(16,185,129,0.6)]"
              >
                <h3 className="font-display text-lg font-semibold text-sage-bright">
                  {tier.label}
                </h3>
                <p className="mt-1 text-xs text-sage-muted">{tier.detail}</p>
              </div>
            ))}
          </div>

          <div className="relative mt-10 flex justify-center">
            <ActionLink
              to={ROUTES.REGISTER}
              label="Register for UDBHAV 2K27"
              variant="primary"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
