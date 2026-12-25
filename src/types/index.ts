import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
}

export interface DomainPreviewItem {
  id: string;
  code: string;
  title: string;
  summary: string;
  icon: LucideIcon;
}

export interface JourneyStep {
  step: string;
  title: string;
  description: string;
}

export interface TeamPreviewRole {
  id: string;
  role: string;
  department: string;
  description: string;
  icon: LucideIcon;
}

export interface GalleryPreviewItem {
  id: string;
  title: string;
  caption: string;
  image: string;
  alt: string;
  featured?: boolean;
}

export type DomainSlug = 'aiml' | 'cyber' | 'iot' | 'web' | 'hma';

export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export interface OfficialDomain {
  id: DomainSlug;
  code: 'AIML' | 'CYBER' | 'IOT' | 'WEB' | 'HMA';
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  focusAreas: readonly string[];
  icon: LucideIcon;
  accentGradient: string;
}

export interface ProblemStatement {
  id: string;
  domainId: DomainSlug;
  domainCode: OfficialDomain['code'];
  domainName: string;
  title: string;
  description: string;
  objective: string;
  suggestedTech?: readonly string[];
  difficulty: DifficultyLevel;
}
