import { ROUTES } from "@/constants/routes";
import type { NavItem } from "@/types";

/**
 * Round 2 is not announced yet, so the public website does not mention it. Set
 * this to true to show its fee, its date and its description again. The Admin
 * Panel and Round 2 payments do not depend on it.
 */
export const SHOW_ROUND_2: boolean = false;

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
  // Missing schedule details are intentionally left unset (null) rather than invented.
  event: {
    dates: "19th–20th February",
    dateShort: "19–20 February",
    /**
     * Countdown target. The reporting time is not announced yet, so this is the
     * start of the first event day (IST). Set VITE_EVENT_START once it is known.
     */
    startsAt:
      (import.meta.env.VITE_EVENT_START as string | undefined) ||
      "2027-02-19T00:00:00+05:30",
    endsAt: "2027-02-21T00:00:00+05:30",
    teamSize: "4–6 Avengers",
    teamSizeShort: "4–6",
    prizePoolAmount: "₹60,000",
    scheduleNote:
      "Reporting times will be officially announced closer to the event.",
    rounds: [
      {
        label: "Round 1",
        title: "Online PPT Submission",
        fee: "₹50 per Avenger",
        summary:
          "Participants submit their innovative ideas through PPT. Ideas are reviewed based on innovation, feasibility, and impact.",
      },
      ...(SHOW_ROUND_2
        ? [
            {
              label: "Round 2",
              title: "Build Your Prototype & Showcase",
              fee: "₹800 per Avenger",
              summary:
                "Shortlisted teams develop working prototypes and present them to the evaluation panel.",
            },
          ]
        : []),
    ],
  },

  // Configurable prize pool — mirrors event.prizePoolAmount for reuse across pages.
  prizePool: {
    amount: "₹60,000" as string | null,
    teaserLabel: "To Be Announced",
    tiers: [
      { label: "Champion Award", detail: "Grand Prize & Trophy" },
      { label: "Runner-Up Awards", detail: "Cash Rewards & Recognition" },
      { label: "Special Prizes", detail: "Domain Excellence Honors" },
    ],
  },

  /** Official event contact details. */
  contact: {
    email: "srkreccsibody@gmail.com" as string | null,
    phones: [
      { label: "Phone 1", value: "+91 9392824219" },
      { label: "Phone 2", value: "+91 8499801605" },
    ] as readonly { label: string; value: string }[],
    location: "IT Block, SRKR Engineering College, Bhimavaram",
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
  { label: "Important Dates", to: ROUTES.IMPORTANT_DATES },
] as const;
