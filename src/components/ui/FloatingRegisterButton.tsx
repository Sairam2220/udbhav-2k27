import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import type { HomeButton } from "@/hooks/useHomeButtons";

/** A dark tab on the left edge, with its label on one or two lines. */
function EdgeTab({ to, lines: [first, second] }: HomeButton) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-12 items-center rounded-r-full border border-l-0 border-emerald-300/40 bg-[#03120c]/90 py-1.5 pr-2.5 pl-2.5 text-left text-[10px] leading-[1.35] font-bold tracking-[0.03em] whitespace-nowrap text-emerald-200 uppercase shadow-[0_0_22px_-8px_rgba(52,211,153,0.8)] backdrop-blur-md transition-all duration-300 hover:border-emerald-200/70 hover:text-white min-[96rem]:pr-4 min-[96rem]:pl-4 min-[96rem]:text-xs"
    >
      <span>
        {first}
        {second ? (
          <>
            {" "}
            <br />
            {second}
          </>
        ) : null}
      </span>
    </Link>
  );
}

/**
 * Fixed column of tabs on the left edge: Register Now, Know Your Payment Status,
 * then every optional button. The column hangs from a fixed point, so the first
 * two never move when an admin shows or hides a button; the others close up
 * below them. Page containers keep a matching gutter (see .public-shell).
 *
 * Hidden on small screens, where the menu has the same buttons in this order.
 */
export function LeftRegisterButton({
  buttons,
}: {
  buttons: readonly HomeButton[];
}) {
  return (
    <nav
      aria-label="Quick links"
      className="fixed top-[calc(50%-50px)] left-0 z-40 hidden flex-col items-start gap-3 lg:flex"
    >
      <Link
        to={ROUTES.REGISTER}
        aria-label="Register Now for UDBHAV 2K27"
        className="group block"
      >
        <span className="cta-energy relative inline-flex h-10 items-center gap-2 rounded-r-full border border-l-0 border-emerald-300/50 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 pr-3.5 pl-2.5 min-[96rem]:pr-4 min-[96rem]:pl-4 text-emerald-950 shadow-[0_0_28px_-4px_rgba(16,185,129,0.95)] transition-all duration-300 group-hover:shadow-[0_0_38px_-2px_rgba(52,211,153,1)] group-active:scale-[0.97]">
          <span className="relative text-[11px] leading-none font-bold tracking-[0.04em] min-[96rem]:text-xs min-[96rem]:tracking-[0.08em] whitespace-nowrap uppercase">
            Register Now
          </span>
          <ArrowUpRight
            className="relative hidden h-4 w-4 shrink-0 min-[96rem]:block transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </span>
      </Link>
      <EdgeTab
        to={ROUTES.PAYMENT_STATUS}
        lines={["Know Your", "Payment Status"]}
      />
      {buttons.map((button) => (
        <EdgeTab key={button.to} {...button} />
      ))}
    </nav>
  );
}
