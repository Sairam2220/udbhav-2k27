import type { ReactNode } from "react";

/**
 * The green smoke, rocks and castle fixed behind a whole page. Every public page
 * and every staff dashboard uses this one; the artwork is in globals.css.
 */
export function SmokeBackground({ children }: { children?: ReactNode }) {
  return (
    <div className="site-atmosphere" aria-hidden="true">
      {children}
    </div>
  );
}
