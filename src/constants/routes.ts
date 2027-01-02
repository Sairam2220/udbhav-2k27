export const ROUTES = {
  HOME: "/home",
  DOMAINS: "/domains",
  DOMAIN_DETAIL: "/domains/:domainId",
  PROBLEM_STATEMENT_DETAIL: "/problem-statements/:psId",
  FIRST_YEAR: "/first-year",
  FIRST_YEAR_PS_DETAIL: "/first-year/:psId",
  REGISTER: "/register",
  IMPORTANT_DATES: "/important-dates",
  /** Fixed-fee payment for teams shortlisted after Round 1. */
  ROUND_2: "/round-2",
  /** Correct a payment the organisers sent back, without registering again. */
  CORRECT_PAYMENT: "/correct-payment",
  ADMIN_LOGIN: "/admin/login",
  ADMIN_DASHBOARD: "/admin",
  /** Lab Lead / Tech Lead dashboard (separate login and permissions). */
  TASK_ADDER_LOGIN: "/task_adder/login",
  TASK_ADDER: "/task_adder",
  /** Payment Verifier dashboard (separate login and permissions). */
  VERIFIER_LOGIN: "/verifier/login",
  VERIFIER_SET_PASSWORD: "/verifier/set-password",
  VERIFIER: "/verifier",
  /** Public dynamic feature pages (homepage feature slot). */
  SAMPLE_PPT: "/sample-ppt",
  TASKS: "/tasks",
  /** Public Hackathon Task Board, open only while an admin shows it. */
  TASK_BOARD: "/task-board",
  /** PPT upload for teams, open only while an admin shows it. */
  PPT_SUBMISSION: "/ppt-submission",
  /** Round 1 payment status by Team ID. Always open. */
  PAYMENT_STATUS: "/payment-status",
  PRIVACY_POLICY: "/privacy-policy",
} as const;

export const buildDomainRoute = (domainId: string) => `/domains/${domainId}`;
export const buildProblemStatementRoute = (psId: string) =>
  `/problem-statements/${psId}`;
export const buildFirstYearRoute = () => ROUTES.FIRST_YEAR;
export const buildFirstYearPsRoute = (psId: string) => `/first-year/${psId}`;
