import type { ProblemStatement } from '@/types';

const DOMAIN = {
  domainId: 'web' as const,
  domainCode: 'WEB' as const,
  domainName: 'Web & App Development',
};

export const WEB_PROBLEM_STATEMENTS: readonly ProblemStatement[] = [
  {
    ...DOMAIN,
    id: 'UDB27-WEB-001',
    title: 'WCAG Accessibility Audit & Fix-Preview Companion',
    description:
      'Many college portals, municipal websites, and student projects fail basic accessibility needs such as keyboard navigation, colour contrast, and screen-reader labels, silently excluding visually impaired users. The challenge is to build an interactive web analyser that scans pages for contrast, missing labels, heading hierarchy, and focus traps, then demonstrates live visual fixes alongside plain-language remediation steps.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-002',
    title: 'Offline-First Rural Exam Prep & Resource Library',
    description:
      'Students commuting from low-connectivity towns lose access to lecture PDFs, quizzes, and revision notes whenever mobile networks drop, interrupting their study routine. The challenge is to create a lightweight progressive web app that caches selected courses, notes, and practice quizzes cleanly for offline use and syncs progress seamlessly once connectivity returns.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-003',
    title: 'Civic Issue Reporting & Resolution Tracking Portal',
    description:
      'Citizens who report broken streetlights, open drains, or garbage piles rarely know whether their complaint reached the right department or when work will actually happen. The challenge is to build a transparent civic reporting portal with geotagged photos, duplicate-issue merging, public status timelines, and ward-level accountability dashboards.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-004',
    title: 'Unified Campus Lab Slot & Equipment Booking System',
    description:
      'Reserving 3D printers, GPU workstations, or seminar rooms across departments often depends on paper registers and phone calls, causing double bookings and idle equipment. The challenge is to build a conflict-free booking workflow with real-time availability calendars, faculty approval steps, automatic release of no-show slots, and equipment usage summaries.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-005',
    title: 'Interactive Peer Code-Review & Study Cohort Hub',
    description:
      'Student developers learning together often share code screenshots in noisy chat groups where feedback gets buried and beginners hesitate to ask follow-up questions. The challenge is to build an interactive peer code-review and study-cohort hub with structured feedback threads, shareable code snippets, and a friendly way to ask and answer questions.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-006',
    title: 'Local Artisan & Self-Help Group Digital Storefront',
    description:
      'Rural weavers, handicraft makers, and women-led self-help groups often depend on middlemen because they have limited digital visibility, face high marketplace commissions, and struggle with complex onboarding. The challenge is to build a simple digital storefront tailored to low-bandwidth users, with easy product listing and direct ordering that keeps more value with the makers.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-007',
    title: 'Intelligent Event Schedule & Conflict-Free Planner',
    description:
      'Large college fests and technical conferences host overlapping talks, workshops, and competitions across buildings, making it hard for attendees to build a personal itinerary. The challenge is to build an intelligent schedule planner that lets users select sessions, detects time and location clashes, and suggests a conflict-free plan they can carry on their phone.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-008',
    title: 'Alumni Mentorship & Micro-Internship Matching Platform',
    description:
      'Graduates who want to mentor current students rarely know who needs guidance, while undergraduates lack structured channels to reach alumni working in specific domains. The challenge is to build an alumni mentorship and micro-internship matching platform where profiles, interests, and availability connect the two sides without awkward cold outreach.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-009',
    title: 'Accessible Screen-Reader Friendly Form & Survey Builder',
    description:
      'Most quick survey builders output confusing markup, tiny tap targets, and poor error announcements that lock out users relying on assistive technologies or slow phones. The challenge is to build an accessible form and survey builder that generates screen-reader-friendly markup by default, with clear labels, large touch targets, and audible error messages.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-010',
    title: 'Hyperlocal Disaster Relief & Shelter Coordination Board',
    description:
      'During cyclones or floods, relief requests, verified shelter capacities, and volunteer supply drops scatter across unverified forwarded messages, causing duplicate aid in some places and shortages in others. The challenge is to build a hyperlocal coordination board that collects needs and resources in one map, verifies them, and helps volunteers route aid to where it is actually missing.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-011',
    title: 'Campus Lost & Found Verification Network',
    description:
      'Lost ID cards, keys, calculators, and earphones pile up across separate security desks and chat groups, making ownership verification awkward and slow. The challenge is to build a campus lost-and-found network where people can report found items and owners can claim them through a simple verification step that proves ownership.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-012',
    title: 'Paperless Internship & Project Diary Workflow Portal',
    description:
      'Faculty guides spend weeks chasing PDFs, weekly progress logs, and final signatures across dozens of student project teams, with little visibility into stalled milestones. The challenge is to build a paperless internship and project diary portal that centralises submissions, tracks milestone status, and lets faculty review and sign off without email back-and-forth.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-013',
    title: 'Smart Public Transit Route & Last-Mile Planner',
    description:
      'Commuters in tier-2 and tier-3 towns struggle to combine regional buses, trains, and auto routes because timetable data is fragmented across boards and word of mouth. The challenge is to build a smart transit and last-mile route planner that brings scattered schedules together and suggests practical door-to-door journeys.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-014',
    title: 'Verified Scholarship Discovery & Deadline Tracker',
    description:
      'Eligible students miss state, central, and private scholarships simply because announcements are scattered across PDFs, outdated portals, and complex eligibility tables. The challenge is to build a verified scholarship discovery and deadline tracker that matches students to schemes they qualify for and reminds them before deadlines.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-015',
    title: 'Collaborative Local-Language Flashcard & Vocabulary App',
    description:
      'Learners mastering regional scripts or technical terms in their native language often lack engaging, community-curated audio flashcards tailored to everyday academic use. The challenge is to build a collaborative flashcard and vocabulary app with audio, spaced repetition, and community contributions in regional languages.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-016',
    title: 'Community Book, Lab-Kit & Calculator Sharing Exchange',
    description:
      'Every semester, seniors discard expensive reference books, drafting kits, and electronics modules while incoming juniors buy identical items brand new. The challenge is to build a community sharing exchange where students can list items to pass on, request what they need, and arrange handover, reducing waste and cost.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-017',
    title: 'Transparent Club Budget & Expense Approval Platform',
    description:
      'Student organisations and college technical chapters juggle event quotes, reimbursements, and sponsor budgets inside scattered spreadsheets, creating audit headaches after major fests. The challenge is to build a transparent budget and expense approval platform with clear tracking, approval steps, and an audit trail that keeps student clubs accountable.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-018',
    title: 'Interactive Focus Workspace with Distraction Analytics',
    description:
      'Students working online jump constantly between tutorials, notes, and social tabs, losing track of meaningful deep-work blocks and realistic daily capacity. The challenge is to build an interactive focus workspace that measures distraction patterns, encourages uninterrupted work blocks, and gives students practical insight into their study habits.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-019',
    title: 'Multi-Tenant Event Judging & Live Rubric Scoring App',
    description:
      'Hackathons and project expos lose hours tallying paper rubric sheets, normalising differing judge strictness, and managing last-minute tiebreakers before awards. The challenge is to build a multi-tenant judging and live rubric-scoring app where judges score on devices, results are normalised automatically, and rankings are ready instantly.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-020',
    title: 'Small-Business Digital Queue & Appointment Token App',
    description:
      'Clinics, college admin counters, and repair shops create crowded waiting lines because visitors have no way to reserve a slot or check live serving-token status remotely. The challenge is to build a small-business queue and appointment token app that lets visitors book and track their place in line from their phone, reducing crowding and wait time.',
  },
] as const;
