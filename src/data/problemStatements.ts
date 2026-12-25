import {
  BrainCircuit,
  Code2,
  Cpu,
  HeartPulse,
  ShieldCheck,
} from 'lucide-react';
import type { DomainSlug, OfficialDomain, ProblemStatement } from '@/types';
import { AIML_PROBLEM_STATEMENTS } from '@/data/ps/aiml';
import { CYBER_PROBLEM_STATEMENTS } from '@/data/ps/cyber';
import { IOT_PROBLEM_STATEMENTS } from '@/data/ps/iot';
import { WEB_PROBLEM_STATEMENTS } from '@/data/ps/web';
import { HMA_PROBLEM_STATEMENTS } from '@/data/ps/hma';

/**
 * Single centralized registry of the 5 official UDBHAV 2K27 domains
 * and all 100 unique Problem Statements (20 per domain).
 */
export const OFFICIAL_DOMAINS: readonly OfficialDomain[] = [
  {
    id: 'aiml',
    code: 'AIML',
    name: 'Artificial Intelligence & Machine Learning',
    shortName: 'AI & ML',
    tagline: 'Applied intelligence built for real-world decisions.',
    description:
      'Tackle high-impact problems across predictive modeling, computer vision, natural language processing, local-language AI, intelligent automation, and responsible AI.',
    focusAreas: ['Prediction', 'Computer Vision', 'Local-Language NLP', 'Responsible AI'],
    icon: BrainCircuit,
    accentGradient: 'from-emerald-400/20 via-teal-500/10 to-transparent',
  },
  {
    id: 'cyber',
    code: 'CYBER',
    name: 'Cybersecurity',
    shortName: 'Cybersecurity',
    tagline: 'Resilient defenses, trust, and digital safety.',
    description:
      'Engineer practical solutions for phishing awareness, secure authentication, privacy protection, fraud detection, threat monitoring, and everyday cyber hygiene.',
    focusAreas: ['Phishing Safety', 'Authentication', 'Privacy', 'Threat Monitoring'],
    icon: ShieldCheck,
    accentGradient: 'from-teal-400/20 via-emerald-500/10 to-transparent',
  },
  {
    id: 'iot',
    code: 'IOT',
    name: 'IoT & Smart Automation',
    shortName: 'IoT & Automation',
    tagline: 'Connected sensing for smarter environments.',
    description:
      'Design hardware-software prototypes addressing energy conservation, water management, environmental sensing, predictive maintenance, and smart campus infrastructure.',
    focusAreas: ['Energy Saving', 'Water Control', 'Environmental Sensing', 'Automation'],
    icon: Cpu,
    accentGradient: 'from-green-400/20 via-emerald-500/10 to-transparent',
  },
  {
    id: 'web',
    code: 'WEB',
    name: 'Web & App Development',
    shortName: 'Web & App Dev',
    tagline: 'Inclusive digital platforms engineered to scale.',
    description:
      'Build purposeful web and mobile products spanning accessibility, offline-first education, civic services, workflow orchestration, and community productivity.',
    focusAreas: ['Accessibility', 'Education', 'Public Services', 'Workflows'],
    icon: Code2,
    accentGradient: 'from-emerald-300/20 via-cyan-500/10 to-transparent',
  },
  {
    id: 'hma',
    code: 'HMA',
    name: 'Healthcare, Medicine & Agriculture',
    shortName: 'Health & Agri',
    tagline: 'Technology serving human well-being and food systems.',
    description:
      'Solve critical grassroots challenges in healthcare accessibility, hospital workflows, public health awareness, crop monitoring, farmer support, and perishable supply chains.',
    focusAreas: ['Healthcare Access', 'Public Health', 'Crop Intelligence', 'Agri Supply Chain'],
    icon: HeartPulse,
    accentGradient: 'from-emerald-400/20 via-green-500/10 to-transparent',
  },
] as const;

export const ALL_PROBLEM_STATEMENTS: readonly ProblemStatement[] = [
  ...AIML_PROBLEM_STATEMENTS,
  ...CYBER_PROBLEM_STATEMENTS,
  ...IOT_PROBLEM_STATEMENTS,
  ...WEB_PROBLEM_STATEMENTS,
  ...HMA_PROBLEM_STATEMENTS,
] as const;

export function getDomainById(domainId: string | undefined): OfficialDomain | undefined {
  if (!domainId) return undefined;
  const normalized = domainId.toLowerCase();
  return OFFICIAL_DOMAINS.find(
    (domain) => domain.id === normalized || domain.code.toLowerCase() === normalized
  );
}

export function getProblemStatementsByDomain(
  domainId: DomainSlug
): readonly ProblemStatement[] {
  return ALL_PROBLEM_STATEMENTS.filter((ps) => ps.domainId === domainId);
}

export function getDomainProblemCount(domainId: DomainSlug): number {
  return ALL_PROBLEM_STATEMENTS.reduce(
    (count, ps) => (ps.domainId === domainId ? count + 1 : count),
    0
  );
}

export function getProblemStatementById(
  psId: string | undefined
): ProblemStatement | undefined {
  if (!psId) return undefined;
  const normalized = psId.trim().toUpperCase();
  return ALL_PROBLEM_STATEMENTS.find((ps) => ps.id.toUpperCase() === normalized);
}

export const DIFFICULTY_LEVELS = ['All', 'Beginner', 'Intermediate', 'Advanced'] as const;
export type DifficultyFilter = (typeof DIFFICULTY_LEVELS)[number];
