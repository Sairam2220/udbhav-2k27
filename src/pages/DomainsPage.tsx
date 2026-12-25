import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Layers } from 'lucide-react';
import { buildDomainRoute, ROUTES } from '@/constants/routes';
import {
  ALL_PROBLEM_STATEMENTS,
  OFFICIAL_DOMAINS,
  getDomainProblemCount,
} from '@/data/problemStatements';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { useReveal } from '@/hooks/useReveal';

export function DomainsPage() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      {/* Header Banner */}
      <section className="relative overflow-hidden pt-14 pb-16 sm:pt-20 sm:pb-20">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_66%_56%_at_78%_16%,rgba(30,86,59,0.34),rgba(6,36,24,0.18)_52%,transparent_80%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_48%_42%_at_18%_64%,rgba(14,74,48,0.2),transparent_72%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-35"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            items={[{ label: 'Home', to: ROUTES.HOME }, { label: 'Domains' }]}
          />

          <div className="animate-hero-enter inline-flex items-center gap-2.5 rounded-full border border-emerald-400/25 bg-emerald-950/45 px-4 py-1.5 backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-200 uppercase">
              UDBHAV 2K27 · Innovation Tracks
            </span>
          </div>

          <h1 className="animate-hero-enter-delay-1 mt-6 max-w-3xl font-display text-4xl leading-[1.06] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl lg:text-6xl">
            Explore the{' '}
            <span className="bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Domains
            </span>
          </h1>

          <p className="animate-hero-enter-delay-2 mt-5 max-w-2xl text-base leading-relaxed text-sage-muted sm:text-lg">
            Five curated tracks built around real-world engineering challenges.
            Select any domain to inspect its problem statements, choose a
            challenge that matters, and engineer a meaningful solution.
          </p>

          {/* Compact overview pills */}
          <div className="animate-hero-enter-delay-3 mt-8 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-950/40 px-4 py-2 font-mono text-xs tracking-wide text-emerald-200">
              <Layers className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              {OFFICIAL_DOMAINS.length} Official Domains
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-950/40 px-4 py-2 font-mono text-xs tracking-wide text-emerald-200">
              <FileText className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              {ALL_PROBLEM_STATEMENTS.length} Problem Statements
            </span>
          </div>
        </div>
      </section>

      {/* Five Domain Cards Grid (balanced 3 + 2 on desktop, 2-col on tablet, 1-col on mobile) */}
      <section
        ref={ref}
        className="relative flex-1 overflow-hidden border-t border-emerald-400/12 bg-[#030b07]/60 py-16 sm:py-24"
      >
        <div
          className={`reveal mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
            isVisible ? 'is-visible' : ''
          }`}
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-6">
            {OFFICIAL_DOMAINS.map((domain, index) => {
              const Icon = domain.icon;
              const count = getDomainProblemCount(domain.id);
              const desktopSpan =
                index < 3
                  ? 'lg:col-span-2'
                  : index === 3
                    ? 'lg:col-span-3'
                    : 'md:col-span-2 lg:col-span-3';

              return (
                <Link
                  key={domain.id}
                  to={buildDomainRoute(domain.id)}
                  className={`surface-card group relative flex flex-col overflow-hidden rounded-3xl p-7 hover:-translate-y-1 sm:p-8 ${desktopSpan}`}
                >
                  {/* Subtle domain accent wash */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${domain.accentGradient} opacity-45 transition-opacity duration-500 group-hover:opacity-85`}
                  />
                  {/* Top glowing hairline on hover */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/75 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />

                  <div className="relative flex items-start justify-between gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/30 bg-[#04140d]/85 text-emerald-300 shadow-[0_0_24px_-8px_rgba(34,197,94,0.55)] transition-all duration-300 group-hover:border-emerald-300/70 group-hover:bg-emerald-500/15 group-hover:text-white group-hover:shadow-[0_0_32px_-4px_rgba(74,222,128,0.75)]">
                      <Icon className="h-6 w-6" strokeWidth={1.7} aria-hidden="true" />
                    </div>
                    <span className="rounded-full border border-emerald-400/20 bg-[#020a07]/75 px-3 py-1 font-mono text-[11px] font-medium tracking-[0.16em] text-emerald-300">
                      {domain.code}
                    </span>
                  </div>

                  <h2 className="relative mt-6 font-display text-2xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-emerald-200">
                    {domain.name}
                  </h2>

                  <p className="relative mt-2 text-sm font-medium text-emerald-300/85">
                    {domain.tagline}
                  </p>

                  <p className="relative mt-3 flex-1 text-sm leading-relaxed text-sage-muted">
                    {domain.description}
                  </p>

                  {/* Focus tags */}
                  <div className="relative mt-6 flex flex-wrap gap-2">
                    {domain.focusAreas.map((area) => (
                      <span
                        key={area}
                        className="rounded-full border border-emerald-400/14 bg-[#030e09]/80 px-2.5 py-1 text-[11px] text-sage-muted"
                      >
                        {area}
                      </span>
                    ))}
                  </div>

                  <div className="relative mt-7 flex items-center justify-between border-t border-emerald-400/12 pt-5">
                    <span className="font-mono text-xs font-medium tracking-wide text-emerald-200">
                      {count} Problem Statements
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-300 transition-colors group-hover:text-white">
                      <span>Explore</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
