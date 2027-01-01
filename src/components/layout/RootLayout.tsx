import { useEffect, useState } from "react";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Outlet, useLocation } from "react-router-dom";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { LeftRegisterButton } from "@/components/ui/FloatingRegisterButton";
import { EnhancedBackground } from "@/components/ui/EnhancedBackground";
import { DoomBackground } from "@/components/background/DoomBackground";
import { ROUTES } from "@/constants/routes";

export function RootLayout() {
  usePageMeta();
  const { pathname } = useLocation();
  const [portalReveal, setPortalReveal] = useState(false);

  useEffect(() => {
    let fromPortal = false;
    try {
      fromPortal = sessionStorage.getItem("udbhav-portal-entry") === "1";
      if (fromPortal) sessionStorage.removeItem("udbhav-portal-entry");
    } catch {
      return;
    }
    if (!fromPortal) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPortalReveal(true);
    const timer = window.setTimeout(() => setPortalReveal(false), 620);
    return () => window.clearTimeout(timer);
  }, []);
  const isRegister = pathname === ROUTES.REGISTER;
  const hasSmoke =
    isRegister ||
    pathname === ROUTES.HOME ||
    pathname === ROUTES.IMPORTANT_DATES ||
    pathname === ROUTES.PRIVACY_POLICY ||
    pathname === ROUTES.PAYMENT_STATUS;
  const isDomainOrPsPage =
    pathname === ROUTES.DOMAINS ||
    pathname.startsWith(`${ROUTES.DOMAINS}/`) ||
    pathname.startsWith("/problem-statements/") ||
    pathname === ROUTES.FIRST_YEAR ||
    pathname.startsWith(`${ROUTES.FIRST_YEAR}/`);

  return (
    <div className="public-shell isolate flex min-h-screen w-full flex-col text-sage-bright">
      {/* Green smoke on Home, Register, Important Dates, Payment Status and Privacy Policy; sanctum behind Round 2; aether behind domains & problem statements; enhanced elsewhere. */}
      <div
        className={`site-atmosphere ${hasSmoke ? "smoke-scene" : ""}`}
        aria-hidden="true"
      >
        {hasSmoke ? (
          isRegister && <div className="registration-backdrop" />
        ) : pathname === ROUTES.ROUND_2 ? (
          <>
            <DoomBackground
              variant="sanctum"
              intensity={0.68}
              lightX={0.5}
              className="fixed inset-0"
            />
            <div className="pointer-events-none fixed inset-0 bg-[#020a06]/28" />
          </>
        ) : isDomainOrPsPage ? (
          <>
            <DoomBackground
              variant="aether"
              intensity={0.78}
              className="fixed inset-0"
            />
            <div className="pointer-events-none fixed inset-0 bg-[#020a06]/22" />
          </>
        ) : (
          <EnhancedBackground />
        )}
      </div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-lg focus:bg-emerald-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-emerald-950"
      >
        Skip to main content
      </a>
      <Navbar />
      <LeftRegisterButton />
      <main id="main-content" className="flex flex-1 flex-col">
        {/* Keyed on pathname so each route change plays a soft entrance
            (fade + rise) without remounting the nav/footer chrome. */}
        <div key={pathname} className="page-enter flex flex-1 flex-col">
          <Outlet />
        </div>
      </main>
      <Footer />
      {portalReveal && <div className="portal-arrival" aria-hidden="true" />}
    </div>
  );
}
