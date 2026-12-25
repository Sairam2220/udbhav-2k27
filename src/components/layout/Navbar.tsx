import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { NAV_ITEMS, siteConfig } from '@/config/site';
import { ROUTES } from '@/constants/routes';

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 16);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled || menuOpen
          ? 'border-b border-emerald-400/15 bg-[#020705]/85 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto grid h-20 max-w-7xl grid-cols-[1fr_auto] items-center px-5 sm:px-8 lg:grid-cols-[1fr_auto_1fr] lg:px-10">
        {/* Left: SRKR (normal) + CSI CLUB (left-to-right shine strictly on these words) */}
        <Link
          to={ROUTES.HOME}
          className="inline-flex w-fit items-center gap-2 font-display text-lg font-bold tracking-[0.06em] whitespace-nowrap sm:text-xl"
          aria-label="SRKR CSI CLUB — Home"
        >
          <span className="text-sage-bright">{siteConfig.brandPrefix}</span>
          <span className="csi-shine">{siteConfig.brandHighlight}</span>
        </Link>

        {/* Center: Primary navigation links (no Register Now button) */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === ROUTES.HOME}
              className={({ isActive }) =>
                `group relative px-4 py-2 text-sm font-medium tracking-wide transition-colors duration-200 ${
                  isActive
                    ? 'text-emerald-300'
                    : 'text-sage-muted hover:text-sage-bright'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute right-4 bottom-0.5 left-4 h-px bg-gradient-to-r from-transparent via-emerald-400 to-transparent transition-all duration-300 ${
                      isActive
                        ? 'scale-x-100 opacity-100'
                        : 'scale-x-0 opacity-0 group-hover:scale-x-75 group-hover:opacity-60'
                    }`}
                  />
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Right spacer on desktop for true center alignment; mobile hamburger toggle */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-950/40 text-sage-bright transition-colors hover:border-emerald-400/50 hover:text-emerald-300 lg:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <nav
        id="mobile-navigation"
        aria-label="Mobile"
        className={`overflow-hidden transition-[max-height,opacity] duration-300 ease-out lg:hidden ${
          menuOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-1 border-t border-emerald-400/10 px-5 py-4 sm:px-8">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === ROUTES.HOME}
              tabIndex={menuOpen ? 0 : -1}
              className={({ isActive }) =>
                `rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-200 ${
                  isActive
                    ? 'border border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
                    : 'border border-transparent text-sage-muted hover:bg-emerald-950/50 hover:text-sage-bright'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  );
}
