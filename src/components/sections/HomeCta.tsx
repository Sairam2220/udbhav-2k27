import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { ActionLink } from "@/components/ui/ActionLink";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

/** Special Prizes: the prize pool and what it covers. */
export function HomeCta() {
  const { ref, isVisible } = useReveal<HTMLElement>();
  const { prizePool } = siteConfig;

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
        <p className="mt-1 bg-gradient-to-b from-white via-emerald-100 to-emerald-400 bg-clip-text pb-2 font-display text-7xl leading-none font-bold tracking-tight text-transparent drop-shadow-[0_0_40px_rgba(52,211,153,0.35)] sm:text-8xl lg:text-9xl">
          {prizePool.amount ?? prizePool.teaserLabel}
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
          <ActionLink
            to={ROUTES.REGISTER}
            label="Register for UDBHAV 2K27"
            variant="primary"
          />
        </div>
      </div>
    </section>
  );
}
