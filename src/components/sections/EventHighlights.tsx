import {
  CalendarDays,
  GraduationCap,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

const HIGHLIGHTS = [
  {
    icon: CalendarDays,
    label: "Dates",
    value: siteConfig.event.dates,
    note: "Two days of building and live demos.",
  },
  {
    icon: Users,
    label: "Team size",
    value: siteConfig.event.teamSize,
    note: "Assemble a squad of four to six.",
  },
  {
    icon: Trophy,
    label: "Prize pool",
    value: siteConfig.event.prizePoolAmount,
    note: "Cash rewards and recognition.",
  },
  {
    icon: GraduationCap,
    label: "Open to",
    value: "All Students",
    note: "Student innovators across five domains.",
  },
  {
    icon: Sparkles,
    label: "Event type",
    value: siteConfig.eventType,
    note: "Turn bold ideas into working prototypes.",
  },
] as const;

/** Event facts at a glance. */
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

        <dl className="mt-12 grid grid-cols-1 gap-x-8 gap-y-10 min-[480px]:grid-cols-2 md:grid-cols-6 lg:grid-cols-5">
          {HIGHLIGHTS.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={`reveal-child flex flex-col items-center text-center md:col-span-2 lg:col-span-1 ${
                  index === 3 ? "md:col-start-2 lg:col-start-auto" : ""
                } ${index === 4 ? "min-[480px]:col-span-2 md:col-span-2 lg:col-span-1" : ""}`}
              >
                <Icon
                  className="h-10 w-10 text-emerald-300 drop-shadow-[0_0_14px_rgba(52,211,153,0.6)]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <dt className="mt-4 text-sm text-sage-muted">{item.label}</dt>
                <dd className="mt-1 font-display text-xl leading-tight font-semibold text-white">
                  {item.value}
                </dd>
                <dd className="mt-2 max-w-[15rem] text-sm leading-relaxed text-sage-muted">
                  {item.note}
                </dd>
              </div>
            );
          })}
        </dl>

        <p className="mt-12 text-center text-sm text-sage-muted">
          {siteConfig.event.scheduleNote}
        </p>
      </div>
    </section>
  );
}
