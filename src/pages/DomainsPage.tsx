import { Link } from "react-router-dom";
import { ArrowRight, GraduationCap, Layers } from "lucide-react";
import {
  buildDomainRoute,
  buildFirstYearRoute,
  ROUTES,
} from "@/constants/routes";
import {
  FIRST_YEAR_THEME,
  OFFICIAL_DOMAINS,
  getDomainProblemCount,
} from "@/data/problemStatements";
import {
  FIRST_YEAR_CATEGORY,
  FIRST_YEAR_PROBLEM_STATEMENTS,
} from "@/data/firstYearProblemStatements";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import {
  EnergyBoundary,
  EnergySparks,
  EnergyWires,
} from "@/components/ui/EnergyField";
import { domainStyleVars } from "@/lib/domainTheme";
import { useReveal } from "@/hooks/useReveal";

const DOMAINS_SPARKS = [
  { left: "5%", top: "22%", size: 2, delay: "0s", duration: "5.2s" },
  { left: "30%", top: "80%", size: 2.5, delay: "1.4s", duration: "6s" },
  { left: "62%", top: "12%", size: 2, delay: "2.6s", duration: "5.6s" },
  { left: "90%", top: "66%", size: 2.5, delay: "0.8s", duration: "6.4s" },
] as const;

const FIRST_YEAR_SPARKS = [
  { left: "10%", top: "30%", size: 2, delay: "0.4s", duration: "5.4s" },
  { left: "40%", top: "78%", size: 2.5, delay: "1.8s", duration: "6.2s" },
  { left: "72%", top: "18%", size: 2, delay: "2.9s", duration: "5.8s" },
  { left: "92%", top: "60%", size: 2, delay: "1.1s", duration: "6s" },
] as const;

export function DomainsPage() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      {/* Header Banner */}
      <section className="relative overflow-hidden pt-14 pb-16 sm:pt-20 sm:pb-20">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_66%_56%_at_78%_16%,rgba(36,110,76,0.4),rgba(8,44,28,0.2)_52%,transparent_80%)]"
          aria-hidden="true"
        />
        <div
          className="animate-aurora pointer-events-none absolute -top-24 -left-20 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.18),transparent_70%)] blur-[80px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-35"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-tech-dots opacity-45"
          aria-hidden="true"
        />
        <EnergyWires
          variant="corner-right"
          intensity={0.8}
          className="top-0 right-0 h-[26rem] w-[32rem] opacity-70"
        />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            items={[
              { label: "Home", to: ROUTES.HOME },
              { label: "Problem Statements" },
            ]}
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

          <h1 className="animate-hero-enter-delay-1 mt-6 max-w-4xl font-display text-4xl leading-[1.06] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl lg:text-6xl">
            Domains &amp;{" "}
            <span className="bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Problem Statements
            </span>
          </h1>

          <p className="animate-hero-enter-delay-2 mt-5 max-w-2xl text-base leading-relaxed text-sage-muted sm:text-lg">
            Five official tracks built around real-world challenges. Choose a
            domain, explore all 20 of its problem statements, and design a
            solution that matters.
          </p>

          <div className="animate-hero-enter-delay-3 mt-8 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-950/40 px-4 py-2 font-mono text-xs tracking-wide text-emerald-200">
              <Layers
                className="h-4 w-4 text-emerald-400"
                aria-hidden="true"
              />
              {OFFICIAL_DOMAINS.length} Official Domains
            </span>
            <span
              style={domainStyleVars(FIRST_YEAR_THEME)}
              className="domain-chip inline-flex items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs tracking-wide"
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />+{" "}
              {FIRST_YEAR_CATEGORY.code} Category
            </span>
          </div>
        </div>
      </section>

      {/* Five Image-Backed Domain Cards — each with its own identity colour */}
      <section
        ref={ref}
        className="relative flex-1 overflow-hidden border-t border-emerald-400/12 bg-[linear-gradient(160deg,#020c09_0%,#052018_40%,#03140f_100%)] py-16 sm:py-24"
      >
        <EnergyBoundary />
        <div
          className="pointer-events-none absolute inset-0 bg-circuit-lines opacity-60"
          aria-hidden="true"
        />
        <div
          className="animate-aurora-slow pointer-events-none absolute right-0 bottom-0 h-[26rem] w-[34rem] max-w-full rounded-full bg-[radial-gradient(ellipse,rgba(45,212,191,0.14),transparent_72%)] blur-[80px]"
          aria-hidden="true"
        />
        <EnergySparks sparks={DOMAINS_SPARKS} />
        <div
          className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
            isVisible ? "is-visible" : ""
          }`}
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-6">
            {OFFICIAL_DOMAINS.map((domain, index) => {
              const Icon = domain.icon;
              const count = getDomainProblemCount(domain.id);
              const desktopSpan =
                index < 3
                  ? "lg:col-span-2"
                  : index === 3
                    ? "lg:col-span-3"
                    : "md:col-span-2 lg:col-span-3";

              return (
                <Link
                  key={domain.id}
                  to={buildDomainRoute(domain.id)}
                  style={domainStyleVars(domain.theme)}
                  className={`domain-scope domain-card reveal-child group relative flex min-h-[24rem] flex-col justify-end overflow-hidden rounded-3xl border bg-forest-deep hover:-translate-y-1 ${desktopSpan}`}
                >
                  {/* Domain artwork */}
                  <img
                    src={domain.image}
                    alt={`${domain.name} domain illustration`}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover opacity-50 transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  {/* Emerald energy wash over the artwork */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(52,211,153,0.18),transparent_72%)]"
                  />
                  {/* Dark image overlay for readable typography */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#020705] via-[#020705]/80 to-[#020705]/25"
                  />
                  {/* Soft emerald wash */}
                  <div
                    aria-hidden="true"
                    className="domain-wash absolute inset-0 opacity-50 transition-opacity duration-500 group-hover:opacity-80"
                  />
                  {/* Top hover glow line in the domain colour */}
                  <span
                    aria-hidden="true"
                    className="domain-hairline pointer-events-none absolute inset-x-0 top-0 h-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />

                  {/* Top row: icon + code */}
                  <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-6 sm:p-7">
                    <div className="domain-icon-box icon-glow flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border backdrop-blur-sm">
                      <Icon
                        className="h-10 w-10"
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                    </div>
                    <span className="domain-chip rounded-full border bg-[#020a07]/75 px-3 py-1 font-mono text-[11px] font-medium tracking-[0.16em] backdrop-blur-sm">
                      {domain.code}
                    </span>
                  </div>

                  {/* Bottom content */}
                  <div className="relative p-6 sm:p-7">
                    <h2 className="font-display text-2xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-emerald-200">
                      {domain.name}
                    </h2>

                    <p
                      className="mt-2 text-sm font-medium"
                      style={{ color: "var(--d-primary)" }}
                    >
                      {domain.tagline}
                    </p>

                    <p className="mt-3 text-sm leading-relaxed text-sage-muted">
                      {domain.description}
                    </p>

                    <div
                      className="mt-6 flex items-center justify-between border-t pt-5"
                      style={{ borderColor: "rgb(var(--d-rgb) / 0.2)" }}
                    >
                      <span
                        className="font-mono text-xs font-medium tracking-wide"
                        style={{ color: "var(--d-primary)" }}
                      >
                        {count} Problem Statements
                      </span>
                      <span className="domain-button inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium">
                        <span>Explore</span>
                        <ArrowRight
                          className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Separate First Year – UI-Based Innovation Challenge category (NOT a sixth official domain) */}
      <section
        aria-labelledby="first-year-category-heading"
        style={domainStyleVars(FIRST_YEAR_THEME)}
        className="domain-scope relative overflow-hidden border-t border-amber-300/15 bg-[linear-gradient(150deg,#0c0803_0%,#171104_48%,#0a0703_100%)] py-16 sm:py-24"
      >
        <EnergyBoundary />
        <div
          className="animate-aurora pointer-events-none absolute top-1/2 left-1/2 h-[24rem] w-[42rem] max-w-[130vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(251,191,36,0.14),transparent_72%)] blur-[90px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-tech-dots opacity-35"
          aria-hidden="true"
        />
        <EnergySparks sparks={FIRST_YEAR_SPARKS} rgb={FIRST_YEAR_THEME.rgb} />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs font-medium tracking-[0.22em] text-amber-300/90 uppercase">
                Separate Category · First-Year Students Only
              </p>
              <h2
                id="first-year-category-heading"
                className="mt-2 font-display text-2xl font-semibold tracking-tight text-sage-bright sm:text-3xl"
              >
                {FIRST_YEAR_CATEGORY.name}
              </h2>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-300/25 bg-amber-950/35 px-4 py-2 font-mono text-xs tracking-wide text-amber-100">
              <GraduationCap
                className="h-4 w-4 text-amber-300"
                aria-hidden="true"
              />
              Exclusively for First-Year Students
            </span>
          </div>

          <Link
            to={buildFirstYearRoute()}
            className="domain-card group relative mt-8 flex flex-col justify-between gap-8 overflow-hidden rounded-3xl border border-amber-300/25 bg-[linear-gradient(135deg,#1a1204_0%,#0e0a04_55%,#050302_100%)] p-7 hover:-translate-y-1 sm:p-10"
          >
            {/* Luminous amber corner glow */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-amber-400/14 blur-3xl transition-opacity duration-500 group-hover:bg-amber-300/22"
            />
            <span
              aria-hidden="true"
              className="domain-hairline pointer-events-none absolute inset-x-0 top-0 h-px"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-orange-500/10 blur-3xl"
            />

            <div className="relative flex flex-wrap items-start justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="domain-icon-box icon-glow flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border">
                  <GraduationCap
                    className="h-10 w-10"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <span className="rounded-full border border-amber-300/30 bg-[#150f04]/80 px-3 py-1 font-mono text-[11px] font-medium tracking-[0.16em] text-amber-200">
                    {FIRST_YEAR_CATEGORY.code}
                  </span>
                  <p className="mt-2 font-mono text-[11px] tracking-[0.16em] text-amber-200/70 uppercase">
                    Separate category · not an official domain
                  </p>
                </div>
              </div>
              <p className="font-mono text-xs font-medium tracking-[0.14em] text-amber-200/90 uppercase">
                First-Year Students Only
              </p>
            </div>

            <div className="relative max-w-3xl">
              <h3 className="font-display text-3xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-amber-100 sm:text-4xl">
                {FIRST_YEAR_CATEGORY.shortName}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-sage-muted sm:text-base">
                {FIRST_YEAR_CATEGORY.description}
              </p>
            </div>

            <div className="relative flex flex-wrap items-center justify-between gap-4 border-t border-amber-300/15 pt-6">
              <span className="font-mono text-xs font-medium tracking-wide text-amber-200">
                {FIRST_YEAR_PROBLEM_STATEMENTS.length} Problem Statements
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 px-5 py-2 text-sm font-bold tracking-wide text-amber-950 uppercase shadow-[0_0_22px_-4px_rgba(251,191,36,0.8)] transition-all duration-300 group-hover:shadow-[0_0_30px_-2px_rgba(251,191,36,1)]">
                <span>Explore</span>
                <ArrowRight
                  className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
