import type { CSSProperties } from "react";
import type { DomainTheme } from "@/types";

/**
 * Inline CSS custom properties that carry a domain/category accent colour
 * through a whole subtree. Pair with the `.domain-*` utility classes in
 * globals.css so every card, icon, label and link inherits the same colour.
 */
export function domainScopeStyle(theme: DomainTheme): CSSProperties {
  return {
    "--d-primary": theme.primary,
    "--d-rgb": theme.rgb,
  } as CSSProperties;
}

/** Same helpers expressed as Tailwind arbitrary values for one-off styling. */
export function domainStyleVars(theme: DomainTheme): CSSProperties {
  return {
    "--d-primary": theme.primary,
    "--d-light": theme.light,
    "--d-rgb": theme.rgb,
  } as CSSProperties;
}

export function rgba(theme: DomainTheme, alpha: number): string {
  return `rgb(${theme.rgb} / ${alpha})`;
}
