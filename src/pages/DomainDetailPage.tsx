import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  buildDomainRoute,
  buildProblemStatementRoute,
  ROUTES,
} from '@/constants/routes';
import {
  DIFFICULTY_LEVELS,
  OFFICIAL_DOMAINS,
  getDomainById,
  getProblemStatementsByDomain,
  type DifficultyFilter,
} from '@/data/problemStatements';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { DifficultyBadge } from '@/components/ui/DifficultyBadge';

export function DomainDetailPage() {
  const { domainId } = useParams<{ domainId: string }>();
  const domain = getDomainById(domainId);

  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('All');

  const allDomainStatements = useMemo(
    () => (domain ? getProblemStatementsByDomain(domain.id) : []),
    [domain]
  );

  const filteredStatements = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return allDomainStatements.filter((ps) => {
      const matchesDifficulty =
        difficulty === 'All' || ps.difficulty === difficulty;
      const matchesQuery =
        trimmed === '' ||
        ps.id.toLowerCase().includes(trimmed) ||
        ps.title.toLowerCase().includes(trimmed);
      return matchesDifficulty && matchesQuery;
    });
  }, [allDomainStatements, query, difficulty]);

  if (!domain) {
    return (
      <section className="relative flex flex-1 items-center overflow-hidden py-24 sm:py-32">
        <div className="mx-auto w-full max-w-2xl px-5 sm:px-8">
          <div className="surface-card rounded-3xl p-8 text-center sm:p-12">
            <AlertCircle
              className="mx-auto h-10 w-10 text-emerald-400"
              aria-hidden="true"
            />
            <h1 className="mt-5 font-display text-3xl font-semibold text-sage-bright">
              Domain Not Found
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-sage-muted">
              We could not find a domain matching &ldquo;{domainId}&rdquo;.
              Please choose one of the five official UDBHAV 2K27 domains.
            </p>
            <div className="mt-7">
              <Link
                to={ROUTES.DOMAINS}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to All Domains
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const DomainIcon = domain.icon;
  const hasActiveFilters = query.trim() !== '' || difficulty !== 'All';

  const resetFilters = () => {
    setQuery('');
    setDifficulty('All');
  };

  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      {/* Domain Hero Header */}
      <section className="relative overflow-hidden pt-14 pb-12 sm:pt-20 sm:pb-16">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_66%_56%_at_76%_16%,rgba(30,86,59,0.34),rgba(6,36,24,0.18)_52%,transparent_80%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-30"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            items={[
              { label: 'Home', to: ROUTES.HOME },
              { label: 'Domains', to: ROUTES.DOMAINS },
              { label: domain.shortName },
            ]}
          />

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300 shadow-[0_0_26px_-8px_rgba(34,197,94,0.6)]">
                  <DomainIcon className="h-6 w-6" strokeWidth={1.7} aria-hidden="true" />
                </div>
                <div>
                  <span className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
                    Track · {domain.code}
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-emerald-200/85">
                    {allDomainStatements.length} Problem Statements
                  </p>
                </div>
              </div>

              <h1 className="mt-6 font-display text-3xl leading-[1.08] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl">
                {domain.name}
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-sage-muted sm:text-[1.05rem]">
                {domain.description}
              </p>
            </div>

            <Link
              to={ROUTES.DOMAINS}
              className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/40 px-4 py-2 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-300/60 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              All Domains
            </Link>
          </div>

          {/* Quick domain switcher */}
          <div className="mt-9 flex flex-wrap gap-2">
            {OFFICIAL_DOMAINS.map((item) => {
              const isCurrent = item.id === domain.id;
              return (
                <Link
                  key={item.id}
                  to={buildDomainRoute(item.id)}
                  onClick={resetFilters}
                  className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-wide transition-colors ${
                    isCurrent
                      ? 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100'
                      : 'border-emerald-400/15 bg-[#04120b]/70 text-sage-muted hover:border-emerald-400/40 hover:text-emerald-200'
                  }`}
                >
                  {item.code}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Search, Difficulty Filter & Problem Statement Cards */}
      <section className="relative flex-1 border-t border-emerald-400/12 bg-[#030b07]/60 py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          {/* Controls bar */}
          <div className="surface-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Search input */}
            <div className="relative flex-1 lg:max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-emerald-400/70"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by PS ID or title..."
                aria-label="Search problem statements by ID or title"
                className="w-full rounded-xl border border-emerald-400/20 bg-[#020906]/90 py-2.5 pr-4 pl-10 text-sm text-sage-bright placeholder:text-sage-dim transition-colors focus:border-emerald-300/65 focus:outline-none"
              />
            </div>

            {/* Difficulty filter buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.14em] text-sage-dim uppercase">
                <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400/80" aria-hidden="true" />
                Difficulty:
              </span>
              {DIFFICULTY_LEVELS.map((level) => {
                const active = difficulty === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    aria-pressed={active}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                      active
                        ? 'border-emerald-300/70 bg-emerald-500/20 text-emerald-100 shadow-[0_0_16px_-6px_rgba(52,211,153,0.7)]'
                        : 'border-emerald-400/15 bg-[#020a07]/70 text-sage-muted hover:border-emerald-400/40 hover:text-emerald-200'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Count & Reset row */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-sage-dim sm:text-sm">
            <p>
              Showing{' '}
              <span className="font-mono font-medium text-emerald-300">
                {filteredStatements.length}
              </span>{' '}
              of{' '}
              <span className="font-mono font-medium text-sage-bright">
                {allDomainStatements.length}
              </span>{' '}
              problem statements
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 font-medium text-emerald-300 transition-colors hover:text-emerald-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset filters
              </button>
            ) : null}
          </div>

          {/* Empty state OR PS Grid */}
          {filteredStatements.length === 0 ? (
            <div className="surface-card mt-8 flex flex-col items-center rounded-3xl px-6 py-16 text-center">
              <Search
                className="h-10 w-10 text-emerald-400/60"
                aria-hidden="true"
              />
              <h2 className="mt-4 font-display text-xl font-semibold text-sage-bright">
                No matching problem statements
              </h2>
              <p className="mt-2 max-w-md text-sm text-sage-muted">
                No statements in {domain.shortName} match your current search or
                difficulty filter. Try another keyword or clear your filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Clear Search &amp; Filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredStatements.map((ps) => (
                <article
                  key={ps.id}
                  className="surface-card group relative flex h-full flex-col overflow-hidden rounded-2xl p-6 hover:-translate-y-0.5 sm:p-7"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/55 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <span className="rounded-lg border border-emerald-400/20 bg-[#020a07]/85 px-2.5 py-1 font-mono text-[11px] font-medium tracking-[0.12em] text-emerald-300">
                      {ps.id}
                    </span>
                    <DifficultyBadge level={ps.difficulty} />
                  </div>

                  <h2 className="mt-4 font-display text-xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-emerald-200">
                    {ps.title}
                  </h2>

                  <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-sage-muted">
                    {ps.description}
                  </p>

                  {ps.suggestedTech && ps.suggestedTech.length > 0 ? (
                    <div className="mt-5 flex flex-wrap gap-1.5">
                      {ps.suggestedTech.slice(0, 3).map((tech) => (
                        <span
                          key={tech}
                          className="rounded-full border border-emerald-400/12 bg-emerald-950/35 px-2.5 py-0.5 text-[11px] text-sage-dim"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-6 border-t border-emerald-400/10 pt-4">
                    <Link
                      to={buildProblemStatementRoute(ps.id)}
                      className="inline-flex items-center gap-2 text-sm font-medium text-emerald-300 transition-colors hover:text-white"
                    >
                      <span>View Problem</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
