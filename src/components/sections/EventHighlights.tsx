import {
  Calendar,
  GraduationCap,
  Landmark,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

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
    note: "Build together — assemble a squad of four to six Avengers.",
  },
  {
    icon: Trophy,
    label: "Prize Pool",
    value: siteConfig.event.prizePoolAmount,
    note: "Exciting cash rewards, recognition, and opportunities for standout teams.",
  },
  {
    icon: Landmark,
    label: "Venue",
    value: "IT Block",
    note: "SRKR Engineering College, Bhimavaram.",
  },
] as const;

/** Event facts at a glance, one card each. */
export function EventHighlights() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  return (
    <section
      ref={ref}
      id="event-highlights"
      className="surface-rock relative overflow-hidden py-16 sm:py-24"
    >
      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading
          title="UDBHAV 2K27 at a glance"
          description="A national-level hackathon that turns bold ideas into working prototypes."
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

        <p className="mt-12 text-center text-sm text-sage-muted">
          {siteConfig.event.scheduleNote}
        </p>
      </div>
    </section>
  );
}
