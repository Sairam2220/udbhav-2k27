import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { NAV_ITEMS, siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import type { HomeButton } from "@/hooks/useHomeButtons";

/** A link is active on its page and on the pages below it. */
function isNavActive(to: string, pathname: string): boolean {
  if (to === ROUTES.HOME) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

/**
 * Sticky top navigation.
 * Desktop: [SRKR crest + SRKR Engineering College] · nav links · [CSI mark + SRKR CSI Club].
 * The college identity leads on the far left, the CSI club identity closes on the far right.
 */
export function Navbar({ buttons }: { buttons: readonly HomeButton[] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 16);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.key]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={`sticky top-0 z-50 w-full shadow-[0_1px_0_rgba(110,231,183,0.2)] transition-all duration-300 ${
        scrolled || menuOpen
          ? "bg-[#06251b]/95 backdrop-blur-xl"
          : "bg-[#06251b]/75 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
        <div className="flex h-[4.5rem] items-center justify-between gap-2 min-[400px]:gap-4 sm:h-20">
          {/* LEFT: SRKR crest + college identity */}
          <Link
            to={ROUTES.HOME}
            aria-label={`${siteConfig.collegeName}, Bhimavaram — Home`}
            className="group inline-flex min-w-0 items-center gap-2 sm:shrink-0 sm:gap-3.5"
          >
            <img
              src="/images/logo-srkr-trimmed.png"
              alt=""
              width={115}
              height={126}
              className="h-[2.9rem] w-auto shrink-0 min-[400px]:h-[3.25rem] object-contain drop-shadow-[0_0_14px_rgba(16,185,129,0.45)] transition-transform duration-300 group-hover:scale-105 sm:h-[4.25rem]"
            />
            <span className="flex min-w-0 flex-col">
              <span className="font-display text-[13px] leading-[1.15] font-bold tracking-[0.01em] text-white min-[360px]:text-xs min-[375px]:text-[13px] min-[385px]:text-sm min-[420px]:text-[15px] sm:text-lg sm:whitespace-nowrap lg:text-xl xl:text-lg min-[87.5rem]:text-[1.4rem]">
                {siteConfig.collegeName}
              </span>
              <span className="mt-0.5 hidden text-[11px] leading-tight font-semibold tracking-[0.14em] text-emerald-300 uppercase sm:mt-1 sm:block sm:text-[13px]">
                Bhimavaram
              </span>
            </span>
          </Link>

          {/* RIGHT cluster: desktop nav + club identity; mobile menu toggle */}
          <div className="flex shrink-0 items-center gap-2 min-[420px]:gap-3 sm:gap-4 lg:gap-5 min-[87.5rem]:gap-6">
            {/* Desktop primary navigation */}
            <nav
              aria-label="Primary"
              className="hidden items-center gap-0.5 xl:flex"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = isNavActive(item.to, location.pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={isActive ? "page" : undefined}
                    className={`group relative px-3 py-2.5 text-[15px] font-semibold whitespace-nowrap transition-colors duration-200 min-[87.5rem]:px-3.5 min-[87.5rem]:text-base ${
                      isActive
                        ? "text-emerald-300"
                        : "text-sage-bright hover:text-white"
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute right-3 bottom-0.5 left-3 h-0.5 rounded-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent transition-all duration-300 ${
                        isActive
                          ? "scale-x-100 opacity-100"
                          : "scale-x-0 opacity-0 group-hover:scale-x-75 group-hover:opacity-60"
                      }`}
                    />
                  </Link>
                );
              })}
            </nav>

            {/* Desktop Register Now — prominent emerald pill in the main navbar, same flow as the fixed pill */}
            <Link
              to={ROUTES.REGISTER}
              aria-label="Register Now for UDBHAV 2K27"
              className="cta-energy group relative hidden shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-4 py-2.5 text-[13px] font-bold tracking-[0.06em] whitespace-nowrap min-[87.5rem]:px-5 min-[87.5rem]:text-sm text-emerald-950 uppercase shadow-[0_0_24px_-4px_rgba(16,185,129,0.9)] ring-1 ring-emerald-300/60 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_34px_-2px_rgba(52,211,153,1)] active:scale-[0.97] min-[50rem]:inline-flex"
            >
              <span className="relative">Register Now</span>
              <ArrowUpRight
                className="relative h-6 w-6 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </Link>

            {/* CSI club identity — right edge, single brand lock-up (no duplicated logo) */}
            <Link
              to={ROUTES.HOME}
              aria-label={`${siteConfig.organizer} — Home`}
              className="group inline-flex shrink-0 items-center gap-1.5 sm:gap-3"
            >
              {/* Two short lines on phones and tablets, one line from lg up */}
              <span className="hidden flex-col items-end leading-tight min-[360px]:flex">
                <span className="text-right font-display text-[13px] leading-[1.15] font-bold tracking-[0.01em] whitespace-nowrap min-[400px]:text-sm sm:text-base min-[87.5rem]:text-xl">
                  <span className="block text-sage-bright lg:inline">
                    {siteConfig.brandPrimary}
                  </span>{" "}
                  <span className="csi-shine block lg:inline">
                    {siteConfig.brandAccent}
                  </span>
                </span>
                <span className="mt-1 hidden text-[11px] font-semibold tracking-[0.14em] whitespace-nowrap text-sage-bright/85 uppercase lg:block">
                  Student Branch
                </span>
              </span>
              <img
                src="/images/logo-csi-trimmed.png"
                alt="CSI — Computer Society of India"
                width={114}
                height={114}
                className="h-[2.6rem] w-auto object-contain drop-shadow-[0_0_12px_rgba(16,185,129,0.45)] transition-transform duration-300 group-hover:scale-105 min-[400px]:h-[2.9rem] sm:h-16"
              />
            </Link>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              aria-label={
                menuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              className="inline-flex h-11 w-11 items-center min-[420px]:h-12 min-[420px]:w-12 justify-center rounded-lg border border-emerald-400/25 bg-emerald-950/50 text-sage-bright transition-colors hover:border-emerald-400/55 hover:text-emerald-300 xl:hidden"
            >
              {menuOpen ? (
                <X className="h-7 w-7" aria-hidden="true" />
              ) : (
                <Menu className="h-7 w-7" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer: overlays the page, so closing it never shifts the content */}
      <nav
        id="mobile-navigation"
        aria-label="Mobile"
        className={`absolute inset-x-0 top-full overflow-x-hidden border-emerald-400/10 bg-[#06251b] transition-[max-height,opacity] duration-300 ease-out xl:hidden ${
          menuOpen
            ? "max-h-[calc(100dvh-5rem)] overflow-y-auto border-t opacity-100"
            : "max-h-0 overflow-y-hidden opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-[90rem] flex-col gap-1 px-4 py-4 sm:px-6">
          {NAV_ITEMS.map((item) => {
            const isActive = isNavActive(item.to, location.pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? "page" : undefined}
                tabIndex={menuOpen ? 0 : -1}
                className={`rounded-xl px-4 py-3.5 text-base font-semibold transition-colors duration-200 ${
                  isActive
                    ? "border border-emerald-400/25 bg-emerald-500/10 text-emerald-300"
                    : "border border-transparent text-sage-muted hover:bg-emerald-950/50 hover:text-sage-bright"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            to={ROUTES.REGISTER}
            aria-label="Register Now for UDBHAV 2K27"
            tabIndex={menuOpen ? 0 : -1}
            className="cta-energy relative mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-4 py-3 text-sm font-bold tracking-[0.06em] text-emerald-950 uppercase shadow-[0_0_22px_-4px_rgba(16,185,129,0.85)] ring-1 ring-emerald-300/60 transition-all duration-300 active:scale-[0.98]"
          >
            <span className="relative">Register Now</span>
            <ArrowUpRight className="relative h-6 w-6" aria-hidden="true" />
          </Link>
          {/* Large screens have these as tabs on the left edge instead. Same
              order, and the same left edge as the links above. */}
          {[
            { to: ROUTES.PAYMENT_STATUS, lines: ["Know Your Payment Status"] },
            ...buttons,
          ].map(({ to, lines }, i) => (
            <Link
              key={to}
              to={to}
              tabIndex={menuOpen ? 0 : -1}
              className={`rounded-xl border border-emerald-400/30 bg-emerald-950/40 px-4 py-3 text-left text-sm font-semibold text-emerald-200 transition-colors hover:text-white lg:hidden ${i === 0 ? "mt-2" : "mt-1"}`}
            >
              {lines.join(" ")}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
