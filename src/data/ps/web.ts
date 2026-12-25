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
      'Many college portals, municipal websites, and student projects fail basic accessibility needs such as keyboard navigation, color contrast, and screen-reader labels, excluding visually impaired users.',
    objective:
      'Build an interactive web analyzer that scans pages for contrast, missing labels, heading hierarchy, and focus traps, and demonstrates live visual remediation previews alongside plain-language fixes.',
    suggestedTech: ['React', 'axe-core', 'TypeScript'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-002',
    title: 'Offline-First Rural Exam Prep & Resource Library',
    description:
      'Students commuting from low-connectivity towns lose access to lecture PDFs, quizzes, and revision notes whenever mobile networks drop, interrupting consistent study routines.',
    objective:
      'Create a lightweight progressive web app that caches selected courses, notes, and practice quizzes cleanly for offline use and syncs progress seamlessly once connectivity returns.',
    suggestedTech: ['PWA', 'IndexedDB', 'Service Workers'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-003',
    title: 'Civic Issue Reporting & Resolution Tracking Portal',
    description:
      'Citizens who report broken streetlights, open drains, or garbage piles rarely know whether their complaint reached the right department or when work will actually happen.',
    objective:
      'Develop a transparent civic reporting platform supporting geotagged photos, duplicate-issue merging, public status timelines, and ward-level resolution accountability dashboards.',
    suggestedTech: ['React', 'Leaflet', 'PostgreSQL'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-004',
    title: 'Unified Campus Lab Slot & Equipment Booking System',
    description:
      'Reserving 3D printers, GPU workstations, or seminar rooms across departments often depends on paper registers and phone calls, resulting in double bookings and idle equipment.',
    objective:
      'Build a conflict-free booking workflow with real-time availability calendars, faculty approval steps, automatic no-show slot release, and equipment usage summaries.',
    suggestedTech: ['TypeScript', 'Node.js', 'Calendar UI'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-005',
    title: 'Interactive Peer Code-Review & Study Cohort Hub',
    description:
      'Student developers learning together often share code screenshots in noisy chat groups where feedback gets buried and beginners feel hesitant to ask follow-up questions.',
    objective:
      'Create a structured collaborative platform with inline snippet annotations, guided review checklists, curated cohort sprints, and clear progression histories for peer mentors.',
    suggestedTech: ['React', 'CodeMirror', 'WebSockets'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-006',
    title: 'Local Artisan & Self-Help Group Digital Storefront',
    description:
      'Rural weavers, handicraft makers, and women-led self-help groups often rely on middlemen due to limited digital visibility, high marketplace commissions, and complex onboarding flows.',
    objective:
      'Design a mobile-first, low-bandwidth storefront enabling effortless catalog updates in regional languages, direct buyer inquiries, transparent pricing stories, and bulk order coordination.',
    suggestedTech: ['PWA', 'i18n', 'Tailwind CSS'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-007',
    title: 'Intelligent Event Schedule & Conflict-Free Planner',
    description:
      'Large college fests and technical conferences host overlapping talks, workshops, and competitions across buildings, making it difficult for attendees to build a personal itinerary.',
    objective:
      'Build an interactive schedule builder featuring instant track filters, clash detection, room walking-distance hints, shareable personal agendas, and live delay notifications.',
    suggestedTech: ['React', 'TypeScript', 'Local Storage'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-008',
    title: 'Alumni Mentorship & Micro-Internship Matching Platform',
    description:
      'Graduates who want to mentor current students rarely know who needs guidance, while undergraduates lack structured channels to reach alumni working in specific domains.',
    objective:
      'Create a focused matching platform where alumni publish limited weekly mentoring slots or short project briefs, paired with smart profile matching and structured session notes.',
    suggestedTech: ['Full-Stack Web', 'Auth', 'PostgreSQL'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-009',
    title: 'Accessible Screen-Reader Friendly Form & Survey Builder',
    description:
      'Most quick survey builders output confusing markup, tiny tap targets, and poor error announcements that lock out users relying on assistive technologies or slow phones.',
    objective:
      'Develop a lightweight form creation platform that produces strictly accessible forms by default—with ARIA live error alerts, clear keyboard flow, high-contrast themes, and CSV exports.',
    suggestedTech: ['React', 'ARIA Patterns', 'TypeScript'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-010',
    title: 'Hyperlocal Disaster Relief & Shelter Coordination Board',
    description:
      'During cyclones or floods, relief requests, verified shelter capacities, and volunteer supply drops scatter across unverified forwarded messages, causing duplicate aid in some spots and shortages in others.',
    objective:
      'Build a resilient, low-bandwidth coordination portal displaying verified shelter availability, urgent supply needs, volunteer check-ins, and status updates that work smoothly on basic phones.',
    suggestedTech: ['PWA', 'Map Integration', 'Real-Time Sync'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-011',
    title: 'Campus Lost & Found Verification Network',
    description:
      'Lost ID cards, keys, calculators, and earphones pile up across separate security desks and chat groups, making rightful ownership verification awkward and slow.',
    objective:
      'Create a structured campus lost-and-found web app with smart category/time matching, private ownership challenge questions before handover, and pickup-desk status tracking.',
    suggestedTech: ['React', 'Node.js', 'Image Upload'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-012',
    title: 'Paperless Internship & Project Diary Workflow Portal',
    description:
      'Faculty guides spend weeks chasing PDFs, weekly progress logs, and final signatures across dozens of student project teams with little visibility into stalled milestones.',
    objective:
      'Design a streamlined milestone tracker allowing teams to log weekly updates, attach commits or demos, receive guide feedback threads, and export formatted completion summaries.',
    suggestedTech: ['React', 'TypeScript', 'PDF Export'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-013',
    title: 'Smart Public Transit Route & Last-Mile Planner',
    description:
      'Commuters in tier-2 and tier-3 towns struggle to combine regional buses, trains, and auto routes because timetable data is fragmented across boards and word of mouth.',
    objective:
      'Build a community-updatable transit planner that visualizes verified bus/train routes, estimates multi-hop transfers, and displays peak-time alternatives in a clear mobile view.',
    suggestedTech: ['Graph Routing', 'Leaflet', 'PWA'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-014',
    title: 'Verified Scholarship Discovery & Deadline Tracker',
    description:
      'Eligible students miss state, central, and private scholarships simply because announcements are scattered across PDFs, outdated portals, and complex eligibility tables.',
    objective:
      'Create a clean eligibility-matching portal where students filter verified scholarships by academic stream, income tier, and category, build document checklists, and track approaching deadlines.',
    suggestedTech: ['React', 'Filter Engine', 'TypeScript'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-015',
    title: 'Collaborative Local-Language Flashcard & Vocabulary App',
    description:
      'Learners mastering regional scripts or technical terms in their native language often lack engaging, community-curated audio flashcards tailored to everyday academic usage.',
    objective:
      'Build an interactive flashcard web app featuring community-reviewed decks, audio pronunciation recording, spaced review streaks, and printable revision sheet exports.',
    suggestedTech: ['Web Audio API', 'PWA', 'React'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-016',
    title: 'Community Book, Lab-Kit & Calculator Sharing Exchange',
    description:
      'Every semester, seniors discard expensive reference books, drafting kits, and electronics modules while incoming juniors buy identical items brand new.',
    objective:
      'Design a trusted campus circular-economy platform enabling verified students to lend, swap, or resell academic essentials with condition tags, fair-price hints, and return reminders.',
    suggestedTech: ['Full-Stack Web', 'Search & Filters'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-017',
    title: 'Transparent Club Budget & Expense Approval Platform',
    description:
      'Student organizations and college technical chapters juggle event quotes, reimbursements, and sponsor budgets inside scattered spreadsheets, creating audit headaches after major fests.',
    objective:
      'Build a structured financial workflow portal featuring line-item budget proposals, receipt attachments, multi-step faculty sign-off, and clean post-event utilization reports.',
    suggestedTech: ['React', 'Role Workflows', 'CSV / PDF'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-018',
    title: 'Interactive Focus Workspace with Distraction Analytics',
    description:
      'Students working online jump constantly between tutorials, notes, and social tabs, losing track of meaningful deep-work blocks and realistic daily task capacity.',
    objective:
      'Create a minimalist productivity workspace combining task time-boxing, ambient timers, weekly focus reflections, and honest distraction-trigger logs without intrusive surveillance.',
    suggestedTech: ['React', 'Charts', 'Local-First Data'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-019',
    title: 'Multi-Tenant Event Judging & Live Rubric Scoring App',
    description:
      'Hackathons and project expos lose hours tallying paper rubric sheets, normalizing differing judge strictness, and managing last-minute tiebreakers before awards ceremonies.',
    objective:
      'Develop a clean judging platform enabling organizers to configure custom weighted rubrics, assign rooms offline-safely, collect judge feedback, and generate fair normalized rankings.',
    suggestedTech: ['TypeScript', 'PostgreSQL', 'Real-Time UI'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-WEB-020',
    title: 'Small-Business Digital Queue & Appointment Token App',
    description:
      'Clinics, college admin counters, and repair shops create crowded waiting lines because visitors have no way to reserve a slot or check live serving-token status remotely.',
    objective:
      'Build a zero-install QR token platform where visitors join a live queue from their phone, see estimated wait windows, and receive timely turn alerts without crowding the counter.',
    suggestedTech: ['WebSockets', 'QR Codes', 'PWA'],
    difficulty: 'Intermediate',
  },
] as const;
