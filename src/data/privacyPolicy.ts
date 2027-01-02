export interface PolicySection {
  title: string;
  /**
   * Plain text. An empty line starts a new paragraph, a line "- Name: text" is
   * one row of a list, and email addresses become links.
   */
  body: string;
}

export const DEFAULT_POLICY_DATE = "2027-01-01T00:00:00+05:30";

/**
 * Shown until an admin publishes a text in the Admin Panel, and when the
 * published one cannot be loaded. It describes what the website does today.
 */
export const DEFAULT_POLICY: readonly PolicySection[] = [
  {
    title: "What we collect and why",
    body: `We collect your team and Avenger details, the Team Captain’s mobile numbers, your payment details with a screenshot, and your PPT. We use them only to run UDBHAV 2K27: registration, payment checks, evaluation, contact and certificates.`,
  },
  {
    title: "Corrections and deletion",
    body: `Your information is not deleted automatically. To correct or delete it, write to srkreccsibody@gmail.com from your registered email address and include your Team ID.`,
  },
];
