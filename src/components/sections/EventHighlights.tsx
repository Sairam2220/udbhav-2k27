import {
  Calendar,
  FileText,
  GraduationCap,
  Landmark,
  Lightbulb,
  Presentation,
  Rocket,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { ActionLink } from "@/components/ui/ActionLink";
import { SectionHeading } from "@/components/ui/SectionHeading";
import {
  EnergyBoundary,
  EnergySparks,
  EnergyWires,
} from "@/components/ui/EnergyField";
import { useReveal } from "@/hooks/useReveal";

const HIGHLIGHT_SPARKS = [
  { left: "7%", top: "20%", size: 2, delay: "0s", duration: "5.2s" },
  { left: "33%", top: "76%", size: 2.5, delay: "1.4s", duration: "6s" },
  { left: "67%", top: "14%", size: 2, delay: "2.6s", duration: "5.6s" },
  { left: "91%", top: "64%", size: 2.5, delay: "0.8s", duration: "6.4s" },
] as const;

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    label: "Event Type",
    value: siteConfig.eventType,
    note: "Built to turn bold ideas into working prototypes over two focused days.",
  },
  {
    icon: GraduationCap,
    label: "Open To",
    value: "All Students",
    note: "Open to student innovators across the five official UDBHAV 2K27 domains.",
  },
  {
    icon: Calendar,
    label: "Event Dates",
    value: siteConfig.event.dates,
    note: "Two action-packed days of ideation, building, and live demos.",
  },
  {
    icon: Users,
    label: "Team Size",
    value: siteConfig.event.teamSize,
    note: "Build together — assemble a squad of four to six members.",
  },
  {
    icon: Trophy,
    label: "Prize Pool",
    value: siteConfig.event.prizePoolAmount,
    note: siteConfig.prizePool.subtitle,
  },
  {
    icon: Landmark,
    label: "Venue",
    value: siteConfig.event.venue ?? "To Be Announced",
    note: siteConfig.event.scheduleNote,
  },
] as const;

/**
 * Homepage event highlights — the key event facts in a cinematic, card-based
 * section directly beneath the hero.
 */
export function EventHighlights() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  return (
    <section
      ref={ref}
      id="event-highlights"
      className="relative overflow-hidden border-t border-emerald-400/12 bg-[linear-gradient(140deg,#03100b_0%,#062318_45%,#031410_100%)] py-20 sm:py-28"
    >
      {/* Section 01 texture: blueprint grid + emerald aurora from top */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.2]"
        style={{ backgroundImage: "url('/images/section-bg.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#030b07]/85 via-[#04160f]/72 to-[#020806]"
        aria-hidden="true"
      />
      <div
        className="animate-aurora pointer-events-none absolute -top-32 left-1/2 h-[30rem] w-[52rem] max-w-[130vw] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(52,211,153,0.2),rgba(16,96,64,0.1)_48%,transparent_74%)] blur-[80px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-35"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-tech-dots opacity-50"
        aria-hidden="true"
      />
      <EnergyBoundary />
      <EnergyWires
        variant="band"
        intensity={0.55}
        className="inset-x-0 bottom-0 h-28 w-full opacity-50"
      />
      <EnergySparks sparks={HIGHLIGHT_SPARKS} />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading
          eyebrow="01 // The Challenge"
          title="UDBHAV 2K27 at a glance."
          description="A national-level hackathon designed to turn bold ideas into working prototypes in two focused days across five official domains."
          align="center"
        />

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="reveal-child glass-panel group relative flex h-full flex-col overflow-hidden rounded-3xl p-7 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300/35 hover:shadow-[0_24px_60px_-30px_rgba(16,185,129,0.55)] sm:p-8"
              >
                {/* Top hover glow line */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                {/* Corner energy wash */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 -right-16 h-36 w-36 rounded-full bg-emerald-400/10 blur-2xl transition-opacity duration-500 group-hover:bg-emerald-300/20"
                />
                <div className="relative flex items-center gap-4">
                  <div className="icon-glow flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 group-hover:border-emerald-300/70 group-hover:text-white">
                    <Icon
                      className="h-8 w-8"
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-sage-dim uppercase">
                    {item.label}
                  </p>
                </div>
                <p className="relative mt-5 font-display text-2xl font-semibold tracking-tight text-sage-bright">
                  {item.value}
                </p>
                <p className="relative mt-2.5 flex-1 text-sm leading-relaxed text-sage-muted">
                  {item.note}
                </p>
              </div>
            );
          })}
        </div>

        {/* Quiet footnote about venue/schedule being announced later */}
        <p className="mt-8 text-center font-mono text-[11px] tracking-wide text-sage-dim">
          {siteConfig.event.scheduleNote}
        </p>
      </div>
    </section>
  );
}

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: Lightbulb,
    title: "First Idea",
    description:
      "Bring a bold, relevant idea — start from a real problem and shape it into a clear concept worth building.",
  },
  {
    step: "02",
    icon: FileText,
    title: "Problem Selection",
    description:
      "Choose one of the five official domains and pick the problem statement your team will solve.",
  },
  {
    step: "03",
    icon: Presentation,
    title: "PPT Presentation",
    description:
      "Participants present their ideas through a structured PowerPoint presentation.",
  },
  {
    step: "04",
    icon: Rocket,
    title: "Build Your Prototype and Showcase",
    description:
      "Participants develop their prototypes and showcase their solutions.",
  },
] as const;

/**
 * Homepage "how it works" journey — image-backed section that leads into domains.
 */
export function HomeJourney() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  return (
    <section
      ref={ref}
      id="home-journey"
      className="relative overflow-hidden border-t border-teal-400/12 bg-[linear-gradient(200deg,#020b0a_0%,#04201c_46%,#031412_100%)] py-20 sm:py-28"
    >
      {/* Section 02 texture: teal horizon + circuit lines for a distinct identity */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.18]"
        style={{ backgroundImage: "url('/images/event-journey.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#020a09]/85 via-[#04201c]/78 to-[#020a09]"
        aria-hidden="true"
      />
      <div
        className="animate-aurora-slow pointer-events-none absolute top-1/2 -right-24 h-[28rem] w-[38rem] max-w-[110vw] -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(45,212,191,0.18),rgba(13,110,110,0.1)_48%,transparent_74%)] blur-[80px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-circuit-lines opacity-70"
        aria-hidden="true"
      />
      <EnergyBoundary />
      <EnergyWires
        variant="corner-left"
        intensity={0.65}
        className="bottom-0 left-0 h-[22rem] w-[28rem] opacity-50"
      />
      <EnergySparks sparks={HIGHLIGHT_SPARKS} />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading
          eyebrow="02 // How It Works"
          title="From first idea to final showcase."
          description="Every team follows the same focused arc — here is what to expect on your UDBHAV 2K27 journey."
          align="center"
        />

        <div className="relative mt-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-7 right-12 left-12 hidden h-px bg-gradient-to-r from-emerald-500/10 via-emerald-400/45 to-emerald-500/10 lg:block"
          />

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">
            {HOW_IT_WORKS.map((item) => {
              const StepIcon = item.icon;
              return (
                <div key={item.step} className="reveal-child group relative flex flex-col">
                  <div className="icon-glow relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border border-teal-300/45 bg-[#041714] text-teal-200 shadow-[0_0_28px_-8px_rgba(45,212,191,0.85)] group-hover:border-teal-200/85 group-hover:bg-teal-500/15 group-hover:text-white">
                    <StepIcon
                      className="h-8 w-8"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full border border-teal-300/50 bg-[#03140f] font-mono text-[11px] font-semibold tracking-[0.06em] text-teal-200 shadow-[0_0_14px_-2px_rgba(45,212,191,0.8)]"
                    >
                      {item.step}
                    </span>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-2xl border border-teal-300/0 transition-all duration-300 group-hover:border-teal-200/40"
                    />
                  </div>

                  <div className="mt-6 border-l border-emerald-400/15 pl-5 lg:border-l-0 lg:pl-0">
                    <h3 className="font-display text-xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-emerald-200">
                      {item.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-sage-muted">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-4">
          <ActionLink
            to={ROUTES.DOMAINS}
            label="Explore Domains & Problem Statements"
            variant="primary"
          />
        </div>
      </div>
    </section>
  );
}

