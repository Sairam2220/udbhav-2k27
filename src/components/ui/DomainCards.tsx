import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { domainStyleVars } from "@/lib/domainTheme";

/**
 * The five event domains as equally sized, image-backed cards. Every card carries its own
 * domain identity colour so the tracks never look interchangeable, and opens
 * that domain's page.
 */
export function DomainCards({ className = "" }: { className?: string }) {
  return (
    <div
      className={`grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-6 ${className}`}
    >
      {EVENT_DOMAINS.map((domain, index) => {
        const Icon = domain.icon;
        // Same size for all five; the incomplete last row is centred.
        const position =
          index === 3
            ? "lg:col-start-2"
            : index === 4
              ? "sm:col-span-2 sm:mx-auto sm:w-[calc(50%-0.625rem)] lg:mx-0 lg:w-auto"
              : "";
        return (
          <div key={domain.id} className={`reveal-child lg:col-span-2 ${position}`}>
            <Link
              to={domain.to}
              style={{
                ...domainStyleVars(domain.theme),
                animationDelay: `${index * 0.35}s`,
              }}
              className="domain-scope domain-card domain-float group relative flex h-full min-h-[19rem] flex-col justify-end overflow-hidden rounded-3xl border bg-forest-deep p-6 hover:-translate-y-1.5 sm:p-7"
            >
              <img
                src={domain.image}
                alt=""
                loading="lazy"
                decoding="async"
                aria-hidden="true"
                className="domain-card-image absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 domain-card-shade"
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

              <h3 className="relative mt-4 font-display text-xl font-semibold tracking-tight text-white transition-colors group-hover:text-[color:var(--d-primary)] sm:text-2xl">
                {domain.name}
              </h3>
              <p className="relative mt-2 max-w-md text-sm leading-relaxed text-sage-bright">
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
  );
}
