import {
  BrainCircuit,
  Code2,
  Compass,
  Cpu,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import type {
  DomainPreviewItem,
  JourneyStep,
  TeamPreviewRole,
} from '@/types';

export const ABOUT_PILLARS = [
  {
    code: '01',
    title: 'High-Intensity Building',
    description:
      'Focused sprint environment crafted for turning raw ideas into testable prototypes.',
  },
  {
    code: '02',
    title: 'Industry-Aligned Challenges',
    description:
      'Problem domains spanning emerging software, AI, security, and hardware innovation.',
  },
  {
    code: '03',
    title: 'Collaborative Community',
    description:
      'Connect with mentors, peers, and student technologists across campuses.',
  },
] as const;

export const DOMAIN_PREVIEWS: readonly DomainPreviewItem[] = [
  {
    id: 'ai-ml',
    code: 'D-01',
    title: 'AI & Intelligent Systems',
    summary:
      'Build applied machine learning, autonomous agents, and data-driven products that reason and adapt.',
    icon: BrainCircuit,
  },
  {
    id: 'cybersecurity',
    code: 'D-02',
    title: 'Cybersecurity & Privacy',
    summary:
      'Engineer resilient defenses, threat detection tools, and privacy-first digital infrastructure.',
    icon: ShieldCheck,
  },
  {
    id: 'iot-embedded',
    code: 'D-03',
    title: 'IoT & Smart Systems',
    summary:
      'Bridge physical sensors and cloud intelligence for automation, energy, and real-world telemetry.',
    icon: Cpu,
  },
  {
    id: 'open-innovation',
    code: 'D-04',
    title: 'Open Innovation',
    summary:
      'Unconstrained creative freedom across web platforms, FinTech, sustainability, and social impact.',
    icon: Sparkles,
  },
] as const;

export const JOURNEY_STEPS: readonly JourneyStep[] = [
  {
    step: '01',
    title: 'Assemble & Register',
    description:
      'Form your squad, pick a challenge direction, and lock in your official team entry.',
  },
  {
    step: '02',
    title: 'Ideate & Shortlist',
    description:
      'Shape a clear technical blueprint and advance through concept evaluation.',
  },
  {
    step: '03',
    title: 'Build & Mentor',
    description:
      'Ship your working prototype during the sprint with guidance from experienced mentors.',
  },
  {
    step: '04',
    title: 'Pitch & Triumph',
    description:
      'Present your live demo on stage before the judging panel and claim top honors.',
  },
] as const;

export const TEAM_PREVIEW_ROLES: readonly TeamPreviewRole[] = [
  {
    id: 'faculty',
    role: 'Faculty Advisors',
    department: 'SRKR CSI Guidance',
    description:
      'Department mentors steering academic excellence, quality standards, and vision.',
    icon: Compass,
  },
  {
    id: 'organizers',
    role: 'Core Organizing Lead',
    department: 'Event Direction',
    description:
      'Student leadership coordinating operations, partnerships, and participant experience.',
    icon: Users,
  },
  {
    id: 'technical',
    role: 'Technical & Dev Team',
    department: 'Engineering & Tracks',
    description:
      'Architects managing problem statements, judging infrastructure, and digital platforms.',
    icon: Code2,
  },
  {
    id: 'operations',
    role: 'Design & Logistics',
    department: 'Brand & Execution',
    description:
      'Creatives and coordinators ensuring seamless design, hospitality, and stage flow.',
    icon: Wrench,
  },
] as const;
