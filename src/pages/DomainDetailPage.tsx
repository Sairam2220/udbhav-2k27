import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, RotateCcw, Search } from "lucide-react";
import { buildProblemStatementRoute, ROUTES } from "@/constants/routes";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import {
  getDomainById,
  getProblemStatementsByDomain,
} from "@/data/problemStatements";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProblemStatementList } from "@/components/ui/ProblemStatementList";
import { EnergySparks, EnergyWires } from "@/components/ui/EnergyField";
import { domainStyleVars } from "@/lib/domainTheme";
import { useReveal } from "@/hooks/useReveal";

const DETAIL_SPARKS = [
  { left: "6%", top: "24%", size: 2, delay: "0s", duration: "5.4s" },
  { left: "28%", top: "74%", size: 2.5, delay: "1.5s", duration: "6.2s" },
  { left: "58%", top: "14%", size: 2, delay: "2.7s", duration: "5.8s" },
  { left: "84%", top: "64%", size: 2.5, delay: "0.9s", duration: "6.6s" },
] as const;

export function DomainDetailPage() {
  const { domainId } = useParams<{ domainId: string }>();
  const domain = getDomainById(domainId);

  const [query, setQuery] = useState("");
  const { ref: listRef, isVisible: listVisible } =
    useReveal<HTMLDivElement>(0.03);
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    if (listVisible) setHasEntered(true);
  }, [listVisible]);

  // Scope search state to the current domain: switching domains starts fresh.
  useEffect(() => {
    setQuery("");
  }, [domainId]);

  const allDomainStatements = useMemo(
    () => (domain ? getProblemStatementsByDomain(domain.id) : []),
    [domain],
  );

  const filteredStatements = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (trimmed === "") return allDomainStatements;
    return allDomainStatements.filter(
      (ps) =>
        ps.id.toLowerCase().includes(trimmed) ||
        ps.title.toLowerCase().includes(trimmed),
    );
  }, [allDomainStatements, query]);

  if (!domain) {
    return (
      <section className="relative flex flex-1 items-center overflow-hidden py-24 sm:py-32">
        <div className="mx-auto w-full max-w-2xl px-5 sm:px-8">
          <div className="surface-card rounded-3xl p-8 text-center sm:p-12">
            <AlertCircle
              className="mx-auto h-14 w-14 text-emerald-400"
              aria-hidden="true"
            />
            <h1 className="mt-5 font-display text-3xl font-semibold text-sage-bright">
              Domain Not Found
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-sage-muted">
              We could not find a domain matching &ldquo;{domainId}&rdquo;.
              Please choose one of the UDBHAV 2K27 domains.
            </p>
            <div className="mt-7">
              <Link
                to={ROUTES.DOMAINS}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                Back to All Domains
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const DomainIcon = domain.icon;
  const hasActiveSearch = query.trim() !== "";

  return (
    <div
      className="domain-scope relative flex flex-1 flex-col"
      style={domainStyleVars(domain.theme)}
    >
      {/* Domain Hero Header */}
      <section className="relative overflow-hidden pt-8 pb-12 sm:pt-10 sm:pb-14">
        {/* Domain image, clear on the right with a veil behind the text */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${domain.image}')` }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[#03140d]/80 md:bg-transparent md:bg-gradient-to-r md:from-[#03140d] md:from-15% md:via-[#03140d]/80 md:via-45% md:to-[#03140d]/15"
          aria-hidden="true"
        />
        {/* Domain-coloured atmospheric wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-90"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 70% 60% at 78% 12%, rgb(var(--d-rgb) / 0.2), transparent 72%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-25"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-tech-dots opacity-40"
          aria-hidden="true"
        />
        <div
          className="animate-aurora pointer-events-none absolute top-0 right-1/4 h-[24rem] w-[24rem] rounded-full blur-[70px]"
          aria-hidden="true"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgb(var(--d-rgb) / 0.2), transparent 70%)",
          }}
        />
        <EnergyWires
          variant="corner-right"
          intensity={0.85}
          className="top-0 right-0 h-[24rem] w-[30rem] opacity-70"
        />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            items={[
              { label: "Home", to: ROUTES.HOME },
              { label: "Problem Statements", to: ROUTES.DOMAINS },
              { label: domain.shortName },
            ]}
          />

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex items-center gap-4">
                <div className="domain-icon-box flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border">
                  <DomainIcon
                    className="h-9 w-9"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <span
                    className="font-mono text-xs font-medium tracking-[0.2em] uppercase"
                    style={{ color: "var(--d-primary)" }}
                  >
                    Track · {domain.code}
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-sage-bright/80">
                    {allDomainStatements.length} Problem Statements
                  </p>
                </div>
              </div>

              <h1 className="mt-6 font-display text-3xl leading-[1.08] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl">
                {domain.name}
              </h1>

              <p
                className="mt-3 text-sm font-medium sm:text-base"
                style={{ color: "var(--d-primary)" }}
              >
                {domain.tagline}
              </p>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-sage-muted sm:text-[1.05rem]">
                {domain.description}
              </p>
            </div>

            <Link
              to={ROUTES.DOMAINS}
              className="domain-button inline-flex w-fit items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All Domains
            </Link>
          </div>

          {/* Quick domain switcher — each chip keeps its own identity colour */}
          <div className="mt-9 flex flex-wrap gap-2">
            {EVENT_DOMAINS.map((item) => {
              const isCurrent = item.id === domain.id;
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  onClick={() => setQuery("")}
                  style={domainStyleVars(item.theme)}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-all duration-200 ${
                    isCurrent
                      ? "domain-chip-strong"
                      : "border-white/10 bg-[#04120b]/70 text-sage-muted hover:border-[color:rgb(var(--d-rgb)/0.55)] hover:text-[color:var(--d-primary)]"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Search & problem statement rows */}
      <section
        className="relative flex-1 border-t surface-mist py-12 sm:py-16"
        style={{ borderColor: "rgb(var(--d-rgb) / 0.18)" }}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-circuit-lines opacity-50"
          aria-hidden="true"
        />
        <div
          className="animate-aurora-slow pointer-events-none absolute -bottom-16 left-1/4 h-[24rem] w-[34rem] max-w-full rounded-full blur-[80px]"
          aria-hidden="true"
          style={{
            backgroundImage:
              "radial-gradient(ellipse, rgb(var(--d-rgb) / 0.16), transparent 72%)",
          }}
        />
        <EnergySparks sparks={DETAIL_SPARKS} rgb={domain.theme.rgb} />

        <div
          ref={listRef}
          className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
            hasEntered ? "is-visible" : ""
          }`}
        >
          {/* Search bar */}
          <div className="surface-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
            <div className="relative w-full lg:max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2"
                style={{ color: "rgb(var(--d-rgb) / 0.75)" }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by PS ID or title..."
                aria-label="Search problem statements by ID or title"
                className="w-full rounded-xl border bg-[#020906]/90 py-2.5 pr-4 pl-10 text-sm text-sage-bright placeholder:text-sage-dim transition-colors focus:outline-none"
                style={{ borderColor: "rgb(var(--d-rgb) / 0.22)" }}
              />
            </div>
          </div>

          {/* Count & Reset row */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-sage-dim sm:text-sm">
            <p>
              Showing{" "}
              <span
                className="font-mono font-medium"
                style={{ color: "var(--d-primary)" }}
              >
                {filteredStatements.length}
              </span>{" "}
              of{" "}
              <span className="font-mono font-medium text-sage-bright">
                {allDomainStatements.length}
              </span>{" "}
              problem statements
            </p>
            {hasActiveSearch ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="inline-flex items-center gap-1.5 font-medium transition-opacity hover:opacity-80"
                style={{ color: "var(--d-primary)" }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Clear search
              </button>
            ) : null}
          </div>

          {/* Empty state OR rows — every one of the 20 statements is listed */}
          {filteredStatements.length === 0 ? (
            <div className="surface-card mt-8 flex flex-col items-center rounded-3xl px-6 py-16 text-center">
              <Search
                className="h-10 w-10 opacity-70"
                style={{ color: "var(--d-primary)" }}
                aria-hidden="true"
              />
              <h2 className="mt-4 font-display text-xl font-semibold text-sage-bright">
                No matching problem statements
              </h2>
              <p className="mt-2 max-w-md text-sm text-sage-muted">
                No statements in {domain.shortName} match your search. Try
                another keyword or clear the search.
              </p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="domain-button mt-6 inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                Clear Search
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <ProblemStatementList
                items={filteredStatements.map((ps) => ({
                  id: ps.id,
                  title: ps.title,
                  to: buildProblemStatementRoute(ps.id),
                }))}
                label={domain.name}
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
