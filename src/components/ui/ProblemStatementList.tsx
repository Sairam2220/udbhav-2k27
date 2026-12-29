import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { ProblemStatementRow } from "@/data/heroDomains";

/**
 * Plain vertical list of problem statements, one row each:
 * PS ID | Problem Statement Name | View Problem Description.
 * A dark glass panel keeps the rows readable over the background scene.
 * Colours come from the surrounding `domain-scope`.
 */
export function ProblemStatementList({
  items,
  label,
}: {
  items: readonly ProblemStatementRow[];
  /** Accessible name of the list, e.g. the domain name. */
  label: string;
}) {
  return (
    <div className="ps-panel rounded-3xl border px-4 py-2 sm:px-6">
      <div
        aria-hidden="true"
        className="ps-row hidden border-b py-3 font-mono text-[11px] font-medium tracking-[0.16em] text-sage-muted uppercase md:grid"
      >
        <span>PS ID</span>
        <span>Problem Statement Name</span>
        <span className="text-right">Problem Description</span>
      </div>
      <ul aria-label={`${label} problem statements`}>
        {items.map((ps) => (
          <li
            key={ps.id}
            className="ps-row group grid border-b py-3.5 last:border-b-0"
          >
            <span
              className="font-mono text-[13px] font-semibold tracking-[0.06em] whitespace-nowrap"
              style={{ color: "var(--d-primary)" }}
            >
              {ps.id}
            </span>
            <span className="text-[15px] leading-snug font-medium text-sage-bright">
              {ps.title}
            </span>
            <Link
              to={ps.to}
              aria-label={`View problem description: ${ps.id}, ${ps.title}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap underline-offset-4 transition-colors hover:text-white hover:underline md:justify-self-end"
              style={{ color: "var(--d-primary)" }}
            >
              View Problem Description
              <ArrowRight
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
