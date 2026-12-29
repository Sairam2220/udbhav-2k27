import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  GraduationCap,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import { buildFirstYearPsRoute, ROUTES } from "@/constants/routes";
import {
  FIRST_YEAR_CATEGORY,
  FIRST_YEAR_PROBLEM_STATEMENTS,
  FIRST_YEAR_THEMES,
} from "@/data/firstYearProblemStatements";
import { FIRST_YEAR_EMERALD_THEME } from "@/data/problemStatements";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProblemStatementList } from "@/components/ui/ProblemStatementList";
import { EnergySparks, EnergyWires } from "@/components/ui/EnergyField";
import { domainStyleVars } from "@/lib/domainTheme";

const FIRST_YEAR_LIST_SPARKS = [
  { left: "8%", top: "20%", size: 2, delay: "0s", duration: "5.4s" },
  { left: "34%", top: "76%", size: 2.5, delay: "1.6s", duration: "6.2s" },
  { left: "64%", top: "12%", size: 2, delay: "2.8s", duration: "5.8s" },
  { left: "90%", top: "58%", size: 2, delay: "1s", duration: "6s" },
] as const;

/**
 * First Year – UI-Based Innovation Challenge
 * Dedicated listing page for the separate first-year category (20 problem
 * statements). Uses the same dark emerald identity as the rest of the site.
 */
export function FirstYearPage() {
  const [query, setQuery] = useState("");

  // Start fresh whenever the user returns to this page.
  useEffect(() => {
    setQuery("");
  }, []);

  const filteredStatements = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (trimmed === "") return FIRST_YEAR_PROBLEM_STATEMENTS;
    return FIRST_YEAR_PROBLEM_STATEMENTS.filter(
      (ps) =>
        ps.id.toLowerCase().includes(trimmed) ||
        ps.title.toLowerCase().includes(trimmed) ||
        ps.description.toLowerCase().includes(trimmed),
    );
  }, [query]);

  const hasActiveSearch = query.trim() !== "";

  // Group filtered statements by theme for a clean, organised listing.
  const grouped = useMemo(
    () =>
      FIRST_YEAR_THEMES.map((theme) => ({
        theme,
        items: filteredStatements.filter((ps) => ps.themeId === theme.id),
      })).filter((group) => group.items.length > 0),
    [filteredStatements],
  );

  return (
    <div
      className="domain-scope relative flex flex-1 flex-col"
      style={domainStyleVars(FIRST_YEAR_EMERALD_THEME)}
    >
      {/* Header Banner — dark emerald atmosphere, consistent with the site */}
      <section className="relative overflow-hidden pt-8 pb-12 sm:pt-10 sm:pb-14">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_66%_56%_at_78%_14%,rgba(36,110,76,0.16),rgba(8,44,28,0.1)_52%,transparent_80%)]"
          aria-hidden="true"
        />
        <div
          className="animate-aurora pointer-events-none absolute -top-24 -left-16 h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,rgba(52,211,153,0.06),transparent_70%)] blur-[80px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-25"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-tech-dots opacity-35"
          aria-hidden="true"
        />
        <EnergyWires
          variant="corner-right"
          intensity={0.75}
          className="top-0 right-0 h-[24rem] w-[30rem] opacity-60"
        />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            items={[
              { label: "Home", to: ROUTES.HOME },
              { label: "Problem Statements", to: ROUTES.DOMAINS },
              { label: FIRST_YEAR_CATEGORY.code },
            ]}
          />

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="animate-hero-enter inline-flex items-center gap-2.5 rounded-full border border-emerald-400/25 bg-emerald-950/45 px-4 py-1.5 backdrop-blur-md">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-200 uppercase">
                  First-Year Students Only
                </span>
              </div>

              <div className="mt-6 flex items-center gap-4">
                <div className="domain-icon-box icon-glow flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border">
                  <GraduationCap
                    className="h-9 w-9"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <span className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-300/90 uppercase">
                    {FIRST_YEAR_CATEGORY.code}
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-emerald-200/85">
                    {FIRST_YEAR_PROBLEM_STATEMENTS.length} Problem Statements
                  </p>
                </div>
              </div>

              <h1 className="animate-hero-enter-delay-1 mt-5 font-display text-3xl leading-[1.1] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl">
                First-Year{" "}
                <span className="bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
                  UI/UX Track
                </span>
              </h1>

              <p className="animate-hero-enter-delay-2 mt-4 max-w-2xl text-base leading-relaxed text-sage-muted sm:text-[1.05rem]">
                {FIRST_YEAR_CATEGORY.description}
              </p>

              <p className="animate-hero-enter-delay-2 mt-3 inline-flex items-center gap-2 text-sm font-medium text-emerald-200/90">
                <Sparkles
                  className="h-5 w-5 text-emerald-300"
                  aria-hidden="true"
                />
                {FIRST_YEAR_CATEGORY.audience} — this category is exclusively
                for first-year students.
              </p>
            </div>

            <Link
              to={ROUTES.DOMAINS}
              className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/40 px-4 py-2 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-300/60 hover:text-white"
            >
              <ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" />
              All Domains
            </Link>
          </div>
        </div>
      </section>

      {/* Search & Problem Statement Listings */}
      <section className="relative flex-1 surface-mist py-12 sm:py-16">
        <div
          className="pointer-events-none absolute inset-0 bg-circuit-lines opacity-40"
          aria-hidden="true"
        />
        <div
          className="animate-aurora-slow pointer-events-none absolute -bottom-16 left-1/4 h-[24rem] w-[34rem] max-w-full rounded-full bg-[radial-gradient(ellipse,rgba(52,211,153,0.12),transparent_72%)] blur-[80px]"
          aria-hidden="true"
        />
        <EnergySparks sparks={FIRST_YEAR_LIST_SPARKS} />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          {/* Search bar */}
          <div className="surface-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
            <div className="relative w-full lg:max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-emerald-300/75"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by PS ID or title..."
                aria-label="Search first year problem statements by ID or title"
                className="w-full rounded-xl border border-emerald-400/20 bg-[#03100a]/90 py-2.5 pr-4 pl-11 text-sm text-sage-bright placeholder:text-sage-dim transition-colors focus:border-emerald-400/65 focus:outline-none"
              />
            </div>
          </div>

          {/* Count & Reset row */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-sage-dim sm:text-sm">
            <p>
              Showing{" "}
              <span className="font-mono font-medium text-emerald-300">
                {filteredStatements.length}
              </span>{" "}
              of{" "}
              <span className="font-mono font-medium text-sage-bright">
                {FIRST_YEAR_PROBLEM_STATEMENTS.length}
              </span>{" "}
              problem statements
            </p>
            {hasActiveSearch ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="inline-flex items-center gap-1.5 font-medium text-emerald-300 transition-colors hover:text-emerald-200"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Clear search
              </button>
            ) : null}
          </div>

          {/* Empty state OR grouped listings — all 20 statements are shown */}
          {filteredStatements.length === 0 ? (
            <div className="surface-card mt-8 flex flex-col items-center rounded-3xl px-6 py-16 text-center">
              <Search
                className="h-10 w-10 text-emerald-300/60"
                aria-hidden="true"
              />
              <h2 className="mt-4 font-display text-xl font-semibold text-sage-bright">
                No matching problem statements
              </h2>
              <p className="mt-2 max-w-md text-sm text-sage-muted">
                No First Year statements match your search. Try another keyword
                or clear the search.
              </p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-100 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                Clear Search
              </button>
            </div>
          ) : (
            <div className="mt-10 space-y-12">
              {grouped.map(({ theme, items }) => (
                <div key={theme.id}>
                  <div className="flex items-center gap-3">
                    <span
                      className="h-px w-8 bg-gradient-to-r from-emerald-300/70 to-transparent"
                      aria-hidden="true"
                    />
                    <h2 className="font-mono text-xs font-medium tracking-[0.22em] text-emerald-300/90 uppercase">
                      {theme.name}
                    </h2>
                  </div>

                  <div className="mt-2">
                    <ProblemStatementList
                      items={items.map((ps) => ({
                        id: ps.id,
                        title: ps.title,
                        to: buildFirstYearPsRoute(ps.id),
                      }))}
                      label={theme.name}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
