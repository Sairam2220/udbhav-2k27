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
  Tag,
} from "lucide-react";
import {
  buildDomainRoute,
  buildProblemStatementRoute,
  ROUTES,
} from "@/constants/routes";
import {
  DOMAIN_THEMES,
  getDomainById,
  getProblemStatementById,
  getProblemStatementsByDomain,
} from "@/data/problemStatements";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ActionLink } from "@/components/ui/ActionLink";
import { EnergySparks, EnergyWires } from "@/components/ui/EnergyField";
import { domainStyleVars } from "@/lib/domainTheme";

const PS_DETAIL_SPARKS = [
  { left: "10%", top: "18%", size: 2, delay: "0s", duration: "5.6s" },
  { left: "86%", top: "28%", size: 2.5, delay: "1.4s", duration: "6.2s" },
  { left: "72%", top: "76%", size: 2, delay: "2.6s", duration: "5.8s" },
  { left: "20%", top: "82%", size: 2, delay: "0.8s", duration: "6.4s" },
] as const;

export function ProblemStatementDetailPage() {
  const { psId } = useParams<{ psId: string }>();
  const ps = getProblemStatementById(psId);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [psId]);

  // Reset transient UI state when the statement changes.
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
              Problem Statement Not Found
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-sage-muted">
              No problem statement matches the ID &ldquo;{psId}&rdquo;. Verify
              the ID or browse the five official UDBHAV 2K27 domains.
            </p>
            <div className="mt-7">
              <Link
                to={ROUTES.DOMAINS}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                Explore Domains
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const domain = getDomainById(ps.domainId);
  const theme = domain?.theme ?? DOMAIN_THEMES[ps.domainId];
  const siblingList = getProblemStatementsByDomain(ps.domainId);
  const currentIndex = siblingList.findIndex((item) => item.id === ps.id);
  const prevPs = currentIndex > 0 ? siblingList[currentIndex - 1] : undefined;
  const nextPs =
    currentIndex >= 0 && currentIndex < siblingList.length - 1
      ? siblingList[currentIndex + 1]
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
      className="domain-scope relative flex flex-1 flex-col"
      style={domainStyleVars(theme)}
    >
      <section className="relative flex-1 overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-24">
        {domain ? (
          <>
            <div
              className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-45"
              style={{ backgroundImage: `url('${domain.image}')` }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-obsidian/55 via-obsidian/35 to-transparent"
              aria-hidden="true"
            />
          </>
        ) : null}
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-20"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-tech-dots opacity-35"
          aria-hidden="true"
        />
        <div
          className="animate-aurora pointer-events-none absolute top-1/4 left-1/2 h-[28rem] w-[38rem] max-w-[120vw] -translate-x-1/2 rounded-full blur-[80px]"
          aria-hidden="true"
          style={{
            backgroundImage:
              "radial-gradient(ellipse, rgb(var(--d-rgb) / 0.18), transparent 72%)",
          }}
        />
        <EnergyWires
          variant="corner-left"
          intensity={0.75}
          className="top-10 left-0 h-[20rem] w-[26rem] opacity-60"
        />
        <EnergyWires
          variant="corner-right"
          intensity={0.75}
          className="right-0 bottom-0 h-[20rem] w-[26rem] opacity-60"
        />
        <EnergySparks sparks={PS_DETAIL_SPARKS} rgb={theme.rgb} />

        <div className="relative mx-auto max-w-4xl px-5 sm:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", to: ROUTES.HOME },
              { label: "Problem Statements", to: ROUTES.DOMAINS },
              {
                label: domain?.shortName ?? ps.domainCode,
                to: buildDomainRoute(ps.domainId),
              },
              { label: ps.id },
            ]}
          />

          {/* Main Problem Card — accented in the statement's domain colour */}
          <article className="relative overflow-hidden rounded-3xl border border-[color:rgb(var(--d-rgb)/0.35)] bg-[linear-gradient(180deg,rgba(9,24,17,0.82)_0%,rgba(4,12,8,0.92)_100%)] p-7 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] sm:p-10 lg:p-12">
            <span
              aria-hidden="true"
              className="domain-hairline pointer-events-none absolute inset-x-0 top-0 h-px"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full blur-3xl"
              style={{ backgroundColor: "rgb(var(--d-rgb) / 0.12)" }}
            />

            {/* Problem Statement ID + Copy Button */}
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
                    ? "border-emerald-300/70 bg-emerald-500/20 text-emerald-100"
                    : "border-white/12 bg-[#020a07]/80 text-sage-muted hover:border-[color:rgb(var(--d-rgb)/0.55)] hover:text-[color:var(--d-primary)]"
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

            {/* Domain Link */}
            <div className="relative mt-6">
              <Link
                to={buildDomainRoute(ps.domainId)}
                className="font-mono text-xs font-medium tracking-[0.18em] uppercase transition-opacity hover:opacity-80"
                style={{ color: "var(--d-primary)" }}
              >
                {domain?.name ?? ps.domainName} · {ps.domainCode}
              </Link>
            </div>

            {/* Problem Title */}
            <h1 className="relative mt-3 font-display text-3xl leading-[1.12] font-bold tracking-[-0.02em] text-sage-bright sm:text-4xl">
              {ps.title}
            </h1>

            <hr
              className="relative my-8 border-0 border-t"
              style={{ borderColor: "rgb(var(--d-rgb) / 0.16)" }}
            />

            {/* Problem Description */}
            <section
              aria-labelledby="ps-description-heading"
              className="relative"
            >
              <div className="flex items-center gap-2.5">
                <FileText
                  className="h-5 w-5"
                  style={{ color: "var(--d-primary)" }}
                  aria-hidden="true"
                />
                <h2
                  id="ps-description-heading"
                  className="font-mono text-xs font-medium tracking-[0.2em] uppercase"
                  style={{ color: "var(--d-primary)" }}
                >
                  Problem Description
                </h2>
              </div>
              <p className="mt-4 text-base leading-[1.8] text-sage-muted sm:text-[1.04rem]">
                {ps.description}
              </p>
            </section>

            {/* Footer actions inside card */}
            <div
              className="relative mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-7"
              style={{ borderColor: "rgb(var(--d-rgb) / 0.16)" }}
            >
              <Link
                to={buildDomainRoute(ps.domainId)}
                className="domain-button group inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium"
              >
                <ArrowLeft
                  className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1"
                  aria-hidden="true"
                />
                Back to {domain?.shortName ?? ps.domainCode}
              </Link>
              <ActionLink
                to={ROUTES.DOMAINS}
                label="All Domains"
                variant="outline"
              />
            </div>
          </article>

          {/* Prev / Next Problem Navigation within Domain */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {prevPs ? (
              <Link
                to={buildProblemStatementRoute(prevPs.id)}
                className="domain-card group flex items-center gap-3 rounded-2xl border bg-[linear-gradient(180deg,rgba(9,24,17,0.72)_0%,rgba(4,12,8,0.88)_100%)] p-5"
              >
                <ChevronLeft
                  className="h-6 w-6 shrink-0 transition-transform duration-200 group-hover:-translate-x-1"
                  style={{ color: "var(--d-primary)" }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                    Previous · {prevPs.id}
                  </p>
                  <p className="mt-1 truncate text-sm font-medium text-sage-bright transition-colors group-hover:text-[color:var(--d-primary)]">
                    {prevPs.title}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}

            {nextPs ? (
              <Link
                to={buildProblemStatementRoute(nextPs.id)}
                className="domain-card group flex items-center justify-end gap-3 rounded-2xl border bg-[linear-gradient(180deg,rgba(9,24,17,0.72)_0%,rgba(4,12,8,0.88)_100%)] p-5 text-right"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                    Next · {nextPs.id}
                  </p>
                  <p className="mt-1 truncate text-sm font-medium text-sage-bright transition-colors group-hover:text-[color:var(--d-primary)]">
                    {nextPs.title}
                  </p>
                </div>
                <ChevronRight
                  className="h-6 w-6 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                  style={{ color: "var(--d-primary)" }}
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
