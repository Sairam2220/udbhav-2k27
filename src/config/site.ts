import { ROUTES } from '@/constants/routes';
import type { NavItem } from '@/types';

export const siteConfig = {
  name: 'UDBHAV 2K27',
  edition: 'National Level Hackathon',
  brandPrefix: 'SRKR',
  brandHighlight: 'CSI CLUB',
  organizer: 'SRKR CSI CLUB',
  organizedBy: 'SRKR Engineering College CSI Student Branch',
  association: 'Department of Information Technology (IT, AIDS, CSBS)',
  affiliation: 'SRKR Engineering College – CSI Student Branch',
  tagline: 'Ignite Ideas. Engineer Impact.',
  description:
    'The flagship national-level hackathon by SRKR CSI CLUB — bringing together ambitious builders, designers, and problem-solvers to turn bold concepts into working prototypes.',
  copyrightYear: 2027,

  // Official configurable event facts — update here if any details change.
  // Missing venue/schedule details are intentionally left unset (null) rather than invented.
  event: {
    dates: '19th–20th February',
    teamSize: '4–6 Members',
    prizePoolAmount: '₹60,000',
    venue: null as string | null,
    scheduleNote:
      'Detailed venue information, reporting times, and round-wise schedule will be officially announced closer to the event.',
    rounds: [
      {
        number: '01',
        label: 'Round 1',
        title: 'Ideation & Concept Screening',
        summary:
          'Teams select one of the official hackathon domains, define a clear problem approach, and present their proposed architecture and innovation roadmap for shortlisting.',
      },
      {
        number: '02',
        label: 'Round 2',
        title: 'Build Sprint & Final Showcase',
        summary:
          'Shortlisted squads engineer a working prototype, refine their solution through focused iteration, and deliver a live demonstration before the judging panel.',
      },
    ],
  },

  // Configurable prize pool — mirrors event.prizePoolAmount for reuse across pages.
  prizePool: {
    amount: '₹60,000' as string | null,
    teaserLabel: 'To Be Announced',
    subtitle: 'Exciting cash rewards, recognition, and opportunities for standout teams.',
    tiers: [
      { label: 'Champion Award', detail: 'Grand Prize & Trophy' },
      { label: 'Runner-Up Awards', detail: 'Cash Rewards & Recognition' },
      { label: 'Special Tracks', detail: 'Domain Excellence Honors' },
    ],
  },

  // Placeholder contact information — replace with official details before launch.
  contact: {
    email: 'contact@srkrcsi-placeholder.edu.in',
    phones: [
      { label: 'Student Coordinator 1', value: '+91 00000 00001' },
      { label: 'Student Coordinator 2', value: '+91 00000 00002' },
    ],
    location: 'SRKR Engineering College, Bhimavaram',
  },

  // Placeholder social links — replace href values with official club handles.
  socials: [
    { id: 'instagram', label: 'Instagram (placeholder)', href: '#social-instagram' },
    { id: 'linkedin', label: 'LinkedIn (placeholder)', href: '#social-linkedin' },
    { id: 'github', label: 'GitHub (placeholder)', href: '#social-github' },
    { id: 'twitter', label: 'X / Twitter (placeholder)', href: '#social-x' },
  ],
} as const;

export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', to: ROUTES.HOME },
  { label: 'About', to: ROUTES.ABOUT },
  { label: 'Domains', to: ROUTES.DOMAINS },
  { label: 'Gallery', to: ROUTES.GALLERY },
  { label: 'Our Team', to: ROUTES.TEAM },
] as const;
