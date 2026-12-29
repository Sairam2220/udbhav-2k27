import { useMemo, useState } from "react";
import { Search, SearchX } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { DomainCards } from "@/components/ui/DomainCards";
import { ProblemStatementList } from "@/components/ui/ProblemStatementList";
import { domainStyleVars } from "@/lib/domainTheme";

const ALL = "all";

/**
 * Problem Statements — the five domains first, as cards, then one full section
 * per domain listing its statements one after the other. A card jumps to its
 * domain's section. Search and the domain filter narrow the rows, and hide the
 * cards so the matches come straight after the search field.
 */
export function DomainsPage() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(ALL);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EVENT_DOMAINS.filter((d) => selected === ALL || d.id === selected)
      .map((domain) => ({
        domain,
        rows: q
          ? domain.problemStatements.filter(
              (ps) =>
                ps.id.toLowerCase().includes(q) ||
                ps.title.toLowerCase().includes(q),
            )
          : domain.problemStatements,
      }))
      .filter((section) => section.rows.length > 0);
  }, [query, selected]);

  const total = sections.reduce((sum, s) => sum + s.rows.length, 0);
  const isFiltered = query.trim() !== "" || selected !== ALL;

  return (
    <div className="relative flex flex-1 flex-col">
      <section className="relative pt-8 pb-10 sm:pt-10">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            items={[
              { label: "Home", to: ROUTES.HOME },
              { label: "Problem Statements" },
            ]}
          />
          <h1 className="font-display text-4xl leading-[1.06] font-bold tracking-[-0.02em] text-white sm:text-5xl lg:text-6xl">
            Problem Statements
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-sage-bright/90 sm:text-lg">
            Choose a domain to jump to its problem statements, or scroll through
            all five one after the other.
          </p>

          <div className="relative mt-7 max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-emerald-200"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search problem statements"
              placeholder="Search by PS ID or name"
              className="w-full rounded-full border border-emerald-300/35 bg-[#06251b]/80 py-3 pr-4 pl-12 text-sm text-white placeholder:text-sage-muted focus:border-emerald-300/80 focus:ring-2 focus:ring-emerald-400/40 focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by domain"
            className="mt-4 flex flex-wrap gap-2.5"
          >
            {[{ id: ALL, name: "All Domains" }, ...EVENT_DOMAINS].map((d) => {
              const active = selected === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(d.id)}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "border-emerald-300 bg-emerald-400 text-emerald-950"
                      : "border-emerald-300/35 bg-[#06251b]/80 text-sage-bright hover:border-emerald-300/80"
                  }`}
                >
                  {d.name}
                </button>
              );
            })}
          </div>
          <p role="status" className="mt-4 min-h-5 text-sm text-sage-muted">
            {isFiltered
              ? `${total} matching problem statement${total === 1 ? "" : "s"}`
              : ""}
          </p>
        </div>
      </section>

      {!isFiltered && (
        <section aria-label="Domains" className="relative pb-20 sm:pb-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <DomainCards
              linkTo={(domain) => `${ROUTES.DOMAINS}#domain-${domain.id}`}
            />
          </div>
        </section>
      )}

      {sections.length === 0 ? (
        <div className="mx-auto flex max-w-xl flex-1 flex-col items-center px-5 pt-6 pb-24 text-center">
          <SearchX className="h-12 w-12 text-emerald-300" aria-hidden="true" />
          <h2 className="mt-4 font-display text-xl font-semibold text-white">
            No problem statements match
          </h2>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSelected(ALL);
            }}
            className="mt-4 rounded-full border border-emerald-300/50 px-5 py-2.5 text-sm font-medium text-emerald-100 hover:border-emerald-200 hover:text-white"
          >
            Clear search and filter
          </button>
        </div>
      ) : (
        <div className="space-y-20 pb-20 sm:space-y-28 sm:pb-28">
          {sections.map(({ domain, rows }, index) => {
            const Icon = domain.icon;
            const headingId = `domain-${domain.id}-heading`;
            return (
              <section
                key={domain.id}
                id={`domain-${domain.id}`}
                aria-labelledby={headingId}
                style={domainStyleVars(domain.theme)}
                className="domain-scope relative scroll-mt-24"
              >
                <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
                  <div className="relative isolate overflow-hidden rounded-3xl">
                    <img
                      src={domain.image}
                      alt=""
                      loading={index === 0 ? "eager" : "lazy"}
                      decoding="async"
                      className="domain-banner-image absolute inset-y-0 right-0 -z-10 h-full w-full object-cover md:w-3/5"
                    />
                    <div className="domain-banner-veil absolute inset-0 -z-10" />
                    <div className="flex min-h-[13rem] items-end gap-4 p-6 sm:min-h-[15rem] sm:p-9">
                      <Icon
                        className="mb-0.5 h-11 w-11 shrink-0 sm:h-14 sm:w-14"
                        style={{ color: "var(--d-primary)" }}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <div className="max-w-md">
                        <h2
                          id={headingId}
                          className="font-display text-2xl leading-tight font-bold text-white sm:text-4xl"
                        >
                          {domain.name}
                        </h2>
                        <p className="mt-1.5 text-[15px] text-sage-bright/90">
                          {domain.tagline}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3">
                    <ProblemStatementList items={rows} label={domain.name} />
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
