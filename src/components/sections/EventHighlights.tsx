import type { PointerEvent } from "react";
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
import "@/styles/udbhavCards.css";

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    label: "Event Type",
    value: siteConfig.eventType,
    note: "Built to turn bold ideas into working prototypes over two focused days.",
    isPrize: false,
  },
  {
    icon: GraduationCap,
    label: "Open To",
    value: "All Students",
    note: "Open to student innovators across the five official UDBHAV 2K27 domains.",
    isPrize: false,
  },
  {
    icon: Calendar,
    label: "Event Dates",
    value: siteConfig.event.dates,
    note: "Two action-packed days of ideation, building, and live demos.",
    isPrize: false,
  },
  {
    icon: Users,
    label: "Team Size",
    value: siteConfig.event.teamSize,
    note: "Build together — assemble a squad of four to six Avengers.",
    isPrize: false,
  },
  {
    icon: Trophy,
    label: "Prize Pool",
    value: siteConfig.event.prizePoolAmount,
    note: "Exciting cash rewards, recognition, and opportunities for standout teams.",
    isPrize: true,
  },
  {
    icon: Landmark,
    label: "Venue",
    value: "IT Block",
    note: "SRKR Engineering College, Bhimavaram.",
    isPrize: false,
  },
] as const;

function handleCardPointerMove(event: PointerEvent<HTMLElement>) {
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty("--x", `${event.clientX - rect.left}px`);
  el.style.setProperty("--y", `${event.clientY - rect.top}px`);
}

function handleCardPointerLeave(event: PointerEvent<HTMLElement>) {
  const el = event.currentTarget;
  el.style.removeProperty("--x");
  el.style.removeProperty("--y");
}

/** Event facts at a glance, one chamfered obsidian card each. */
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

        <div className="mt-12 grid grid-cols-1 gap-[22px] sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
          {HIGHLIGHTS.map((item, index) => {
            const Icon = item.icon;
            return (
              <article
                key={item.label}
                onPointerMove={handleCardPointerMove}
                onPointerLeave={handleCardPointerLeave}
                style={{ transitionDelay: `${index * 80}ms` }}
                className={`reveal-child ud-card ${item.isPrize ? "ud-card--prize" : ""}`}
              >
                <div className="ud-card__top">
                  <span className="ud-card__gem">
                    <Icon
                      className="ud-card__icon"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="ud-card__label">{item.label}</span>
                </div>
                <h3 className="ud-card__title">{item.value}</h3>
                <p className="ud-card__note">{item.note}</p>
              </article>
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
