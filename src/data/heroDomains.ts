import { GraduationCap } from "lucide-react";
import {
  FIRST_YEAR_EMERALD_THEME,
  OFFICIAL_DOMAINS,
  getProblemStatementsByDomain,
} from "@/data/problemStatements";
import {
  FIRST_YEAR_CATEGORY,
  FIRST_YEAR_PROBLEM_STATEMENTS,
} from "@/data/firstYearProblemStatements";
import {
  buildDomainRoute,
  buildFirstYearPsRoute,
  buildFirstYearRoute,
  buildProblemStatementRoute,
} from "@/constants/routes";
import type { DomainTheme, OfficialDomain } from "@/types";
import type { LucideIcon } from "lucide-react";

/** One row of a problem statement list. */
export interface ProblemStatementRow {
  id: string;
  title: string;
  to: string;
}

/**
 * A domain as shown on the site, in the registration form and in the admin
 * console. Everything is derived from the existing domain and problem
 * statement data: same IDs, same mappings.
 */
export interface EventDomain {
  id: string;
  code: string;
  /** Short label (orbit icon, tables). */
  shortName: string;
  /** Full display name. */
  name: string;
  tagline: string;
  description: string;
  image: string;
  /** Small square crop of `image` for the hero orbit. */
  orbImage: string;
  icon: LucideIcon;
  theme: DomainTheme;
  to: string;
  problemStatements: readonly ProblemStatementRow[];
}

/** Value stored in teams.domain_id for the First-Year UI/UX Track. */
export const FIRST_YEAR_DOMAIN_ID = "first-year";

function fromOfficial(domain: OfficialDomain): EventDomain {
  return {
    id: domain.id,
    code: domain.code,
    shortName: domain.shortName,
    name: domain.name,
    tagline: domain.tagline,
    description: domain.description,
    image: domain.image,
    orbImage: `/images/orb-${domain.id}.webp`,
    icon: domain.icon,
    theme: domain.theme,
    to: buildDomainRoute(domain.id),
    problemStatements: getProblemStatementsByDomain(domain.id).map((ps) => ({
      id: ps.id,
      title: ps.title,
      to: buildProblemStatementRoute(ps.id),
    })),
  };
}

/** Display order of the four open domains; the First-Year track follows. */
const ORDER: OfficialDomain["id"][] = ["aiml", "iot", "cyber", "web"];

const firstYear: EventDomain = {
  id: FIRST_YEAR_DOMAIN_ID,
  code: "UI/UX",
  shortName: "First\u2011Year UI/UX",
  name: "First-Year UI/UX Track",
  tagline: FIRST_YEAR_CATEGORY.tagline,
  description: FIRST_YEAR_CATEGORY.description,
  image: "/images/about-innovation.jpg",
  orbImage: "/images/orb-fy.webp",
  icon: GraduationCap,
  theme: FIRST_YEAR_EMERALD_THEME,
  to: buildFirstYearRoute(),
  problemStatements: FIRST_YEAR_PROBLEM_STATEMENTS.map((ps) => ({
    id: ps.id,
    title: ps.title,
    to: buildFirstYearPsRoute(ps.id),
  })),
};

/** Exactly five domains, in display order. */
export const EVENT_DOMAINS: readonly EventDomain[] = [
  ...ORDER.map((id) =>
    fromOfficial(OFFICIAL_DOMAINS.find((d) => d.id === id)!),
  ),
  firstYear,
];

/**
 * Every domain a stored registration can reference: the five event domains plus
 * Healthcare, Medicine & Agriculture, which is no longer offered but may appear
 * in existing records. Used by the admin and coordinator consoles.
 */
export const ALL_DOMAINS: readonly EventDomain[] = [
  ...EVENT_DOMAINS,
  ...OFFICIAL_DOMAINS.filter((d) => !ORDER.includes(d.id)).map(fromOfficial),
];

export function findDomain(id: string | undefined): EventDomain | undefined {
  return ALL_DOMAINS.find((d) => d.id === id);
}

export function findProblemStatement(
  psId: string | undefined,
): (ProblemStatementRow & { domainId: string }) | undefined {
  for (const domain of ALL_DOMAINS) {
    const ps = domain.problemStatements.find((p) => p.id === psId);
    if (ps) return { ...ps, domainId: domain.id };
  }
  return undefined;
}
