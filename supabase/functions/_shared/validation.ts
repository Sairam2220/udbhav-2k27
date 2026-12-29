import { PROBLEM_STATEMENT_DOMAIN } from "./problemStatements.ts";

export const TEAM_SIZES = [4, 5, 6] as const;
export const YEAR_OPTIONS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
] as const;
export const FIRST_YEAR = "1st Year";

/**
 * Allowed "Year of Study" values for a team member, derived from the team
 * leader's (AVENGER-1) year:
 * - Leader in 1st Year → only "1st Year".
 * - Leader in 2nd/3rd/4th Year → "2nd Year", "3rd Year", "4th Year" only.
 */
export function allowedYearsForLeader(leaderYear: string): readonly string[] {
  if (leaderYear === FIRST_YEAR) return [FIRST_YEAR];
  return YEAR_OPTIONS.filter((y) => y !== FIRST_YEAR);
}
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
/** Matches the team_members.full_name check constraint. */
export const MAX_NAME_LENGTH = 120;
export const COLLEGE_TYPES = ["SRKR", "Other"] as const;

/** T-shirt sizes. Keep in step with src/lib/registration/data.ts and migration 0012. */
export const TSHIRT_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL (2XL)",
  "3XL",
  "4XL",
  "5XL",
] as const;

/** Max payment screenshot size accepted server-side (5 MB). */
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MOBILE_RE = /^\+?\d{10,15}$/;
export const REGNO_RE = /^[A-Za-z0-9/-]{4,25}$/;
/**
 * Bank references an organiser can look up: UPI, IMPS, NEFT and RTGS. A valid
 * format never approves a payment; a reviewer still finds it in the records.
 * The same rule is in src/lib/registration/data.ts.
 */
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
export function normalizeTransactionId(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\s\p{P}\p{S}\p{Cf}]/gu, "")
    .toUpperCase()
    .replace(
      /^(?:UTR|UPI|RRN|REF)(?:UTR|UPI|RRN|REF|NO)*(?=(?:\d{12}|[A-Z][A-Z0-9]{15,21})$)/,
      "",
    );
}

/**
 * Detect the real image type from the file signature. The browser-supplied MIME
 * type is only a claim, so an arbitrary file could be stored as a "screenshot".
 */
export function detectImageMime(bytes: Uint8Array): string | null {
  const at = (offset: number, sig: number[]) =>
    sig.every((b, i) => bytes[offset + i] === b);
  if (at(0, [0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (at(0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50])) {
    return "image/webp";
  }
  return null;
}

/** Registration fee per team member (INR) — total = teamSize × 50. */
/**
 * The five domains teams can register for. Healthcare ("hma") data is kept for
 * reference and older records, but it is not open for registration.
 */
export const REGISTRATION_DOMAIN_IDS: readonly string[] = [
  "aiml",
  "iot",
  "cyber",
  "web",
  "first-year",
];

/** Round 1 (online PPT submission): per registered member, in INR. */
export const FEE_PER_MEMBER = 50;
/** Round 2 (prototype & showcase): fixed amount per team, in INR. */
export const ROUND_2_TEAM_FEE = 800;

/** Registration closes 10 February 2027, 11:59 PM IST. */
export const REGISTRATION_DEADLINE = "2027-02-10T23:59:59+05:30";
export const REGISTRATION_CLOSED_MESSAGE =
  "Registration closed on 10 February 2027 at 11:59 PM IST.";
export function registrationClosed(now: number = Date.now()): boolean {
  return now > Date.parse(REGISTRATION_DEADLINE);
}

export function computeTeamFee(teamSize: number): number {
  return teamSize * FEE_PER_MEMBER;
}

export function isValidEmail(value: unknown): boolean {
  return typeof value === "string" && EMAIL_RE.test(value.trim());
}
export function isValidMobile(value: unknown): boolean {
  if (typeof value !== "string") return false;
  return MOBILE_RE.test(value.replace(/[\s-]/g, "").trim());
}
export function isValidRegistrationNumber(value: unknown): boolean {
  return typeof value === "string" && REGNO_RE.test(value.trim());
}
export function isValidTransactionId(value: unknown): boolean {
  if (typeof value !== "string" || value.length > 80) return false;
  const reference = normalizeTransactionId(value);
  return REFERENCE_FORMATS.some((format) => format.test(reference));
}

export interface MemberPayload {
  memberNumber: number;
  fullName: string;
  yearOfStudy: string;
  branch: string;
  registrationNumber: string;
  email: string;
  collegeType: string;
  collegeName?: string;
  tshirtSize: string;
  whatsappMobileNumber?: string | null;
  alternateMobileNumber?: string | null;
}

export interface RegistrationPayload {
  team: {
    teamName: string;
    teamSize: number;
    firstYearTeam: boolean;
    domainId: string;
    problemStatementId: string;
    /** Optional claim token for a Team ID reserved before submission. */
    claimToken?: string;
  };
  members: MemberPayload[];
  payment: {
    transactionId: string;
    screenshotPath: string | null;
    amount: number | null;
  };
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  normalized?: RegistrationPayload;
}

const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function validateRegistration(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!input || typeof input !== "object") {
    return { ok: false, errors: ["Invalid request body."] };
  }
  const body = input as Record<string, any>;
  const team = body.team ?? {};
  const membersRaw: any[] = Array.isArray(body.members) ? body.members : [];
  const payment = body.payment ?? {};

  // Team
  const teamName = s(team.teamName);
  const teamSize = Number(team.teamSize);
  // The team is a first-year team only when the leader is in 1st Year. The
  // leader's Year of Study is authoritative — the client flag is not trusted.
  const domainId = s(team.domainId).toLowerCase();
  const problemStatementId = s(team.problemStatementId).toUpperCase();

  if (teamName.length < 2 || teamName.length > 60) {
    errors.push("teamName: enter a team name between 2 and 60 characters.");
  }
  if (!(TEAM_SIZES as readonly number[]).includes(teamSize)) {
    errors.push("teamSize: must be 4, 5 or 6.");
  }
  if (!PROBLEM_STATEMENT_DOMAIN[problemStatementId]) {
    errors.push("problemStatementId: unknown problem statement ID.");
  } else if (PROBLEM_STATEMENT_DOMAIN[problemStatementId] !== domainId) {
    errors.push("problemStatementId: does not belong to the selected domain.");
  }
  if (!REGISTRATION_DOMAIN_IDS.includes(domainId)) {
    errors.push("domainId: unknown domain.");
  }

  // Members — exactly teamSize entries numbered 1..teamSize
  // The leader's (member 1) Year of Study controls the allowed years for all
  // other members. Extract it first so every member can be validated against it.
  const leaderRaw =
    membersRaw.find((x) => Number(x?.memberNumber) === 1) ?? null;
  const leaderYearOfStudy = leaderRaw ? s(leaderRaw.yearOfStudy) : "";
  const leaderYearValid = (YEAR_OPTIONS as readonly string[]).includes(
    leaderYearOfStudy,
  );
  const allowedMemberYears = leaderYearValid
    ? allowedYearsForLeader(leaderYearOfStudy)
    : [];
  const isFirstYearLeader = leaderYearOfStudy === FIRST_YEAR;
  if (domainId === "first-year" && !isFirstYearLeader) {
    errors.push(
      "domainId: the First-Year UI/UX Track is only for 1st Year teams.",
    );
  }

  const normalizedMembers: MemberPayload[] = [];
  const seenStudents = new Map<string, number>();
  if (teamSize >= 4 && teamSize <= 6) {
    for (let i = 1; i <= teamSize; i++) {
      const m = membersRaw.find((x) => Number(x?.memberNumber) === i) ?? null;
      if (!m) {
        errors.push(`AVENGER-${i}: missing details.`);
        continue;
      }
      const fullName = s(m.fullName);
      const yearOfStudy = s(m.yearOfStudy);
      const branch = s(m.branch);
      const registrationNumber = s(m.registrationNumber);
      const email = s(m.email);
      const collegeType = s(m.collegeType);
      const collegeName = s(m.collegeName);
      const tshirtSize = s(m.tshirtSize);

      if (fullName.length < 2) {
        errors.push(`AVENGER-${i}: full name is required.`);
      } else if (fullName.length > MAX_NAME_LENGTH) {
        errors.push(
          `AVENGER-${i}: full name must be ${MAX_NAME_LENGTH} characters or fewer.`,
        );
      }
      if (!(YEAR_OPTIONS as readonly string[]).includes(yearOfStudy)) {
        errors.push(`AVENGER-${i}: invalid year of study.`);
      } else if (
        i > 1 &&
        leaderYearValid &&
        !allowedMemberYears.includes(yearOfStudy)
      ) {
        errors.push(
          isFirstYearLeader
            ? `AVENGER-${i}: 1st Year team requires every Avenger to be in 1st Year.`
            : `AVENGER-${i}: Avengers must be in 2nd, 3rd or 4th Year (team leader is in ${leaderYearOfStudy}).`,
        );
      }
      if (!(BRANCH_OPTIONS as readonly string[]).includes(branch)) {
        errors.push(`AVENGER-${i}: invalid branch.`);
      }
      if (!isValidRegistrationNumber(registrationNumber)) {
        errors.push(`AVENGER-${i}: invalid registration number.`);
      }
      if (!isValidEmail(email)) errors.push(`AVENGER-${i}: invalid email.`);
      if (!(COLLEGE_TYPES as readonly string[]).includes(collegeType)) {
        errors.push(`AVENGER-${i}: college type must be SRKR or Other.`);
      } else if (collegeType === "Other" && !collegeName) {
        errors.push(`AVENGER-${i}: college name is required for Other.`);
      }

      if (!(TSHIRT_SIZES as readonly string[]).includes(tshirtSize)) {
        errors.push(`AVENGER-${i}: select a T-shirt size.`);
      }

      // The same student cannot fill two places in one team. Registration
      // numbers are only unique within a college.
      const studentKey = `${collegeType === "Other" ? collegeName.toLowerCase() : "srkr"}|${registrationNumber.toLowerCase()}`;
      const firstSeen = registrationNumber ? seenStudents.get(studentKey) : 0;
      if (firstSeen) {
        errors.push(
          `AVENGER-${i}: registration number is the same as AVENGER-${firstSeen}.`,
        );
      } else if (registrationNumber) {
        seenStudents.set(studentKey, i);
      }

      // CRITICAL: mobile numbers only for AVENGER-1.
      let whatsapp: string | null = null;
      let alternate: string | null = null;
      if (i === 1) {
        whatsapp = s(m.whatsappMobileNumber);
        alternate = s(m.alternateMobileNumber);
        if (!isValidMobile(whatsapp)) {
          errors.push("AVENGER-1: invalid WhatsApp mobile number.");
        }
        if (!isValidMobile(alternate)) {
          errors.push("AVENGER-1: invalid alternate mobile number.");
        }
      } else {
        // Reject attempts to sneak mobile numbers onto non-leaders.
        if (
          (m.whatsappMobileNumber != null &&
            s(m.whatsappMobileNumber) !== "") ||
          (m.alternateMobileNumber != null && s(m.alternateMobileNumber) !== "")
        ) {
          errors.push(
            `AVENGER-${i}: mobile numbers are allowed for AVENGER-1 only.`,
          );
        }
      }

      normalizedMembers.push({
        memberNumber: i,
        fullName,
        yearOfStudy,
        branch,
        registrationNumber,
        email,
        collegeType,
        collegeName: collegeType === "Other" ? collegeName : "",
        tshirtSize,
        whatsappMobileNumber: whatsapp,
        alternateMobileNumber: alternate,
      });
    }

    // Reject extra members beyond the selected team size.
    const extras = membersRaw.filter((x) => {
      const n = Number(x?.memberNumber);
      return !Number.isInteger(n) || n < 1 || n > teamSize;
    });
    if (extras.length > 0) {
      errors.push("members: contains Avengers beyond the selected team size.");
    }
  }

  // Payment (screenshot bytes are handled separately in the Edge Function)
  // The fee is server-authoritative: team size × ₹50 per member. Any client
  // supplied amount is ignored so a tampered payload cannot underpay.
  const transactionId = normalizeTransactionId(s(payment.transactionId));
  const amount = (TEAM_SIZES as readonly number[]).includes(teamSize)
    ? computeTeamFee(teamSize)
    : null;
  if (!isValidTransactionId(transactionId)) {
    errors.push(
      "transactionId: enter the UTR of your payment (12 digits for UPI).",
    );
  }

  // Optional Team ID claim token (issued by generate-team-id).
  const claimToken = s(team.claimToken);

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      team: {
        teamName,
        teamSize,
        // Derived from the leader's year so the stored flag can never drift.
        firstYearTeam: isFirstYearLeader,
        domainId,
        problemStatementId,
        ...(claimToken ? { claimToken } : {}),
      },
      members: normalizedMembers,
      payment: {
        transactionId,
        screenshotPath: null,
        amount,
      },
    },
  };
}
