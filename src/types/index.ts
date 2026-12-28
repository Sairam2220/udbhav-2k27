import type { LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
}

export type DomainSlug = "aiml" | "cyber" | "iot" | "web" | "hma";

/**
 * Exact per-domain accent palette. These colours are the official domain
 * identities and are reused everywhere (cards, icons, detail pages, PS pages).
 */
export interface DomainTheme {
  /** Primary accent (icons, labels, borders, links). */
  primary: string;
  /** Lighter accent for highlights and hover text. */
  light: string;
  /** Deep accent for tinted surfaces. */
  deep: string;
  /** Ready-to-use rgba values for translucent lighting. */
  rgb: string;
  /** Short uppercase label for the palette, used in accessible labels only. */
  label: string;
}

export interface OfficialDomain {
  id: DomainSlug;
  code: "AIML" | "CYBER" | "IOT" | "WEB" | "HMA";
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  focusAreas: readonly string[];
  icon: LucideIcon;
  accentGradient: string;
  /** Exact identity colour for this domain — never swapped for another track. */
  theme: DomainTheme;
  /** Public image path used for the domain card artwork. */
  image: string;
}

/**
 * Official problem statement shape.
 * Deliberately limited to the four publicly displayed fields:
 * ID, Title, Domain and Problem Description.
 */
export interface ProblemStatement {
  id: string;
  domainId: DomainSlug;
  domainCode: OfficialDomain["code"];
  domainName: string;
  title: string;
  description: string;
}
