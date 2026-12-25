import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { DOMAIN_PREVIEWS } from '@/data/home';
import { ActionLink } from '@/components/ui/ActionLink';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useReveal } from '@/hooks/useReveal';

export function DomainsPreview() {
  const { ref, isVisible } = useReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      id="domains-preview"
      className="relative overflow-hidden bg-[#030a07]/70 py-24 sm:py-32"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-55"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/18 to-transparent" aria-hidden="true" />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? 'is-visible' : ''
        }`}
      >
        <SectionHeading
          eyebrow="02 // Challenge Domains"
          title="Four arenas. Endless room to innovate."
          description="A preview of the core tracks shaping UDBHAV 2K27. Explore the full catalog of domains and challenge briefs on the Domains page."
          action={
            <ActionLink
              to={ROUTES.DOMAINS}
              label="Explore All Domains"
              variant="inline"
            />
          }
        />

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
          {DOMAIN_PREVIEWS.map((domain) => {
            const Icon = domain.icon;
            return (
              <Link
                key={domain.id}
                to={ROUTES.DOMAINS}
                className="surface-card group relative flex h-full flex-col overflow-hidden rounded-2xl p-6 hover:-translate-y-1 sm:p-7"
              >
                {/* Top hover glow line */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <div className="flex items-start justify-between">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-500/10 text-emerald-300 transition-all duration-300 group-hover:border-emerald-400/45 group-hover:bg-emerald-500/18 group-hover:shadow-[0_0_24px_-6px_rgba(16,185,129,0.7)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] tracking-[0.18em] text-sage-dim">
                    {domain.code}
                  </span>
                </div>

                <h3 className="mt-6 font-display text-xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-emerald-200">
                  {domain.title}
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-sage-muted">
                  {domain.summary}
                </p>

                <div className="mt-6 inline-flex items-center gap-1.5 font-mono text-[11px] font-medium tracking-[0.14em] text-emerald-400/80 uppercase transition-colors group-hover:text-emerald-300">
                  <span>View Track</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
