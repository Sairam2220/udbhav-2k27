import {
  BrainCircuit,
  Code2,
  Cpu,
  HeartPulse,
  ShieldCheck,
  Sprout,
  type LucideIcon,
} from 'lucide-react';

export interface HackathonDomain {
  id: string;
  code: string;
  name: string;
  shortLabel: string;
  summary: string;
  icon: LucideIcon;
}

/**
 * Single source of truth for the six official UDBHAV 2K27 hackathon domains.
 * Reused across the hero orbital nodes, About page, and upcoming Domains / Problem Statements pages.
 */
export const HACKATHON_DOMAINS: readonly HackathonDomain[] = [
  {
    id: 'ai-ml',
    code: 'D-01',
    name: 'AI & Machine Learning',
    shortLabel: 'AI & ML',
    summary:
      'Intelligent models, applied ML workflows, and autonomous systems solving complex real-world problems.',
    icon: BrainCircuit,
  },
  {
    id: 'cybersecurity',
    code: 'D-02',
    name: 'Cybersecurity',
    shortLabel: 'Cybersecurity',
    summary:
      'Resilient digital defenses, threat detection, and privacy-first security architecture.',
    icon: ShieldCheck,
  },
  {
    id: 'healthcare',
    code: 'D-03',
    name: 'Healthcare',
    shortLabel: 'Healthcare',
    summary:
      'Accessible diagnostics, patient-centric platforms, and digital health innovations.',
    icon: HeartPulse,
  },
  {
    id: 'agriculture',
    code: 'D-04',
    name: 'Agriculture',
    shortLabel: 'Agriculture',
    summary:
      'Precision farming, crop intelligence, and sustainable agritech tools empowering communities.',
    icon: Sprout,
  },
  {
    id: 'iot-automation',
    code: 'D-05',
    name: 'IoT & Smart Automation',
    shortLabel: 'IoT & Automation',
    summary:
      'Connected sensors, edge intelligence, and smart systems bridging hardware and software.',
    icon: Cpu,
  },
  {
    id: 'web-app',
    code: 'D-06',
    name: 'Web & App Development',
    shortLabel: 'Web & App Dev',
    summary:
      'Scalable, responsive full-stack web and mobile products built for real users and high reliability.',
    icon: Code2,
  },
] as const;
