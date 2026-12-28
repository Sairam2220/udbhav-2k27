import { ROUTES } from "@/constants/routes";
import type { NavItem } from "@/types";

export const siteConfig = {
  name: "UDBHAV 2K27",
  /** Overall event identity — a national-level hackathon, open to all eligible participants. */
  edition: "National Level Hackathon",
  eventType: "National Level Hackathon",
  /** Short descriptor used under the hero title. */
  descriptor: "National Level Hackathon",
  brandPrimary: "SRKR",
  brandAccent: "CSI Club",
  clubName: "SRKR CSI Club",
  collegeName: "SRKR Engineering College",
  organizer: "SRKR CSI Club",
  organizedBy: "SRKR Engineering College CSI Student Branch",
  affiliation: "SRKR Engineering College – CSI Student Branch",
  tagline: "Ignite Ideas. Engineer Impact.",
  description:
    "UDBHAV 2K27 is a national-level hackathon hosted by SRKR CSI Club — a launchpad for bold ideas, working prototypes and real-world innovation.",
  copyrightYear: 2027,

  // Official configurable event facts — update here if any details change.
  // Missing venue/schedule details are intentionally left unset (null) rather than invented.
  event: {
    dates: "19th–20th February",
    dateShort: "19–20 February",
    teamSize: "4–6 Members",
    teamSizeShort: "4–6",
    prizePoolAmount: "₹60,000",
    venue: null as string | null,
    scheduleNote:
      "Detailed venue information, reporting times, and round-wise schedule will be officially announced closer to the event.",
    rounds: [
      {
        number: "01",
        label: "Round 1",
        title: "Ideation & Concept Screening",
        summary:
          "Teams choose one of the five official domains, define a clear problem approach, and present their proposed idea and roadmap for shortlisting.",
      },
      {
        number: "02",
        label: "Round 2",
        title: "Build Sprint & Final Showcase",
        summary:
          "Shortlisted squads build a working prototype, refine it through focused iteration, and deliver a live demonstration before the judging panel.",
      },
    ],
  },

  // Configurable prize pool — mirrors event.prizePoolAmount for reuse across pages.
  prizePool: {
    amount: "₹60,000" as string | null,
    teaserLabel: "To Be Announced",
    subtitle:
      "Exciting cash rewards, recognition, and opportunities for standout teams.",
    tiers: [
      { label: "Champion Award", detail: "Grand Prize & Trophy" },
      { label: "Runner-Up Awards", detail: "Cash Rewards & Recognition" },
      { label: "Special Tracks", detail: "Domain Excellence Honors" },
    ],
  },

  /**
   * Official contact details (source: https://srkrcodingclub.in).
   * The club identity of the event remains SRKR CSI Club.
   */
  contact: {
    email: "srkrcsiofficial@gmail.com" as string | null,
    phones: [
      { label: "Phone 1", value: "+91 8500216667" },
      { label: "Phone 2", value: "+91 7997266366" },
    ] as readonly { label: string; value: string }[],
    location: "SRKR Engineering College, Bhimavaram",
  },

  /**
   * Optional social links. Only entries with a real absolute URL are rendered.
   * Add real profile URLs here (label + actual https:// href) to make them appear.
   */
  socials: [] as readonly {
    id: "instagram" | "linkedin" | "github" | "twitter";
    label: string;
    href: string;
  }[],
} as const;

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Home", to: ROUTES.HOME },
  { label: "Problem Statements", to: ROUTES.DOMAINS },
  { label: "Our Team", to: ROUTES.TEAM },
] as const;
