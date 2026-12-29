import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { KnowYourStatus } from "@/components/sections/KnowYourStatus";
import { NAV_ITEMS, siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";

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
export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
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
    if (!menuOpen) return setStatusOpen(false);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled || menuOpen
          ? "bg-[#06251b]/92 backdrop-blur-xl"
          : "bg-[#06251b]/60 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
        <div className="flex h-[4.5rem] items-center justify-between gap-2 min-[400px]:gap-4 sm:h-20">
          {/* LEFT: SRKR crest (enlarged) + college identity */}
          <Link
            to={ROUTES.HOME}
            aria-label={`${siteConfig.organizer} — Home`}
            className="group inline-flex min-w-0 items-center gap-2 min-[400px]:gap-3 sm:shrink-0"
          >
            <img
              src="/images/logo-srkr.png"
              alt="SRKR Engineering College emblem"
              width={176}
              height={176}
              className="h-11 w-11 object-contain drop-shadow-[0_0_14px_rgba(16,185,129,0.45)] transition-transform duration-300 group-hover:scale-105 sm:h-14 sm:w-14"
            />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="font-display text-[10px] font-semibold tracking-[0.1em] min-[400px]:tracking-[0.18em] text-emerald-300/90 uppercase sm:text-[11px]">
                {siteConfig.collegeName}
              </span>
              <span className="hidden truncate text-[11px] font-medium text-sage-muted sm:block">
                Bhimavaram
              </span>
            </span>
          </Link>

          {/* RIGHT cluster: desktop nav + club identity; mobile menu toggle */}
          <div className="flex shrink-0 items-center gap-3 min-[400px]:gap-4 lg:gap-6">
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
                    className={`group relative px-3 py-2 text-[13px] font-medium tracking-wide whitespace-nowrap transition-colors duration-200 ${
                      isActive
                        ? "text-emerald-300"
                        : "text-sage-muted hover:text-sage-bright"
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute right-3 bottom-0.5 left-3 h-px bg-gradient-to-r from-transparent via-emerald-400 to-transparent transition-all duration-300 ${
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
              className="cta-energy group relative hidden shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-4 py-2.5 text-[12px] font-bold tracking-[0.08em] whitespace-nowrap text-emerald-950 uppercase shadow-[0_0_24px_-4px_rgba(16,185,129,0.9)] ring-1 ring-emerald-300/60 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_34px_-2px_rgba(52,211,153,1)] active:scale-[0.97] sm:inline-flex"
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
              className="group inline-flex shrink-0 items-center gap-2.5"
            >
              <span className="hidden flex-col items-end leading-tight sm:flex">
                <span className="font-display text-[12px] font-bold tracking-[0.06em] whitespace-nowrap sm:text-[13px] lg:text-[15px]">
                  <span className="text-sage-bright">
                    {siteConfig.brandPrimary}
                  </span>{" "}
                  <span className="csi-shine">{siteConfig.brandAccent}</span>
                </span>
                <span className="font-mono text-[9px] tracking-[0.16em] text-sage-dim uppercase">
                  Student Branch
                </span>
              </span>
              <img
                src="/images/logo-csi.png"
                alt="CSI — Computer Society of India"
                width={150}
                height={120}
                className="h-9 w-auto object-contain drop-shadow-[0_0_12px_rgba(16,185,129,0.45)] transition-transform duration-300 group-hover:scale-105 sm:h-11"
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
              className="inline-flex h-12 w-12 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-950/50 text-sage-bright transition-colors hover:border-emerald-400/55 hover:text-emerald-300 xl:hidden"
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
                className={`rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-200 ${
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
          {/* Large screens have this as a tab on the left edge instead. */}
          <div className="mt-2 rounded-xl border border-emerald-400/30 bg-emerald-950/40 lg:hidden">
            <button
              type="button"
              aria-expanded={statusOpen}
              aria-controls="menu-status-panel"
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => setStatusOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-emerald-200"
            >
              Know Your Payment Status
              <ChevronDown
                className={`h-5 w-5 transition-transform ${statusOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
            {statusOpen ? (
              <div id="menu-status-panel" className="px-4 pb-4">
                <KnowYourStatus id="menu-status" />
              </div>
            ) : null}
          </div>
        </div>
      </nav>
    </header>
  );
}
