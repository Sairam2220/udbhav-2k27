import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Lightbulb,
  Tag,
} from 'lucide-react';
import {
  buildDomainRoute,
  buildProblemStatementRoute,
  ROUTES,
} from '@/constants/routes';
import {
  getDomainById,
  getProblemStatementById,
  getProblemStatementsByDomain,
} from '@/data/problemStatements';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { DifficultyBadge } from '@/components/ui/DifficultyBadge';
import { ActionLink } from '@/components/ui/ActionLink';

export function ProblemStatementDetailPage() {
  const { psId } = useParams<{ psId: string }>();
  const ps = getProblemStatementById(psId);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [psId]);

  if (!ps) {
    return (
      <section className="relative flex flex-1 items-center overflow-hidden py-24 sm:py-32">
        <div className="mx-auto w-full max-w-2xl px-5 sm:px-8">
          <div className="surface-card rounded-3xl p-8 text-center sm:p-12">
            <AlertCircle
              className="mx-auto h-10 w-10 text-emerald-400"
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
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Explore Domains
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const domain = getDomainById(ps.domainId);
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
      const textarea = document.createElement('textarea');
      textarea.value = ps.id;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
    }
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      <section className="relative flex-1 overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-24">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_76%_12%,rgba(30,86,59,0.28),transparent_72%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-25"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-4xl px-5 sm:px-8">
          <Breadcrumbs
            items={[
              { label: 'Home', to: ROUTES.HOME },
              { label: 'Domains', to: ROUTES.DOMAINS },
              {
                label: domain?.shortName ?? ps.domainCode,
                to: buildDomainRoute(ps.domainId),
              },
              { label: ps.id },
            ]}
          />

          {/* Main Problem Card */}
          <article className="surface-card relative overflow-hidden rounded-3xl p-7 sm:p-10 lg:p-12">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/65 to-transparent"
            />

            {/* PS ID + Copy Button + Difficulty */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2 font-mono text-sm font-semibold tracking-[0.12em] text-emerald-200 sm:text-base">
                  <Tag className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  {ps.id}
                </span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  aria-label={copied ? 'PS ID copied' : `Copy ${ps.id}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all duration-200 ${
                    copied
                      ? 'border-emerald-300/70 bg-emerald-500/20 text-emerald-100'
                      : 'border-emerald-400/20 bg-[#020a07]/80 text-sage-muted hover:border-emerald-400/50 hover:text-emerald-200'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy PS ID</span>
                    </>
                  )}
                </button>
              </div>

              <DifficultyBadge level={ps.difficulty} />
            </div>

            {/* Domain Link */}
            <div className="mt-6">
              <Link
                to={buildDomainRoute(ps.domainId)}
                className="font-mono text-xs font-medium tracking-[0.18em] text-emerald-400 uppercase transition-colors hover:text-emerald-300"
              >
                {ps.domainName} ({ps.domainCode})
              </Link>
            </div>

            {/* Problem Title */}
            <h1 className="mt-3 font-display text-3xl leading-[1.12] font-bold tracking-[-0.02em] text-sage-bright sm:text-4xl">
              {ps.title}
            </h1>

            <hr className="my-8 border-emerald-400/12" />

            {/* Detailed Problem Description */}
            <section aria-labelledby="ps-description-heading">
              <div className="flex items-center gap-2.5">
                <FileText
                  className="h-4 w-4 text-emerald-400"
                  aria-hidden="true"
                />
                <h2
                  id="ps-description-heading"
                  className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-300 uppercase"
                >
                  Problem Description
                </h2>
              </div>
              <p className="mt-4 text-base leading-[1.8] text-sage-muted sm:text-[1.04rem]">
                {ps.description}
              </p>
            </section>

            {/* Expected Solution / Objective */}
            <section
              aria-labelledby="ps-objective-heading"
              className="mt-9 rounded-2xl border border-emerald-400/18 bg-[#03100a]/80 p-6 sm:p-7"
            >
              <div className="flex items-center gap-2.5">
                <Lightbulb
                  className="h-4 w-4 text-emerald-400"
                  aria-hidden="true"
                />
                <h2
                  id="ps-objective-heading"
                  className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-300 uppercase"
                >
                  Expected Solution &amp; Objective
                </h2>
              </div>
              <p className="mt-3.5 text-base leading-[1.8] text-sage-bright/90">
                {ps.objective}
              </p>
            </section>

            {/* Optional Suggested Technologies */}
            {ps.suggestedTech && ps.suggestedTech.length > 0 ? (
              <section
                aria-labelledby="ps-tech-heading"
                className="mt-9"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    id="ps-tech-heading"
                    className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-300 uppercase"
                  >
                    Suggested Technologies
                  </h2>
                  <span className="text-xs text-sage-dim">
                    Optional — teams may choose any suitable stack
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {ps.suggestedTech.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-full border border-emerald-400/20 bg-emerald-950/45 px-3.5 py-1.5 text-xs font-medium text-emerald-100/90"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Footer actions inside card */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-emerald-400/12 pt-7">
              <Link
                to={buildDomainRoute(ps.domainId)}
                className="group inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/40 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/60 hover:text-white"
              >
                <ArrowLeft
                  className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1"
                  aria-hidden="true"
                />
                Back to {domain?.shortName ?? ps.domainCode}
              </Link>
              <ActionLink
                to={ROUTES.REGISTER}
                label="Register Team"
                variant="primary"
              />
            </div>
          </article>

          {/* Prev / Next Problem Navigation within Domain */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {prevPs ? (
              <Link
                to={buildProblemStatementRoute(prevPs.id)}
                className="surface-card group flex items-center gap-3 rounded-2xl p-5"
              >
                <ChevronLeft
                  className="h-5 w-5 shrink-0 text-emerald-400 transition-transform duration-200 group-hover:-translate-x-1"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                    Previous · {prevPs.id}
                  </p>
                  <p className="mt-1 truncate text-sm font-medium text-sage-bright group-hover:text-emerald-200">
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
                className="surface-card group flex items-center justify-end gap-3 rounded-2xl p-5 text-right"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                    Next · {nextPs.id}
                  </p>
                  <p className="mt-1 truncate text-sm font-medium text-sage-bright group-hover:text-emerald-200">
                    {nextPs.title}
                  </p>
                </div>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-emerald-400 transition-transform duration-200 group-hover:translate-x-1"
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
