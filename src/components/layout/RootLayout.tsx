import { usePageMeta } from "@/hooks/usePageMeta";
import { Outlet, useLocation } from "react-router-dom";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { LeftRegisterButton } from "@/components/ui/FloatingRegisterButton";
import { ROUTES } from "@/constants/routes";

export function RootLayout() {
  usePageMeta();
  const { pathname } = useLocation();

  return (
    <div className="public-shell isolate flex min-h-screen w-full flex-col text-sage-bright">
      {/* Shared emerald atmosphere behind every public page. */}
      <div className="site-atmosphere" aria-hidden="true">
        {pathname === ROUTES.REGISTER && (
          <div className="registration-backdrop" />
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
    </div>
  );
}
