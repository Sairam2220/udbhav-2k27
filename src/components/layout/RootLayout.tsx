import { Outlet, useLocation } from "react-router-dom";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { LeftRegisterButton } from "@/components/ui/FloatingRegisterButton";

export function RootLayout() {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-obsidian text-sage-bright">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-lg focus:bg-emerald-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-emerald-950"
      >
        Skip to main content
      </a>
      <Navbar />
      <LeftRegisterButton />
      {/* At lg+ a left gutter is reserved for the fixed Register Now pill so it
          never sits on top of page content. The hero opts out of this gutter to
          remain a full-bleed, viewport-centred composition. */}
      <main id="main-content" className="flex flex-1 flex-col lg:pl-48">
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
