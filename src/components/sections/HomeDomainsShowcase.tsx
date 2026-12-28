import { Link } from "react-router-dom";
import { ArrowDown, ArrowUpRight, MousePointerClick } from "lucide-react";
import { buildDomainRoute, ROUTES } from "@/constants/routes";
import {
  OFFICIAL_DOMAINS,
  getDomainProblemCount,
} from "@/data/problemStatements";
import { ActionLink } from "@/components/ui/ActionLink";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { EnergySparks, EnergyWires } from "@/components/ui/EnergyField";
import { domainStyleVars } from "@/lib/domainTheme";
import { useReveal } from "@/hooks/useReveal";

const SHOWCASE_SPARKS = [
  { left: "6%", top: "18%", size: 2, delay: "0s", duration: "5.4s" },
  { left: "22%", top: "72%", size: 2.5, delay: "1.6s", duration: "6.2s" },
  { left: "48%", top: "10%", size: 2, delay: "2.8s", duration: "5.8s" },
  { left: "70%", top: "80%", size: 2, delay: "0.9s", duration: "6.6s" },
  { left: "88%", top: "30%", size: 2.5, delay: "3.2s", duration: "5.9s" },
] as const;

/**
 * Homepage showcase of the five official domains — image-backed cards that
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
      className="relative overflow-hidden border-t border-emerald-400/12 bg-[linear-gradient(170deg,#02100c_0%,#05241a_38%,#03150f_100%)] py-20 sm:py-28"
    >
      {/* Section 03 texture: fine dot-matrix + centered energy halo + wires */}
      <div
        className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-45"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-tech-dots opacity-45"
        aria-hidden="true"
      />
      <div
        className="animate-aurora pointer-events-none absolute top-1/3 left-1/2 h-[32rem] w-[50rem] max-w-[130vw] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(52,211,153,0.16),rgba(15,90,60,0.08)_50%,transparent_75%)] blur-[90px]"
        aria-hidden="true"
      />
      <EnergyWires
        variant="wide"
        intensity={0.6}
        className="h-full w-full opacity-50"
      />
      <EnergySparks sparks={SHOWCASE_SPARKS} />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading
          eyebrow="03 // Official Domains"
          title="Five domains. One stage for your idea."
          description="Pick the track that matches your strengths and dive into the problem statements inside it."
          action={
            <ActionLink
              to={ROUTES.DOMAINS}
              label="View All Domains"
              variant="inline"
            />
          }
        />

        {/* Instruction — clickable domains with an animated cue pointing at the cards */}
        <div className="reveal-child mt-10 flex flex-col items-center gap-1.5 sm:mt-12">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-400/35 bg-emerald-950/50 px-4 py-2 shadow-[0_0_26px_-8px_rgba(52,211,153,0.85)] backdrop-blur-md">
            <MousePointerClick
              className="h-4 w-4 shrink-0 text-emerald-300"
              aria-hidden="true"
            />
            <p className="text-center text-[13px] font-medium text-emerald-100 sm:text-sm">
              Click on a domain to explore its problem statements.
            </p>
          </div>
          <span
            aria-hidden="true"
            className="animate-arrow-nudge inline-flex h-7 items-center justify-center text-emerald-300"
          >
            <ArrowDown className="h-6 w-6" strokeWidth={2} />
          </span>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-9 lg:grid-cols-3">
          {OFFICIAL_DOMAINS.map((domain, index) => {
            const Icon = domain.icon;
            const count = getDomainProblemCount(domain.id);
            const span = index === 0 ? "sm:col-span-2 lg:col-span-2" : "";
            return (
              <div key={domain.id} className={`reveal-child ${span}`}>
              <Link
                to={buildDomainRoute(domain.id)}
                style={{
                  ...domainStyleVars(domain.theme),
                  animationDelay: `${index * 0.35}s`,
                }}
                className="domain-scope domain-card domain-float group relative flex h-full min-h-[14rem] flex-col justify-end overflow-hidden rounded-3xl border bg-forest-deep p-6 hover:-translate-y-1.5 sm:p-7"
              >
                <img
                  src={domain.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-700 ease-out group-hover:scale-110"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#020705] via-[#020705]/70 to-[#020705]/20"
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
                  <span className="domain-chip rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.16em] backdrop-blur-sm">
                    {domain.code}
                  </span>
                </div>

                <h3 className="relative mt-4 font-display text-xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-[color:var(--d-primary)] sm:text-2xl">
                  {domain.name}
                </h3>
                <p className="relative mt-2 max-w-md text-sm leading-relaxed text-sage-muted">
                  {domain.tagline}
                </p>

                <div
                  className="relative mt-5 flex items-center justify-between border-t pt-4"
                  style={{ borderColor: "rgb(var(--d-rgb) / 0.18)" }}
                >
                  <span
                    className="font-mono text-xs font-medium tracking-wide"
                    style={{ color: "var(--d-primary)" }}
                  >
                    {count} Problem Statements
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
