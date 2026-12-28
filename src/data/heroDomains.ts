import { GraduationCap } from "lucide-react";
import {
  FIRST_YEAR_EMERALD_THEME,
  OFFICIAL_DOMAINS,
} from "@/data/problemStatements";
import { FIRST_YEAR_CATEGORY } from "@/data/firstYearProblemStatements";
import { buildDomainRoute, buildFirstYearRoute } from "@/constants/routes";
import type { DomainTheme, OfficialDomain } from "@/types";
import type { LucideIcon } from "lucide-react";

/**
 * One entry in the hero's six-icon orbit. The first five come straight from
 * the official domains (same IDs, names, themes, icons and problem-statement
 * routes); the sixth is the existing First-Year UI/UX track, which links to
 * its own real listing page — no mock data and no new domain IDs.
 */
export interface HeroDomain {
  id: string;
  code: string;
  /** Short label shown under the orbit icon. */
  label: string;
  /** Full accessible name. */
  name: string;
  icon: LucideIcon;
  theme: DomainTheme;
  to: string;
  /** True for the separate First-Year category (not an official domain). */
  isFirstYear?: boolean;
}

const HYPER_SHORT: Record<OfficialDomain["id"], string> = {
  aiml: "AI & ML",
  cyber: "Cybersecurity",
  iot: "IoT & Automation",
  web: "Web & Apps",
  hma: "Health & Agri",
};

/** Order roughly mirrors the event poster: AI, IoT, Cybersecurity, Web, HMA, First-Year. */
const ORDER: OfficialDomain["id"][] = ["aiml", "iot", "cyber", "web", "hma"];

const official: HeroDomain[] = ORDER.map((id) => {
  const domain = OFFICIAL_DOMAINS.find((d) => d.id === id)!;
  return {
    id: domain.id,
    code: domain.code,
    label: HYPER_SHORT[domain.id],
    name: domain.name,
    icon: domain.icon,
    theme: domain.theme,
    to: buildDomainRoute(domain.id),
  };
});

const firstYear: HeroDomain = {
  id: "first-year",
  code: "UI/UX",
  label: "First-Year UI/UX",
  name: FIRST_YEAR_CATEGORY.name,
  icon: GraduationCap,
  theme: FIRST_YEAR_EMERALD_THEME,
  to: buildFirstYearRoute(),
  isFirstYear: true,
};

/** Exactly six domain icons for the hero orbit. */
export const HERO_DOMAINS: readonly HeroDomain[] = [...official, firstYear];
