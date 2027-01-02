import { SHOW_ROUND_2 } from "@/config/site";

export interface ImportantDate {
  event: string;
  date: string;
  description: string;
  /** Marks a date teams must not miss. */
  highlight?: boolean;
}

/** Confirmed event schedule, in order. */
export const IMPORTANT_DATES: readonly ImportantDate[] = [
  {
    event: "Sample PPT Availability",
    date: "19 January – 10 February 2027",
    description:
      "The sample PPT will be available throughout this period to help participants understand the expected presentation format and prepare their submissions.",
  },
  {
    event: "Round 1 – Online Registration & PPT Submission",
    date: "Closes on 10 February 2027",
    description:
      "Teams must complete their registration and submit their innovative ideas through a PPT before the deadline.",
    highlight: true,
  },
  {
    event: "Round 1 – PPT Evaluation & Shortlisting",
    date: "After 10 February 2027",
    description:
      "Submitted presentations will be evaluated based on innovation, feasibility and problem-solving approach.",
  },
  ...(SHOW_ROUND_2
    ? [
        {
          event: "Round 2 – Prototype Development & Final Showcase",
          date: "19–20 February 2027",
          description:
            "Shortlisted teams will develop their prototypes and present their solutions to the evaluation panel.",
          highlight: true,
        },
      ]
    : []),
];
