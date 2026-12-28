import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { ActionLink } from "@/components/ui/ActionLink";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { domainStyleVars } from "@/lib/domainTheme";
import { useReveal } from "@/hooks/useReveal";

/**
 * Homepage entry to the five domains — image-backed cards that
 * link directly into each domain's problem statement page. Every card carries
 * its own domain identity colour (icon, code chip, accent wash, hover glow,
 * counter and link) so the five tracks never look interchangeable.
 */
export function HomeDomainsShowcase() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  return (
    <section
      ref={ref}
      id="home-domains"
      className="surface-mist relative overflow-hidden py-16 sm:py-24"
    >
      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading
          title="Problem Statements"
          description="Choose one of five domains to see its problem statements."
          action={
            <ActionLink
              to={ROUTES.DOMAINS}
              label="View All Problem Statements"
              variant="inline"
            />
          }
        />

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {EVENT_DOMAINS.map((domain, index) => {
            const Icon = domain.icon;
            const span =
              index < 2
                ? "lg:col-span-3"
                : index === 4
                  ? "sm:col-span-2 lg:col-span-2"
                  : "lg:col-span-2";
            return (
              <div key={domain.id} className={`reveal-child ${span}`}>
                <Link
                  to={domain.to}
                  style={{
                    ...domainStyleVars(domain.theme),
                    animationDelay: `${index * 0.35}s`,
                  }}
                  className="domain-scope domain-card domain-float group relative flex h-full min-h-[17rem] flex-col justify-end overflow-hidden rounded-3xl border bg-forest-deep p-6 hover:-translate-y-1.5 sm:p-7"
                >
                  <img
                    src={domain.image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#03130c] via-[#03130c]/45 to-transparent"
                  />
                  {/* Domain-tinted wash */}
                  <div
                    aria-hidden="true"
                    className="domain-wash absolute inset-0 opacity-70 transition-opacity duration-500 group-hover:opacity-100"
                  />
                  {/* Top accent hairline in the domain colour */}
                  <span
                    aria-hidden="true"
                    className="domain-hairline pointer-events-none absolute inset-x-0 top-0 h-px opacity-60 transition-opacity duration-300 group-hover:opacity-100"
                  />

                  <div className="relative flex items-center gap-3">
                    <span className="domain-icon-box icon-glow flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border backdrop-blur-sm">
                      <Icon
                        className="h-9 w-9"
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                    </span>
                  </div>

                  <h3 className="relative mt-4 font-display text-xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-[color:var(--d-primary)] sm:text-2xl">
                    {domain.name}
                  </h3>
                  <p className="relative mt-2 max-w-md text-sm leading-relaxed text-sage-bright/90">
                    {domain.tagline}
                  </p>

                  <div
                    className="relative mt-5 flex items-center justify-between border-t pt-4"
                    style={{ borderColor: "rgb(var(--d-rgb) / 0.18)" }}
                  >
                    <span
                      className="text-sm font-medium"
                      style={{ color: "var(--d-primary)" }}
                    >
                      {domain.problemStatements.length} Problem Statements
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 text-sm font-medium transition-colors group-hover:text-white"
                      style={{ color: "var(--d-primary)" }}
                    >
                      <span>Explore</span>
                      <ArrowUpRight
                        className="h-7 w-7 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
