/**
 * Shared registration domain constants.
 *
 * This file is intentionally free of React/DOM imports so it can be reused by
 * BOTH the frontend wizard and Edge Function code (copied/imported) as the
 * single source of truth for option lists and validation rules.
 *
 * Nothing here invents event data: fees, QR image and WhatsApp URL are
 * configurable placeholders that the organisers supply later.
 */

export const TEAM_SIZES = [4, 5, 6] as const;
export type TeamSize = (typeof TEAM_SIZES)[number];

/** Year options for the "Year of Study" dropdown (exact labels required). */
export const YEAR_OPTIONS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
] as const;
export type YearOfStudy = (typeof YEAR_OPTIONS)[number];

/** The year value that makes a team a first-year team (leader's year). */
export const FIRST_YEAR = "1st Year" as const;

/**
 * Available "Year of Study" options for a team member.
 *
 * The team leader's (AVENGER-1) year controls the options for every member:
 * - Leader is in 1st Year → every member must be in 1st Year.
 * - Leader is in 2nd/3rd/4th Year → every member must be in 2nd/3rd/4th Year
 *   (1st Year is not available).
 * When the leader has not chosen a year yet, all years remain selectable.
 */
export function getYearOptionsForLeader(
  leaderYearOfStudy: string | undefined,
): readonly YearOfStudy[] {
  if (leaderYearOfStudy === FIRST_YEAR) return [FIRST_YEAR];
  if ((YEAR_OPTIONS as readonly string[]).includes(leaderYearOfStudy ?? "")) {
    return YEAR_OPTIONS.filter((y) => y !== FIRST_YEAR);
  }
  return YEAR_OPTIONS;
}

/** True when the team is a first-year team (leader is in 1st Year). */
export function isFirstYearTeam(
  leaderYearOfStudy: string | undefined,
): boolean {
  return leaderYearOfStudy === FIRST_YEAR;
}

/**
 * Official academic departments of SRKR Engineering College, Bhimavaram
 * (source: https://www.srkrec.ac.in/departments/). Only engineering branches
 * students can register with — not invented.
 */
export const BRANCH_OPTIONS = [
  "AI & ML",
  "AI & Data Science",
  "CSE",
  "CSE (IoT & Cyber Security)",
  "CS & IT",
  "CS & Business System",
  "CS & Design",
  "IT",
  "ECE",
  "EEE",
  "Mechanical",
  "Civil",
] as const;
export type Branch = (typeof BRANCH_OPTIONS)[number];

export const COLLEGE_TYPES = ["SRKR", "Other"] as const;
export type CollegeType = (typeof COLLEGE_TYPES)[number];

export const PAYMENT_STATUSES = [
  "pending",
  "under_review",
  "correction_requested",
  "approved",
  "rejected",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Pending",
  under_review: "Under Review",
  correction_requested: "Correction Requested",
  approved: "Approved",
  rejected: "Rejected",
};

export const REGISTRATION_STATUSES = [
  "pending_payment",
  "confirmed",
  "rejected",
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  pending_payment: "Pending Payment Verification",
  confirmed: "Confirmed",
  rejected: "Rejected",
};

export const MAX_TEAM_MEMBERS = 6;
export const MIN_TEAM_MEMBERS = 4;

/** Longest participant name the database accepts. */
export const MAX_NAME_LENGTH = 120;

/** Max payment screenshot size (bytes) accepted on client and server. */
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024; // 5 MB
export const ACCEPTED_SCREENSHOT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

/** Member heading helpers — exact labels required by the brief. */
export const MEMBER_LABELS = [
  "AVENGER-1",
  "AVENGER-2",
  "AVENGER-3",
  "AVENGER-4",
  "AVENGER-5",
  "AVENGER-6",
] as const;

export function memberHeading(
  memberNumber: number,
  leaderName?: string,
): string {
  const base = MEMBER_LABELS[memberNumber - 1] ?? `AVENGER-${memberNumber}`;
  if (memberNumber === 1 && leaderName && leaderName.trim() !== "") {
    // Format: AVENGER-1 (Team Captain Name) — with the captain's actual name.
    return `${base} (${leaderName.trim()})`;
  }
  return base;
}

/* ------------------------------------------------------------------ */
/* Configurable payment / contact placeholders (filled via env later)  */
/* ------------------------------------------------------------------ */

/**
 * Round 1 (online PPT submission) fee per team member in INR. The total is
 * always team size × ₹50 (4 → ₹200, 5 → ₹250, 6 → ₹300).
 */
export const FEE_PER_MEMBER = 50;
/** Round 2 (prototype & showcase) fee per team member in INR. */
export const ROUND_2_FEE_PER_MEMBER = 800;

export function getTeamFee(teamSize: number): number {
  return teamSize * FEE_PER_MEMBER;
}

/** Format an INR amount for display, e.g. 250 → "₹250". */
export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/** The organisers' picture of the Round 1 QR code, in /public/images. */
export function getPaymentQrSrc(): string | null {
  const raw = import.meta.env.VITE_PAYMENT_QR_IMAGE as string | undefined;
  return raw && raw.trim() !== "" ? raw : null;
}

export const WHATSAPP_GROUPS = [
  {
    id: "captains",
    title: "Avengers Command Center",
    audience: "For Team Captains",
  },
  { id: "avengers", title: "Avengers Assemble", audience: "For all Avengers" },
] as const;
export type WhatsAppUrls = Record<"captains" | "avengers", string | null>;

/** The links of the build settings, used until an admin saves them. */
export function defaultWhatsAppUrls(): WhatsAppUrls {
  const link = (raw: string | undefined) =>
    raw?.trim().startsWith("https://chat.whatsapp.com/") ? raw.trim() : null;
  return {
    captains: link(
      import.meta.env.VITE_WHATSAPP_LEADERS_URL as string | undefined,
    ),
    avengers: link(
      import.meta.env.VITE_WHATSAPP_MEMBERS_URL as string | undefined,
    ),
  };
}

/** Configurable payment instructions shown on the Payment step. */
export function getPaymentInstructions(): string | null {
  const raw = import.meta.env.VITE_PAYMENT_INSTRUCTIONS as string | undefined;
  return raw && raw.trim() !== "" ? raw : null;
}

/**
 * Registration closes 10 February 2027, 11:59 PM IST. The Edge Functions
 * enforce the same moment (supabase/functions/_shared/validation.ts).
 */
export const REGISTRATION_DEADLINE = new Date("2027-02-10T23:59:59+05:30");
export const REGISTRATION_DEADLINE_LABEL = "10 February 2027, 11:59 PM IST";

export function isRegistrationClosed(now: number = Date.now()): boolean {
  return now > REGISTRATION_DEADLINE.getTime();
}

/* ------------------------------------------------------------------ */
/* Pure validation helpers (shared by UI + Edge Function + tests)      */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// E.164-ish: optional +, digits, spaces and dashes; 10–15 digits.
const MOBILE_RE = /^\+?[\d][\d\s-]{8,17}$/;
const REGNO_RE = /^[A-Za-z0-9/-]{4,25}$/;
// Same rule as supabase/functions/_shared/validation.ts.
const REFERENCE_FORMATS = [
  // UPI and IMPS: 12 digits (UTR / RRN), but not one digit repeated.
  /^(?!(\d)\1{11}$)\d{12}$/,
  // NEFT and RTGS: usually 16 or 22 characters, but banks differ, so only the
  // shared part is checked: a bank letter first and at least 10 digits.
  /^(?!UTR|UPI|RRN|REF)(?=(?:[A-Z]*\d){10})[A-Z][A-Z0-9]{15,21}$/,
];

/**
 * One payment has one stored reference, however it was typed: spaces, dashes
 * and other punctuation, letter case, full-width digits and a "UTR" label in
 * front are only formatting.
 */
function normalizeTransactionId(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\s\p{P}\p{S}\p{Cf}]/gu, "")
    .toUpperCase()
    .replace(
      /^(?:UTR|UPI|RRN|REF)(?:UTR|UPI|RRN|REF|NO)*(?=(?:\d{12}|[A-Z][A-Z0-9]{15,21})$)/,
      "",
    );
}

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function isValidMobile(value: string): boolean {
  const cleaned = value.replace(/[\s-]/g, "");
  return MOBILE_RE.test(value.trim()) && /^\+?\d{10,15}$/.test(cleaned);
}

export function isValidRegistrationNumber(value: string): boolean {
  return REGNO_RE.test(value.trim());
}

export function isValidTransactionId(value: string): boolean {
  const reference = normalizeTransactionId(value);
  return REFERENCE_FORMATS.some((format) => format.test(reference));
}

export interface MemberInput {
  memberNumber: number;
  fullName: string;
  yearOfStudy: string;
  branch: string;
  registrationNumber: string;
  email: string;
  collegeType: string;
  collegeName: string;
  /** Leader only (memberNumber === 1). Ignored for others. */
  whatsappMobileNumber?: string;
  alternateMobileNumber?: string;
}

export type ErrorMap = Record<string, string>;

export function validateTeamDetails(input: {
  teamName: string;
  teamSize: number;
}): ErrorMap {
  const errors: ErrorMap = {};
  if (!input.teamName || input.teamName.trim().length < 2) {
    errors.teamName = "Enter a team name (at least 2 characters).";
  } else if (input.teamName.trim().length > 60) {
    errors.teamName = "Team name must be 60 characters or fewer.";
  }
  if (!(TEAM_SIZES as readonly number[]).includes(input.teamSize)) {
    errors.teamSize = "Select a valid team size (4, 5 or 6 Avengers).";
  }
  return errors;
}

export function validateMember(
  m: MemberInput,
  opts: { leaderYearOfStudy?: string; isLeader: boolean },
  prefix: string,
): ErrorMap {
  const errors: ErrorMap = {};
  const isLeader = opts.isLeader;

  if (!m.fullName || m.fullName.trim().length < 2) {
    errors[`${prefix}.fullName`] = "Full name is required.";
  } else if (m.fullName.trim().length > MAX_NAME_LENGTH) {
    errors[`${prefix}.fullName`] =
      `Full name must be ${MAX_NAME_LENGTH} characters or fewer.`;
  }
  if (!YEAR_OPTIONS.includes(m.yearOfStudy as YearOfStudy)) {
    errors[`${prefix}.yearOfStudy`] = "Select year of study.";
  } else if (!isLeader) {
    const allowed = getYearOptionsForLeader(opts.leaderYearOfStudy);
    if (!allowed.includes(m.yearOfStudy as YearOfStudy)) {
      errors[`${prefix}.yearOfStudy`] =
        opts.leaderYearOfStudy === FIRST_YEAR
          ? "1st Year team requires every Avenger to be in 1st Year."
          : "Avengers must be in 2nd, 3rd or 4th Year.";
    }
  }
  if (!BRANCH_OPTIONS.includes(m.branch as Branch)) {
    errors[`${prefix}.branch`] = "Select a branch.";
  }
  if (!isValidRegistrationNumber(m.registrationNumber)) {
    errors[`${prefix}.registrationNumber`] =
      "Enter a valid registration number.";
  }
  if (!isValidEmail(m.email)) {
    errors[`${prefix}.email`] = "Enter a valid email address.";
  }
  if (!COLLEGE_TYPES.includes(m.collegeType as CollegeType)) {
    errors[`${prefix}.collegeType`] = "Select SRKR or Other.";
  } else if (m.collegeType === "Other" && !m.collegeName?.trim()) {
    errors[`${prefix}.collegeName`] =
      "College name is required when Other is selected.";
  }

  // CRITICAL: mobile numbers belong to AVENGER-1 ONLY.
  if (isLeader) {
    if (!m.whatsappMobileNumber || !isValidMobile(m.whatsappMobileNumber)) {
      errors[`${prefix}.whatsappMobileNumber`] =
        "Enter a valid 10-digit WhatsApp number.";
    }
    if (!m.alternateMobileNumber || !isValidMobile(m.alternateMobileNumber)) {
      errors[`${prefix}.alternateMobileNumber`] =
        "Enter a valid alternate mobile number.";
    }
  }

  return errors;
}

/**
 * The same student cannot fill two places in one team. Registration numbers
 * are only unique within a college, so the college is part of the key.
 */
export function findDuplicateStudents(
  members: readonly MemberInput[],
): ErrorMap {
  const errors: ErrorMap = {};
  const seen = new Map<string, number>();
  for (const m of members) {
    const regNo = m.registrationNumber.trim().toLowerCase();
    if (!regNo) continue;
    const college =
      m.collegeType === "Other" ? m.collegeName.trim().toLowerCase() : "srkr";
    const key = `${college}|${regNo}`;
    const first = seen.get(key);
    if (first) {
      errors[`m${m.memberNumber}.registrationNumber`] =
        `Same registration number as AVENGER-${first}.`;
    } else {
      seen.set(key, m.memberNumber);
    }
  }
  return errors;
}

export function validateMembers(
  teamSize: number,
  members: readonly MemberInput[],
): ErrorMap {
  const errors: ErrorMap = {};
  const count = (TEAM_SIZES as readonly number[]).includes(teamSize)
    ? teamSize
    : 0;
  if (count === 0) {
    errors.members = "Select a valid team size first.";
    return errors;
  }
  const leader = members.find((m) => m.memberNumber === 1);
  const leaderYearOfStudy = leader?.yearOfStudy;
  for (let i = 1; i <= count; i++) {
    const member = members.find((m) => m.memberNumber === i);
    if (!member) {
      errors[`m${i}.fullName`] = "Avenger details are required.";
      continue;
    }
    Object.assign(
      errors,
      validateMember(member, { leaderYearOfStudy, isLeader: i === 1 }, `m${i}`),
    );
  }
  Object.assign(errors, findDuplicateStudents(members.slice(0, count)));
  return errors;
}

export function validatePayment(input: {
  transactionId: string;
  hasScreenshot: boolean;
}): ErrorMap {
  const errors: ErrorMap = {};
  if (!input.transactionId || !isValidTransactionId(input.transactionId)) {
    errors.transactionId = "Enter the UTR of your payment (12 digits for UPI).";
  }
  if (!input.hasScreenshot) {
    errors.screenshot = "Upload a payment screenshot.";
  }
  return errors;
}
