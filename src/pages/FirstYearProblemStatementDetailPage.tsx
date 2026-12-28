import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  GraduationCap,
  Tag,
} from "lucide-react";
import { buildFirstYearPsRoute, ROUTES } from "@/constants/routes";
import {
  FIRST_YEAR_CATEGORY,
  FIRST_YEAR_PROBLEM_STATEMENTS,
  getFirstYearProblemStatementById,
} from "@/data/firstYearProblemStatements";
import { FIRST_YEAR_THEME } from "@/data/problemStatements";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ActionLink } from "@/components/ui/ActionLink";
import { EnergySparks, EnergyWires } from "@/components/ui/EnergyField";
import { domainStyleVars } from "@/lib/domainTheme";

const FY_DETAIL_SPARKS = [
  { left: "12%", top: "22%", size: 2, delay: "0s", duration: "5.4s" },
  { left: "84%", top: "30%", size: 2.5, delay: "1.6s", duration: "6.2s" },
  { left: "70%", top: "78%", size: 2, delay: "2.8s", duration: "5.8s" },
  { left: "22%", top: "80%", size: 2, delay: "1s", duration: "6s" },
] as const;

/**
 * First Year – UI-Based Innovation Challenge problem statement detail.
 * Displays ONLY: PS ID, Title, Category/Theme and Problem Description.
 * Uses the shared dark emerald identity (no separate gold styling).
 */
export function FirstYearProblemStatementDetailPage() {
  const { psId } = useParams<{ psId: string }>();
  const ps = getFirstYearProblemStatementById(psId);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [psId]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [psId]);

  if (!ps) {
    return (
      <section className="relative flex flex-1 items-center overflow-hidden py-24 sm:py-32">
        <div className="mx-auto w-full max-w-2xl px-5 sm:px-8">
          <div className="surface-card rounded-3xl p-8 text-center sm:p-12">
            <AlertCircle
              className="mx-auto h-12 w-12 text-emerald-400"
              aria-hidden="true"
            />
            <h1 className="mt-5 font-display text-3xl font-semibold text-sage-bright">
              First Year Problem Statement Not Found
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-sage-muted">
              No First Year problem statement matches the ID &ldquo;{psId}
              &rdquo;. Valid IDs run from UDB27-FY-001 to UDB27-FY-020.
            </p>
            <div className="mt-7">
              <Link
                to={ROUTES.FIRST_YEAR}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-100 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                Browse First Year Statements
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const currentIndex = FIRST_YEAR_PROBLEM_STATEMENTS.findIndex(
    (item) => item.id === ps.id,
  );
  const prevPs =
    currentIndex > 0
      ? FIRST_YEAR_PROBLEM_STATEMENTS[currentIndex - 1]
      : undefined;
  const nextPs =
    currentIndex >= 0 && currentIndex < FIRST_YEAR_PROBLEM_STATEMENTS.length - 1
      ? FIRST_YEAR_PROBLEM_STATEMENTS[currentIndex + 1]
      : undefined;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(ps.id);
      setCopied(true);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = ps.id;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
    }
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      className="domain-scope relative flex flex-1 flex-col bg-obsidian"
      style={domainStyleVars(FIRST_YEAR_THEME)}
    >
      <section className="relative flex-1 overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-24">
        {/* Dark emerald atmosphere matching the rest of the site */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_76%_12%,rgba(36,110,76,0.34),transparent_72%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-tech-dots opacity-35"
          aria-hidden="true"
        />
        <div
          className="animate-aurora pointer-events-none absolute top-1/4 left-1/2 h-[28rem] w-[38rem] max-w-[120vw] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(52,211,153,0.14),transparent_72%)] blur-[80px]"
          aria-hidden="true"
        />
        <EnergyWires
          variant="corner-left"
          intensity={0.7}
          className="top-10 left-0 h-[20rem] w-[26rem] opacity-50"
        />
        <EnergyWires
          variant="corner-right"
          intensity={0.7}
          className="right-0 bottom-0 h-[20rem] w-[26rem] opacity-50"
        />
        <EnergySparks sparks={FY_DETAIL_SPARKS} />

        <div className="relative mx-auto max-w-4xl px-5 sm:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", to: ROUTES.HOME },
              { label: "Problem Statements", to: ROUTES.DOMAINS },
              { label: FIRST_YEAR_CATEGORY.code, to: ROUTES.FIRST_YEAR },
              { label: ps.id },
            ]}
          />

          <article className="relative overflow-hidden rounded-3xl border border-emerald-400/18 bg-[linear-gradient(180deg,rgba(9,24,17,0.8)_0%,rgba(4,12,8,0.92)_100%)] p-7 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] sm:p-10 lg:p-12">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-emerald-400/12 blur-3xl"
            />

            {/* PS ID + Copy Button */}
            <div className="relative flex flex-wrap items-center gap-2.5">
              <span className="domain-chip-strong inline-flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-sm font-semibold tracking-[0.12em] sm:text-base">
                <Tag className="h-5 w-5" aria-hidden="true" />
                {ps.id}
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                aria-label={copied ? "PS ID copied" : `Copy ${ps.id}`}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all duration-200 ${
                  copied
                    ? "border-emerald-300/70 bg-emerald-500/20 text-emerald-50"
                    : "border-emerald-400/20 bg-[#03100a]/80 text-sage-muted hover:border-emerald-300/50 hover:text-emerald-200"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy PS ID</span>
                  </>
                )}
              </button>
            </div>

            {/* Category + Theme */}
            <div className="relative mt-6 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tracking-[0.16em] text-emerald-300 uppercase">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                {FIRST_YEAR_CATEGORY.code} · UI-Based Innovation Challenge
              </span>
              <span className="rounded-full border border-emerald-400/20 bg-emerald-950/35 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200/85">
                {ps.themeName}
              </span>
            </div>

            {/* Problem Title — the main heading */}
            <h1 className="relative mt-3 font-display text-3xl leading-[1.12] font-bold tracking-[-0.02em] text-sage-bright sm:text-4xl">
              {ps.title}
            </h1>

            <hr className="relative my-8 border-emerald-400/12" />

            {/* Problem Description */}
            <section
              aria-labelledby="fy-ps-description-heading"
              className="relative"
            >
              <div className="flex items-center gap-2.5">
                <FileText
                  className="h-5 w-5 text-emerald-300"
                  aria-hidden="true"
                />
                <h2
                  id="fy-ps-description-heading"
                  className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-300 uppercase"
                >
                  Problem Description
                </h2>
              </div>
              <p className="mt-4 text-base leading-[1.8] text-sage-muted sm:text-[1.04rem]">
                {ps.description}
              </p>
            </section>

            {/* Eligibility note — only shown inside the First Year category */}
            <p className="relative mt-8 rounded-2xl border border-emerald-400/15 bg-emerald-950/15 px-5 py-4 text-sm leading-relaxed text-emerald-100/80">
              This statement belongs to the{" "}
              <strong className="font-semibold text-emerald-100">
                First Year – UI-Based Innovation Challenge
              </strong>
              , a separate category exclusively for first-year students. Think
              independently and present your own innovative ideas and UI design.
            </p>

            {/* Footer actions */}
            <div className="relative mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-emerald-400/12 pt-7">
              <Link
                to={ROUTES.FIRST_YEAR}
                className="group inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/30 px-5 py-2.5 text-sm font-medium text-emerald-100 transition-colors hover:border-emerald-300/60 hover:text-white"
              >
                <ArrowLeft
                  className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1"
                  aria-hidden="true"
                />
                All First Year Statements
              </Link>
              <ActionLink
                to={ROUTES.DOMAINS}
                label="All Domains"
                variant="outline"
              />
            </div>
          </article>

          {/* Prev / Next navigation within the First Year category */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {prevPs ? (
              <Link
                to={buildFirstYearPsRoute(prevPs.id)}
                className="domain-card group flex items-center gap-3 rounded-2xl border border-emerald-400/15 bg-[linear-gradient(180deg,rgba(9,24,17,0.72)_0%,rgba(4,12,8,0.88)_100%)] p-5"
              >
                <ChevronLeft
                  className="h-6 w-6 shrink-0 text-emerald-300 transition-transform duration-200 group-hover:-translate-x-1"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                    Previous · {prevPs.id}
                  </p>
                  <p className="mt-1 truncate text-sm font-medium text-sage-bright transition-colors group-hover:text-emerald-100">
                    {prevPs.title}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}

            {nextPs ? (
              <Link
                to={buildFirstYearPsRoute(nextPs.id)}
                className="domain-card group flex items-center justify-end gap-3 rounded-2xl border border-emerald-400/15 bg-[linear-gradient(180deg,rgba(9,24,17,0.72)_0%,rgba(4,12,8,0.88)_100%)] p-5 text-right"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                    Next · {nextPs.id}
                  </p>
                  <p className="mt-1 truncate text-sm font-medium text-sage-bright transition-colors group-hover:text-emerald-100">
                    {nextPs.title}
                  </p>
                </div>
                <ChevronRight
                  className="h-6 w-6 shrink-0 text-emerald-300 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
