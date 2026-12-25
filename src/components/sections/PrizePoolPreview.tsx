import { Award, Trophy } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { ROUTES } from '@/constants/routes';
import { ActionLink } from '@/components/ui/ActionLink';
import { useReveal } from '@/hooks/useReveal';

export function PrizePoolPreview() {
  const { ref, isVisible } = useReveal<HTMLElement>();
  const { prizePool } = siteConfig;
  const displayAmount = prizePool.amount ?? prizePool.teaserLabel;

  return (
    <section
      ref={ref}
      id="prize-pool-preview"
      className="relative overflow-hidden py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/18 to-transparent" aria-hidden="true" />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? 'is-visible' : ''
        }`}
      >
        <div className="relative overflow-hidden rounded-[2rem] border border-emerald-400/20 bg-gradient-to-b from-[#071911] via-[#040f0a] to-[#020705] p-8 sm:p-12 lg:p-16">
          {/* Ambient radial glow centered behind headline */}
          <div
            className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[44rem] max-w-full -translate-x-1/2 rounded-full bg-emerald-500/16 blur-[100px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/60 to-transparent"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-3xl text-center">
            <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 shadow-[0_0_32px_-8px_rgba(16,185,129,0.65)]">
              <Trophy className="h-6 w-6" aria-hidden="true" />
            </div>

            <p className="mt-6 font-mono text-xs font-medium tracking-[0.24em] text-emerald-400 uppercase">
              04 // Prize Pool
            </p>

            <h2 className="mt-4 font-display text-4xl font-bold tracking-tight text-sage-bright sm:text-5xl lg:text-6xl">
              <span className="bg-gradient-to-r from-emerald-100 via-emerald-300 to-emerald-500 bg-clip-text text-transparent">
                {displayAmount}
              </span>
            </h2>

            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-sage-muted">
              {prizePool.subtitle}
            </p>

            {!prizePool.amount ? (
              <p className="mt-3 font-mono text-[11px] tracking-[0.16em] text-sage-dim uppercase">
                Official prize pool reveal coming soon
              </p>
            ) : null}
          </div>

          <div className="relative mt-12 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {prizePool.tiers.map((tier) => (
              <div
                key={tier.label}
                className="flex flex-col items-center rounded-2xl border border-emerald-400/14 bg-emerald-950/25 px-6 py-6 text-center backdrop-blur-sm transition-colors duration-300 hover:border-emerald-400/35"
              >
                <Award
                  className="h-5 w-5 text-emerald-400/90"
                  aria-hidden="true"
                />
                <h3 className="mt-3 font-display text-lg font-semibold text-sage-bright">
                  {tier.label}
                </h3>
                <p className="mt-1 text-xs text-sage-muted">{tier.detail}</p>
              </div>
            ))}
          </div>

          <div className="relative mt-10 flex justify-center">
            <ActionLink
              to={ROUTES.REGISTER}
              label="Claim Your Spot"
              variant="outline"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
