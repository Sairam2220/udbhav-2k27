import {
  BrainCircuit,
  Code2,
  Cpu,
  HeartPulse,
  ShieldCheck,
} from "lucide-react";
import type {
  DomainSlug,
  DomainTheme,
  OfficialDomain,
  ProblemStatement,
} from "@/types";
import { AIML_PROBLEM_STATEMENTS } from "@/data/ps/aiml";
import { CYBER_PROBLEM_STATEMENTS } from "@/data/ps/cyber";
import { IOT_PROBLEM_STATEMENTS } from "@/data/ps/iot";
import { WEB_PROBLEM_STATEMENTS } from "@/data/ps/web";
import { HMA_PROBLEM_STATEMENTS } from "@/data/ps/hma";

/**
 * Official per-domain colour identity.
 * Each of the five official domains keeps its own distinct accent — indigo
 * violet for AI & ML, sky blue for Cybersecurity, amber for IoT & Automation,
 * rose-pink for Web & App Dev, and fresh green for Healthcare, Medicine &
 * Agriculture — so cards are never visually interchangeable.
 */
export const DOMAIN_THEMES: Record<DomainSlug, DomainTheme> = {
  aiml: {
    primary: "#a78bfa",
    light: "#ddd6fe",
    deep: "#2e1065",
    rgb: "167 139 250",
    label: "VIOLET",
  },
  cyber: {
    primary: "#38bdf8",
    light: "#bae6fd",
    deep: "#082f49",
    rgb: "56 189 248",
    label: "SKY",
  },
  iot: {
    primary: "#fbbf24",
    light: "#fef3c7",
    deep: "#451a03",
    rgb: "251 191 36",
    label: "AMBER",
  },
  web: {
    primary: "#fb7185",
    light: "#fecdd3",
    deep: "#4c0519",
    rgb: "251 113 133",
    label: "ROSE",
  },
  hma: {
    primary: "#34d399",
    light: "#a7f3d0",
    deep: "#022c22",
    rgb: "52 211 153",
    label: "EMERALD",
  },
};

/**
 * Accent for the separate First Year UI-Based Innovation Challenge.
 * The Domain pages use the gold identity for this category, while the About
 * section presents it in the site-wide dark emerald theme.
 */
export const FIRST_YEAR_THEME: DomainTheme = {
  primary: "#fbbf24",
  light: "#fde68a",
  deep: "#451a03",
  rgb: "251 191 36",
  label: "GOLD",
};

/** Emerald variant used where the First Year category sits on emerald pages (About). */
export const FIRST_YEAR_EMERALD_THEME: DomainTheme = {
  primary: "#34d399",
  light: "#a7f3d0",
  deep: "#022c22",
  rgb: "52 211 153",
  label: "EMERALD",
};

/**
 * Single centralized source of truth for the FIVE official UDBHAV 2K27 domains
 * and all 100 unique Problem Statements (20 per domain).
 *
 * Healthcare, Medicine & Agriculture is intentionally ONE combined HMA domain.
 */
export const OFFICIAL_DOMAINS: readonly OfficialDomain[] = [
  {
    id: "aiml",
    code: "AIML",
    name: "Artificial Intelligence & Machine Learning",
    shortName: "AI & ML",
    tagline: "Applied intelligence built for real-world decisions.",
    description:
      "Build intelligent systems that turn raw data into useful decisions — across predictive modeling, computer vision, local-language AI, and responsible machine learning.",
    focusAreas: [
      "Prediction",
      "Computer Vision",
      "Local-Language NLP",
      "Responsible AI",
    ],
    icon: BrainCircuit,
    accentGradient: "from-violet-400/20 via-indigo-500/10 to-transparent",
    theme: DOMAIN_THEMES.aiml,
    image: "/images/domain-aiml.jpg",
  },
  {
    id: "cyber",
    code: "CYBER",
    name: "Cybersecurity",
    shortName: "Cybersecurity",
    tagline: "Resilient defenses, trust, and digital safety.",
    description:
      "Engineer practical defenses for everyday digital life — phishing awareness, secure authentication, privacy protection, fraud detection, and threat monitoring.",
    focusAreas: [
      "Phishing Safety",
      "Authentication",
      "Privacy",
      "Threat Monitoring",
    ],
    icon: ShieldCheck,
    accentGradient: "from-sky-400/20 via-blue-500/10 to-transparent",
    theme: DOMAIN_THEMES.cyber,
    image: "/images/domain-cyber.jpg",
  },
  {
    id: "iot",
    code: "IOT",
    name: "IoT & Smart Automation",
    shortName: "IoT & Automation",
    tagline: "Connected sensing for smarter environments.",
    description:
      "Design hardware-software prototypes that connect the physical world — energy conservation, water management, environmental sensing, and smart campus infrastructure.",
    focusAreas: [
      "Energy Saving",
      "Water Control",
      "Environmental Sensing",
      "Automation",
    ],
    icon: Cpu,
    accentGradient: "from-amber-400/20 via-orange-500/10 to-transparent",
    theme: DOMAIN_THEMES.iot,
    image: "/images/domain-iot.jpg",
  },
  {
    id: "web",
    code: "WEB",
    name: "Web & App Development",
    shortName: "Web & App Dev",
    tagline: "Inclusive digital platforms engineered to scale.",
    description:
      "Ship purposeful web and mobile products spanning accessibility, offline-first education, civic services, workflow orchestration, and community productivity.",
    focusAreas: ["Accessibility", "Education", "Public Services", "Workflows"],
    icon: Code2,
    accentGradient: "from-rose-400/20 via-pink-500/10 to-transparent",
    theme: DOMAIN_THEMES.web,
    image: "/images/domain-web.jpg",
  },
  {
    id: "hma",
    code: "HMA",
    name: "Healthcare, Medicine & Agriculture",
    shortName: "Health & Agriculture",
    tagline: "Technology serving human well-being and food systems.",
    description:
      "Solve critical grassroots challenges across healthcare accessibility, hospital workflows, public health awareness, crop monitoring, farmer support, and perishable supply chains.",
    focusAreas: [
      "Healthcare Access",
      "Public Health",
      "Crop Intelligence",
      "Agriculture Supply Chain",
    ],
    icon: HeartPulse,
    accentGradient: "from-emerald-400/20 via-green-500/10 to-transparent",
    theme: DOMAIN_THEMES.hma,
    image: "/images/domain-hma.jpg",
  },
] as const;

export const ALL_PROBLEM_STATEMENTS: readonly ProblemStatement[] = [
  ...AIML_PROBLEM_STATEMENTS,
  ...CYBER_PROBLEM_STATEMENTS,
  ...IOT_PROBLEM_STATEMENTS,
  ...WEB_PROBLEM_STATEMENTS,
  ...HMA_PROBLEM_STATEMENTS,
] as const;

export function getDomainById(
  domainId: string | undefined,
): OfficialDomain | undefined {
  if (!domainId) return undefined;
  const normalized = domainId.toLowerCase();
  return OFFICIAL_DOMAINS.find(
    (domain) =>
      domain.id === normalized || domain.code.toLowerCase() === normalized,
  );
}

export function getProblemStatementsByDomain(
  domainId: DomainSlug,
): readonly ProblemStatement[] {
  return ALL_PROBLEM_STATEMENTS.filter((ps) => ps.domainId === domainId);
}

export function getDomainProblemCount(domainId: DomainSlug): number {
  return ALL_PROBLEM_STATEMENTS.reduce(
    (count, ps) => (ps.domainId === domainId ? count + 1 : count),
    0,
  );
}

export function getProblemStatementById(
  psId: string | undefined,
): ProblemStatement | undefined {
  if (!psId) return undefined;
  const normalized = psId.trim().toUpperCase();
  return ALL_PROBLEM_STATEMENTS.find(
    (ps) => ps.id.toUpperCase() === normalized,
  );
}
