import {
  Building2,
  Calendar,
  Eye,
  GraduationCap,
  Layers,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { siteConfig } from '@/config/site';
import { buildDomainRoute, ROUTES } from '@/constants/routes';
import { OFFICIAL_DOMAINS } from '@/data/problemStatements';
import { ActionLink } from '@/components/ui/ActionLink';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useReveal } from '@/hooks/useReveal';

const OBJECTIVES = [
  {
    code: '01',
    title: 'Real-World Problem Solving',
    description:
      'Challenge student teams to design practical, working technology prototypes addressing pressing domains.',
  },
  {
    code: '02',
    title: 'Cross-Disciplinary Collaboration',
    description:
      'Unite engineering, design, analytics, and product thinkers into cohesive squads built for high-intensity execution.',
  },
  {
    code: '03',
    title: 'Technical Depth & Craft',
    description:
      'Encourage sound architecture, clean engineering practices, and demonstrable innovation beyond slide decks.',
  },
  {
    code: '04',
    title: 'National Exposure & Growth',
    description:
      'Provide a competitive national platform where emerging student innovators test ideas, learn, and gain recognition.',
  },
] as const;

export function AboutPage() {
  const highlights = [
    {
      label: 'Event Dates',
      value: siteConfig.event.dates,
      icon: Calendar,
    },
    {
      label: 'Team Size',
      value: siteConfig.event.teamSize,
      icon: Users,
    },
    {
      label: 'Prize Pool',
      value: siteConfig.event.prizePoolAmount,
      icon: Trophy,
    },
    {
      label: 'Event Format',
      value: '2 Rounds',
      icon: Layers,
    },
  ] as const;

  const { ref: visionRef, isVisible: visionVisible } = useReveal<HTMLElement>();
  const { ref: roundsRef, isVisible: roundsVisible } = useReveal<HTMLElement>();
  const { ref: orgRef, isVisible: orgVisible } = useReveal<HTMLElement>();

  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      {/* 1. About Hero Banner */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-24">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_68%_56%_at_75%_18%,rgba(30,86,59,0.34),rgba(6,36,24,0.18)_50%,transparent_80%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_46%_40%_at_18%_65%,rgba(14,74,48,0.22),transparent_72%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-35"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="animate-hero-enter inline-flex items-center gap-2.5 rounded-full border border-emerald-400/25 bg-emerald-950/45 px-4 py-1.5 backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-200 uppercase">
              About {siteConfig.name} · {siteConfig.edition}
            </span>
          </div>

          <h1 className="animate-hero-enter-delay-1 mt-7 max-w-4xl font-display text-4xl leading-[1.05] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl lg:text-6xl">
            Where ambition meets{' '}
            <span className="bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              focused innovation.
            </span>
          </h1>

          <p className="animate-hero-enter-delay-2 mt-6 max-w-2xl text-base leading-relaxed text-sage-muted sm:text-lg">
            {siteConfig.name} is a flagship {siteConfig.edition.toLowerCase()}{' '}
            organized by the {siteConfig.organizedBy}, in association with the{' '}
            {siteConfig.association}. Built for driven student developers,
            designers, and problem-solvers, it turns bold concepts into working
            solutions across two competitive rounds.
          </p>

          <div className="animate-hero-enter-delay-3 mt-9 flex flex-wrap items-center gap-4">
            <ActionLink
              to={ROUTES.REGISTER}
              label="Register Now"
              variant="primary"
            />
            <ActionLink
              to={ROUTES.DOMAINS}
              label="Explore Domains"
              variant="outline"
            />
          </div>

          {/* Key Event Facts Grid (configurable via src/config/site.ts) */}
          <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="surface-card group flex flex-col rounded-2xl p-6 hover:-translate-y-0.5"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300 transition-colors group-hover:border-emerald-300/55 group-hover:bg-emerald-500/18">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-5 font-mono text-[11px] tracking-[0.18em] text-sage-dim uppercase">
                    {item.label}
                  </p>
                  <p className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-sage-bright">
                    {item.value}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mt-4 font-mono text-[11px] tracking-wide text-sage-dim">
            {siteConfig.event.scheduleNote}
          </p>
        </div>
      </section>

      {/* 2. Vision & Objectives */}
      <section
        ref={visionRef}
        className="relative overflow-hidden border-t border-emerald-400/12 bg-[#030b07]/70 py-20 sm:py-28"
      >
        <div
          className={`reveal mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
            visionVisible ? 'is-visible' : ''
          }`}
        >
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
            {/* Vision card */}
            <div className="lg:col-span-5">
              <div className="surface-card relative h-full overflow-hidden rounded-3xl p-8 sm:p-10">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-emerald-500/14 blur-3xl"
                />
                <div className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
                  <Eye className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="relative mt-6 font-mono text-xs font-medium tracking-[0.22em] text-emerald-400 uppercase">
                  Event Vision
                </p>
                <h2 className="relative mt-3 font-display text-3xl font-semibold tracking-tight text-sage-bright">
                  Igniting builders who engineer lasting impact.
                </h2>
                <p className="relative mt-4 text-base leading-relaxed text-sage-muted">
                  Our vision is to cultivate an inspiring national engineering
                  culture on campus — empowering students to think critically,
                  experiment fearlessly across emerging technologies, and
                  transform creative ideas into meaningful, deployable prototypes.
                </p>
              </div>
            </div>

            {/* Objectives list */}
            <div className="lg:col-span-7">
              <div className="flex items-center gap-2.5">
                <Target
                  className="h-4 w-4 text-emerald-400"
                  aria-hidden="true"
                />
                <p className="font-mono text-xs font-medium tracking-[0.22em] text-emerald-400 uppercase">
                  Core Objectives
                </p>
              </div>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-sage-bright sm:text-4xl">
                What {siteConfig.name} stands for.
              </h2>

              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {OBJECTIVES.map((obj) => (
                  <div
                    key={obj.code}
                    className="surface-card rounded-2xl p-6 hover:-translate-y-0.5"
                  >
                    <span className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400/85">
                      {obj.code}
                    </span>
                    <h3 className="mt-3 font-display text-lg font-semibold text-sage-bright">
                      {obj.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-sage-muted">
                      {obj.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Two-Round Event Overview */}
      <section
        ref={roundsRef}
        className="relative overflow-hidden border-t border-emerald-400/12 py-20 sm:py-28"
      >
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 h-80 w-[44rem] max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-600/8 blur-[120px]"
          aria-hidden="true"
        />
        <div
          className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
            roundsVisible ? 'is-visible' : ''
          }`}
        >
          <SectionHeading
            eyebrow="Event Format"
            title="Two-Round Hackathon Journey"
            description="Teams progress through a focused two-round format engineered to reward clarity of thought, execution quality, and working innovation."
          />

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            {siteConfig.event.rounds.map((round) => (
              <div
                key={round.number}
                className="surface-card group relative overflow-hidden rounded-3xl p-8 sm:p-10"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/55 to-transparent opacity-60 transition-opacity group-hover:opacity-100"
                />
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/12 px-3.5 py-1 font-mono text-xs font-medium tracking-[0.16em] text-emerald-300 uppercase">
                    {round.label}
                  </span>
                  <span className="font-display text-4xl font-bold text-emerald-400/20 transition-colors group-hover:text-emerald-400/35">
                    {round.number}
                  </span>
                </div>
                <h3 className="mt-6 font-display text-2xl font-semibold tracking-tight text-sage-bright">
                  {round.title}
                </h3>
                <p className="mt-3 text-base leading-relaxed text-sage-muted">
                  {round.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Organizers, Association & Domains Overview */}
      <section
        ref={orgRef}
        className="relative overflow-hidden border-t border-emerald-400/12 bg-[#030b07]/70 py-20 sm:py-28"
      >
        <div
          className={`reveal mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
            orgVisible ? 'is-visible' : ''
          }`}
        >
          <SectionHeading
            eyebrow="Institutional Backing"
            title="Organized with pride at SRKR."
          />

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="surface-card flex items-start gap-5 rounded-2xl p-7 sm:p-8">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-400 uppercase">
                  Organized By
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold text-sage-bright">
                  {siteConfig.organizedBy}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-sage-muted">
                  Driving student-led computing culture, technical workshops,
                  and flagship coding initiatives across campus.
                </p>
              </div>
            </div>

            <div className="surface-card flex items-start gap-5 rounded-2xl p-7 sm:p-8">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-400 uppercase">
                  In Association With
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold text-sage-bright">
                  {siteConfig.association}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-sage-muted">
                  Supporting academic mentorship, technical rigor, and emerging
                  technology tracks for participating teams.
                </p>
              </div>
            </div>
          </div>

          {/* Compact Domains Index linking to /domains/:domainId */}
          <div className="mt-16 rounded-3xl border border-emerald-400/16 bg-gradient-to-b from-[#061810] to-[#030a07] p-7 sm:p-10">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
                  Five Official Tracks · 100 Problem Statements
                </p>
                <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight text-sage-bright sm:text-3xl">
                  Innovation Domains
                </h3>
              </div>
              <ActionLink
                to={ROUTES.DOMAINS}
                label="Explore All Domains"
                variant="inline"
              />
            </div>

            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {OFFICIAL_DOMAINS.map((domain) => {
                const Icon = domain.icon;
                return (
                  <Link
                    key={domain.id}
                    to={buildDomainRoute(domain.id)}
                    className="group flex items-center gap-3.5 rounded-2xl border border-emerald-400/14 bg-[#030f0a]/80 px-4 py-3.5 transition-all duration-200 hover:border-emerald-400/45 hover:bg-emerald-950/50"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300 transition-colors group-hover:border-emerald-300/60 group-hover:text-white">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-medium text-sage-bright group-hover:text-emerald-200">
                      {domain.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Closing Registration CTA */}
          <div className="mt-12 flex flex-col items-center justify-between gap-6 rounded-3xl border border-emerald-400/18 bg-gradient-to-r from-[#04140d] via-[#072116] to-[#04140d] px-7 py-10 text-center sm:px-12 lg:flex-row lg:text-left">
            <div>
              <p className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
                {siteConfig.event.dates} · {siteConfig.event.teamSize}
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight text-sage-bright sm:text-3xl">
                Compete for a {siteConfig.event.prizePoolAmount} prize pool.
              </h3>
            </div>
            <ActionLink
              to={ROUTES.REGISTER}
              label="Register Now"
              variant="primary"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
