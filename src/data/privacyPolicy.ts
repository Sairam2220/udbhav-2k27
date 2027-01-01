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
    title: "Who we are",
    body: `UDBHAV 2K27 is organised by SRKR Engineering College CSI Student Branch. This page explains what this website collects from participants, why, and who can see it. For any question, write to srkreccsibody@gmail.com.`,
  },
  {
    title: "What we collect and why",
    body: `- Team details: Team name, team size, domain and problem statement. We use them to run the event and to give each team a Team ID.
- Every team member: Full name, year of study, branch, registration number, email address and college. We use them to check who is taking part, to make sure nobody joins two teams, and to prepare certificates.
- Team leader: WhatsApp number and an alternate mobile number, so that we can reach the team.
- Payments: Transaction ID (UTR), amount and a payment screenshot. We use them to confirm your fee against our bank or UPI records.
- PPT submissions: The PPT file, its name and when it was sent. We use them to evaluate Round 1.
- Event records: Payment decisions, PPT scores, team tasks, emails we sent you and certificates.

A Team ID is reserved while you fill in the form, so the team name and size are saved even if you do not finish registering. The other details are saved only when you submit. Before the payment step, the form also sends registration numbers, emails and colleges to our server to check for students who are already registered.`,
  },
  {
    title: "Payment screenshots",
    body: `Screenshots are kept in private storage on Supabase, the service that runs our database. They have no public address. Admins and Payment Verifiers open them through a temporary link that stops working after 10 minutes.

Please crop or hide anything we do not need, such as your account balance. Never send us a PIN, password or OTP.`,
  },
  {
    title: "PPT submissions",
    body: `When PPT submission is open, files sent through this website are stored in a Google Drive folder that belongs to the organisers. The website refuses to store a PPT if that folder is shared publicly. If your team is allowed to send a new PPT, the earlier version is kept as well.

An organiser may also record a PPT for a team, as a link or as a file in our private Supabase storage.`,
  },
  {
    title: "Who can see your information",
    body: `Organisers need their own account, and our server checks their role on every request.

- Admins: All registration, contact, payment, PPT and certificate details. They can also download lists of teams and participants.
- Payment Verifiers: Payment details and screenshots, the team and its members, and the leader’s email and WhatsApp number. They cannot open PPTs.
- Lab Leads / Tech Leads: Only teams in the domains given to them: names, year, branch, college, PPT and evaluation. They do not see registration numbers, emails, phone numbers, payment details or screenshots.

The organisers who manage the Google Drive account, and anyone they share its folder with, can also open the PPTs there.

We do not sell your information or use it for advertising.`,
  },
  {
    title: "What the public can see",
    body: `Anyone who enters a Team ID on the payment status page sees that team’s name and Round 1 payment status. While the Hackathon Task Board is open, it shows team names, Team IDs, domains and tasks. Neither shows members or contact details.`,
  },
  {
    title: "Services we use",
    body: `- Supabase: Database, private file storage and organiser sign-in.
- Google: Drive for PPTs, Gmail for emails we send, and the fonts of this website. Your browser contacts Google to load the fonts.
- Cloudflare: A check that you are a person, only when it is switched on for registration.

These companies, and the company that hosts this website, process data under their own terms and may keep technical logs, such as IP addresses.`,
  },
  {
    title: "Your browser and device",
    body: `This website has no advertising or visitor-tracking tools. While you register, your browser tab remembers your Team ID, team name and size, and after you submit, the leader’s email, so that a reload does not lose them. Closing the tab normally clears this.

To limit repeated requests, our server stores a scrambled code made from your IP address, not the address itself. These codes are normally cleared after about a day without requests.`,
  },
  {
    title: "How long we keep it",
    body: `The website does not delete registrations, screenshots or PPTs automatically, and we have not set a fixed period. We keep them to run the event, settle payment questions and issue certificates, until an organiser removes them.`,
  },
  {
    title: "Corrections and deletion",
    body: `To see, correct or delete your information, write to srkreccsibody@gmail.com from the email address you registered with, and include your Team ID. An organiser handles each request by hand and may first check that it is really you.

If you ask for deletion before the event ends, your team may no longer be able to take part or receive certificates. Some records may remain where we need them, for example to account for a payment, and the history of organiser actions cannot be edited.`,
  },
  {
    title: "Security",
    body: `We limit access by role, keep uploaded files out of public storage and check requests on our server. No website can promise complete security. If you notice a problem, please tell us at srkreccsibody@gmail.com.`,
  },
  {
    title: "Changes to this page",
    body: `If we change how we use your information, we will update this page and the date at the top.`,
  },
];
