import { useEffect, useState } from "react";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Outlet, useLocation } from "react-router-dom";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { LeftRegisterButton } from "@/components/ui/FloatingRegisterButton";
import { SmokeBackground } from "@/components/ui/SmokeBackground";
import { ROUTES } from "@/constants/routes";
import { useHomeButtons } from "@/hooks/useHomeButtons";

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
  const buttons = useHomeButtons();

  return (
    <div className="public-shell isolate flex min-h-screen w-full flex-col text-sage-bright">
      {/* The same green smoke behind every public page. */}
      <SmokeBackground>
        {pathname === ROUTES.REGISTER && (
          <div className="registration-backdrop" />
        )}
      </SmokeBackground>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-lg focus:bg-emerald-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-emerald-950"
      >
        Skip to main content
      </a>
      <Navbar buttons={buttons} />
      <LeftRegisterButton buttons={buttons} />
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
