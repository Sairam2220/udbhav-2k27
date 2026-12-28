import { FileText, Rocket } from "lucide-react";
import { Link } from "react-router-dom";
import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { ActionLink } from "@/components/ui/ActionLink";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

const ROUND_ICONS = [FileText, Rocket] as const;

/**
 * Hackathon Journey: the two rounds on one connected line — horizontal from
 * md up, vertical on phones.
 */
export function HomeJourney() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  return (
    <section
      ref={ref}
      id="home-journey"
      className="surface-journey relative overflow-hidden py-16 sm:py-24"
    >
      <div
        className={`reveal relative mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading title="Hackathon Journey" align="center" />

        <ol className="journey-line relative mt-12 grid grid-cols-1 gap-12 md:mt-16 md:grid-cols-2 md:gap-10">
          {siteConfig.event.rounds.map((round, index) => {
            const Icon = ROUND_ICONS[index] ?? Rocket;
            return (
              <li
                key={round.label}
                className="reveal-child relative flex gap-5 md:flex-col md:items-center md:gap-0 md:text-center"
              >
                <span className="relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-emerald-300/80 bg-[#0a3326] text-emerald-200 shadow-[0_0_34px_-4px_rgba(52,211,153,0.8)] md:h-20 md:w-20">
                  <Icon
                    className="h-8 w-8 md:h-9 md:w-9"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                </span>
                <div className="md:mt-7">
                  <p className="font-display text-base font-semibold text-emerald-300">
                    {round.label}
                  </p>
                  <h3 className="mt-1 font-display text-2xl leading-tight font-bold text-balance text-white sm:text-3xl">
                    {round.title}
                  </h3>
                  <p className="mt-3 max-w-md text-[15px] leading-relaxed text-sage-bright/90">
                    {round.summary}
                  </p>
                  <p className="mt-4 font-display text-lg font-semibold text-emerald-200">
                    Fee: {round.fee}
                  </p>
                  {index === 1 ? (
                    <Link
                      to={ROUTES.ROUND_2}
                      className="mt-1 inline-block py-1 text-sm text-sage-bright underline underline-offset-4 hover:text-white"
                    >
                      Round 2 payment for shortlisted teams
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="mt-14 flex justify-center">
          <ActionLink
            to={ROUTES.DOMAINS}
            label="View Problem Statements"
            variant="primary"
          />
        </div>
      </div>
    </section>
  );
}
