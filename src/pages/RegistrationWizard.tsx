import { siteConfig } from "@/config/site";
import {
  PaymentQr,
  ScreenshotField,
  checkScreenshot,
} from "@/components/registration/PaymentFields";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  Clock3,
  Copy,
  Fingerprint,
  Hourglass,
  LoaderCircle,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import {
  HumanCheck,
  captchaSiteKey,
} from "@/components/registration/HumanCheck";
import { ROUTES } from "@/constants/routes";
import { useNow } from "@/hooks/useNow";
import { isSupabaseConfigured } from "@/lib/supabase";
import { DoomSealLoader } from "@/components/ui/DoomSealLoader";
import { EnergySparks } from "@/components/ui/EnergyField";
import {
  FieldShell,
  RadioGroup,
  TextField,
} from "@/components/registration/FormField";
import { MemberFormSection } from "@/components/registration/MemberFormSection";
import {
  TRANSACTION_ID_HINT,
  FEE_PER_MEMBER,
  PAYMENT_STATUS_LABELS,
  TEAM_SIZES,
  YEAR_OPTIONS,
  findDuplicateStudents,
  formatInr,
  getPaymentInstructions,
  REGISTRATION_DEADLINE,
  REGISTRATION_DEADLINE_LABEL,
  ROUND_2_TEAM_FEE,
  isRegistrationClosed,
  getTeamFee,
  getWhatsAppGroupUrl,
  getYearOptionsForLeader,
  isFirstYearTeam,
  memberHeading,
  validateMember,
  validateMembers,
  validatePayment,
  validateTeamDetails,
  type ErrorMap,
  type MemberInput,
  type PaymentStatus,
  type TeamSize,
} from "@/lib/registration/data";
import {
  EVENT_DOMAINS,
  FIRST_YEAR_DOMAIN_ID,
  findDomain,
  findProblemStatement,
} from "@/data/heroDomains";
import {
  checkRegistration,
  fileToBase64,
  generateTeamId,
  getRegistration,
  submitRegistration,
} from "@/lib/registration/api";

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

const STEPS = [
  { id: 1, label: "Team Details" },
  { id: 2, label: "Team Leader" },
  { id: 3, label: "Avengers" },
  { id: 4, label: "Domain & Problem" },
  { id: 5, label: "Payment" },
  { id: 6, label: "Final Review" },
] as const;

function emptyMember(memberNumber: number): MemberInput {
  return {
    memberNumber,
    fullName: "",
    yearOfStudy: "",
    branch: "",
    registrationNumber: "",
    email: "",
    collegeType: "",
    collegeName: "",
    whatsappMobileNumber: "",
    alternateMobileNumber: "",
  };
}

function makeMembers(teamSize: TeamSize): MemberInput[] {
  return Array.from({ length: teamSize }, (_, i) => emptyMember(i + 1));
}

interface WizardState {
  teamName: string;
  teamSize: TeamSize;
  domainId: string;
  problemStatementId: string;
  members: MemberInput[];
  transactionId: string;
  screenshot: File | null;
}

const INITIAL_STATE: WizardState = {
  teamName: "",
  teamSize: 4,
  domainId: "",
  problemStatementId: "",
  members: makeMembers(4),
  transactionId: "",
  screenshot: null,
};

interface TeamIdState {
  teamId: string | null;
  claimToken: string | null;
  /** Team name of the last failed request, so it is not retried in a loop. */
  failedFor: string | null;
  loading: boolean;
  error: string | null;
}

const INITIAL_TEAM_ID: TeamIdState = {
  teamId: null,
  claimToken: null,
  failedFor: null,
  loading: false,
  error: null,
};

/** Session storage key — keeps the Team ID stable across navigation/reloads. */
const WIZARD_STORAGE_KEY = "udbhav2k27.registration.teamid";

interface StoredTeamId {
  teamId: string;
  claimToken: string;
  teamName: string;
  teamSize: number;
  /** When the ID was reserved (ms). Reservations expire on the backend. */
  reservedAt: number;
}

/** Slightly under the 7-day reservation lifetime used by generate-team-id. */
const RESERVATION_MAX_AGE_MS = 6 * 24 * 60 * 60 * 1000;
/** Wait for a pause in typing before reserving a Team ID. */
const TEAM_ID_DEBOUNCE_MS = 700;

function readStoredTeamId(): StoredTeamId | null {
  try {
    const raw = window.sessionStorage.getItem(WIZARD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTeamId>;
    if (
      typeof parsed.teamId === "string" &&
      typeof parsed.claimToken === "string" &&
      typeof parsed.teamName === "string" &&
      (TEAM_SIZES as readonly number[]).includes(Number(parsed.teamSize)) &&
      typeof parsed.reservedAt === "number"
    ) {
      return parsed as StoredTeamId;
    }
  } catch {
    // ignore storage errors (private mode etc.)
  }
  return null;
}

function writeStoredTeamId(value: StoredTeamId | null) {
  try {
    if (value) {
      window.sessionStorage.setItem(WIZARD_STORAGE_KEY, JSON.stringify(value));
    } else {
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

/** Keeps the success screen across a reload of this tab. */
const SUBMITTED_STORAGE_KEY = "udbhav2k27.registration.submitted";

interface StoredSubmission {
  teamId: string;
  email: string;
  teamName: string;
  teamSize: TeamSize;
}

function readSubmission(): StoredSubmission | null {
  try {
    const value = JSON.parse(
      window.sessionStorage.getItem(SUBMITTED_STORAGE_KEY) ?? "null",
    ) as Partial<StoredSubmission> | null;
    return typeof value?.teamId === "string" &&
      typeof value.email === "string" &&
      typeof value.teamName === "string" &&
      (TEAM_SIZES as readonly number[]).includes(Number(value.teamSize))
      ? (value as StoredSubmission)
      : null;
  } catch {
    return null;
  }
}

function writeSubmission(value: StoredSubmission | null) {
  try {
    if (value)
      window.sessionStorage.setItem(
        SUBMITTED_STORAGE_KEY,
        JSON.stringify(value),
      );
    else window.sessionStorage.removeItem(SUBMITTED_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Backend payment status for the submitted registration. Kept separate from
 * the local wizard state so the Final Review step can reflect the live status
 * (pending → under review → approved / rejected).
 */
interface SubmittedStatus {
  teamId: string;
  /** Leader email, needed to ask for the status. */
  email: string;
  paymentStatus: PaymentStatus;
  registrationStatus: string;
  rejectionReason: string | null;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function RegisterPage() {
  const [step, setStep] = useState(1);
  const [state, setState] = useState<WizardState>(INITIAL_STATE);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitErrors, setSubmitErrors] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [teamId, setTeamId] = useState<TeamIdState>(INITIAL_TEAM_ID);
  const [submitted, setSubmitted] = useState<SubmittedStatus | null>(null);
  const [copiedTeamId, setCopiedTeamId] = useState(false);
  const submitLock = useRef(false);
  const teamIdLock = useRef(false);
  const restoredRef = useRef(false);
  const captchaToken = useRef<string | null>(null);
  /** Changes when a fresh human check is needed: a token works only once. */
  const [captchaRound, setCaptchaRound] = useState(0);
  const [captchaReady, setCaptchaReady] = useState(!captchaSiteKey());
  const reservedAtRef = useRef<number | null>(null);

  const patch = (p: Partial<WizardState>) => setState((s) => ({ ...s, ...p }));

  /* ---------------- Team ID (generated before submission) ---------------- */

  const teamNameTrimmed = state.teamName.trim();
  const teamNameValid =
    teamNameTrimmed.length >= 2 && teamNameTrimmed.length <= 60;

  const requestTeamId = useCallback(
    async (teamName: string, teamSize: TeamSize) => {
      if (teamIdLock.current) return;
      teamIdLock.current = true;
      setTeamId((t) => ({ ...t, loading: true, error: null }));
      const res = await generateTeamId(
        teamName,
        teamSize,
        captchaToken.current ?? undefined,
      );
      if (captchaSiteKey()) {
        captchaToken.current = null;
        setCaptchaReady(false);
        if (!res.ok) setCaptchaRound((n) => n + 1);
      }
      teamIdLock.current = false;
      if (!res.ok) {
        setTeamId({
          teamId: null,
          claimToken: null,
          failedFor: teamName,
          loading: false,
          error:
            res.errors[0] ?? "Could not generate a Team ID. Please try again.",
        });
        return;
      }
      const next: TeamIdState = {
        teamId: res.data.teamId,
        claimToken: res.data.claimToken,
        failedFor: null,
        loading: false,
        error: null,
      };
      setTeamId(next);
    },
    [],
  );

  // Restore the reservation saved in this browser session (e.g. after a reload)
  // so the team keeps the ID it has already seen. Should the reservation have
  // been used or expired in the meantime, submit-registration ignores the token
  // and allocates a fresh ID; the ID it returns is always the one displayed.
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const done = readSubmission();
    if (done) {
      setTeamId({ ...INITIAL_TEAM_ID, teamId: done.teamId });
      setState((s) => ({
        ...s,
        teamName: done.teamName,
        teamSize: done.teamSize,
      }));
      setSubmitted({
        teamId: done.teamId,
        email: done.email,
        paymentStatus: "under_review",
        registrationStatus: "pending_payment",
        rejectionReason: null,
      });
      setStep(6);
      return;
    }
    const stored = readStoredTeamId();
    if (!stored) return;
    if (Date.now() - stored.reservedAt < RESERVATION_MAX_AGE_MS) {
      reservedAtRef.current = stored.reservedAt;
      setTeamId({
        ...INITIAL_TEAM_ID,
        teamId: stored.teamId,
        claimToken: stored.claimToken,
      });
    } else {
      writeStoredTeamId(null);
    }
    setState((s) => ({
      ...s,
      teamName: s.teamName || stored.teamName,
      teamSize: stored.teamSize as TeamSize,
      members: Array.from(
        { length: stored.teamSize },
        (_, i) => s.members[i] ?? emptyMember(i + 1),
      ),
    }));
  }, []);

  /**
   * Reserve one Team ID as soon as the team name is valid and typing pauses.
   * The reservation is independent of the name, so correcting the name or size
   * afterwards keeps the same ID instead of using up another one.
   */
  useEffect(() => {
    if (!teamNameValid || teamId.teamId || teamId.loading || !captchaReady)
      return;
    // After a failed attempt, wait for the explicit Retry / a changed name so
    // we do not hammer the function in a loop.
    if (teamId.error && teamId.failedFor === teamNameTrimmed) return;
    const timer = window.setTimeout(
      () => void requestTeamId(teamNameTrimmed, state.teamSize),
      TEAM_ID_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [
    captchaReady,
    teamNameValid,
    teamNameTrimmed,
    teamId.teamId,
    teamId.failedFor,
    teamId.loading,
    teamId.error,
    requestTeamId,
    state.teamSize,
  ]);

  // Keep the stored copy in step with the reservation and the team details.
  useEffect(() => {
    if (!teamId.teamId || !teamId.claimToken) return;
    writeStoredTeamId({
      teamId: teamId.teamId,
      claimToken: teamId.claimToken,
      teamName: teamNameTrimmed,
      teamSize: state.teamSize,
      reservedAt: (reservedAtRef.current ??= Date.now()),
    });
  }, [teamId.teamId, teamId.claimToken, teamNameTrimmed, state.teamSize]);

  /* ---------------- Members / year logic ---------------- */

  /**
   * Patch a member. When AVENGER-1 (the team leader) changes their Year of
   * Study, every other member's allowed year options change too: any member
   * whose previously selected year is no longer valid is reset to unselected
   * (and its stale year error is cleared).
   */
  const patchMember = (memberNumber: number, updates: Partial<MemberInput>) => {
    const leaderYearUpdated =
      memberNumber === 1 &&
      updates.yearOfStudy !== undefined &&
      updates.yearOfStudy !== state.members[0]?.yearOfStudy;
    if (leaderYearUpdated) setErrors({});
    setState((s) => {
      const leaderYear =
        memberNumber === 1 ? updates.yearOfStudy : s.members[0]?.yearOfStudy;
      const allowedYears = getYearOptionsForLeader(leaderYear);
      return {
        ...s,
        members: s.members.map((m) => {
          if (m.memberNumber === memberNumber) return { ...m, ...updates };
          if (
            m.memberNumber > 1 &&
            m.yearOfStudy !== "" &&
            !allowedYears.includes(
              m.yearOfStudy as (typeof YEAR_OPTIONS)[number],
            )
          ) {
            return { ...m, yearOfStudy: "" };
          }
          return m;
        }),
      };
    });
  };

  const handleTeamSizeChange = (size: TeamSize) => {
    setState((s) => {
      if (s.teamSize === size && s.members.length === size) return s;
      const existing = s.members;
      const next = Array.from(
        { length: size },
        (_, i) => existing[i] ?? emptyMember(i + 1),
      );
      // Extra members are dropped; no duplicate entries can appear because
      // every slot keeps its own memberNumber (1..size).
      return { ...s, teamSize: size, members: next };
    });
  };

  const domain = useMemo(() => findDomain(state.domainId), [state.domainId]);
  const domainProblemStatements = useMemo(
    () => domain?.problemStatements ?? [],
    [domain],
  );

  const fee = getTeamFee(state.teamSize);
  const paymentInstructions = getPaymentInstructions();
  const whatsappUrl = getWhatsAppGroupUrl();
  const leaderYearOfStudy = state.members[0]?.yearOfStudy ?? "";
  const isFirstYear = isFirstYearTeam(leaderYearOfStudy);
  // Members (AVENGER-2..6) only get the year options allowed by the leader's year.
  const memberYearOptions = getYearOptionsForLeader(leaderYearOfStudy);

  /* ---------------- validation per step ---------------- */

  function validateDomain(): ErrorMap {
    const e: ErrorMap = {};
    if (!state.domainId) {
      e.domainId = "Select a domain.";
    } else if (state.domainId === FIRST_YEAR_DOMAIN_ID && !isFirstYear) {
      e.domainId = "The First-Year UI/UX Track is only for 1st Year teams.";
    }
    if (!state.problemStatementId) {
      e.problemStatementId = "Select a problem statement.";
    } else {
      const ps = findProblemStatement(state.problemStatementId);
      if (!ps) {
        e.problemStatementId = "Unknown problem statement ID.";
      } else if (ps.domainId !== state.domainId) {
        e.problemStatementId =
          "Selected problem statement does not belong to the selected domain.";
      }
    }
    return e;
  }

  function validateStep(stepNumber: number): ErrorMap {
    if (stepNumber === 1) {
      return validateTeamDetails({
        teamName: state.teamName,
        teamSize: state.teamSize,
      });
    }
    if (stepNumber === 2) {
      const leader = state.members[0]!;
      return validateMember(leader, { isLeader: true }, "m1");
    }
    if (stepNumber === 3) {
      const e: ErrorMap = {};
      for (let i = 2; i <= state.teamSize; i++) {
        const m = state.members[i - 1]!;
        Object.assign(
          e,
          validateMember(m, { leaderYearOfStudy, isLeader: false }, `m${i}`),
        );
      }
      Object.assign(e, findDuplicateStudents(state.members));
      return e;
    }
    if (stepNumber === 4) {
      return validateDomain();
    }
    if (stepNumber === 5) {
      return validatePayment({
        transactionId: state.transactionId,
        hasScreenshot: Boolean(state.screenshot),
      });
    }
    return {};
  }

  function validateAll(): ErrorMap {
    const e: ErrorMap = {};
    Object.assign(
      e,
      validateTeamDetails({
        teamName: state.teamName,
        teamSize: state.teamSize,
      }),
    );
    Object.assign(e, validateMembers(state.teamSize, state.members));
    Object.assign(e, validateDomain());
    Object.assign(
      e,
      validatePayment({
        transactionId: state.transactionId,
        hasScreenshot: Boolean(state.screenshot),
      }),
    );
    return e;
  }

  /**
   * True when the team name and the students are not in another team yet.
   * Asked when leaving those steps, so nobody pays first and is refused later.
   * If the check itself fails the team may go on: the server decides again
   * when the registration is sent.
   */
  async function isFree(target: number): Promise<boolean> {
    const leavesName = step === 1;
    const leavesStudents = step <= 3 && target > 3;
    if (!leavesName && !leavesStudents) return true;
    setChecking(true);
    const res = await checkRegistration(
      teamNameTrimmed,
      leavesStudents ? state.members : [],
    );
    setChecking(false);
    if (!res.ok) return true;
    const e: ErrorMap = {};
    if (res.data.teamNameTaken)
      e.teamName =
        "This team name already exists. Please choose another team name.";
    for (const m of res.data.members)
      e[`m${m.memberNumber}.${m.field}`] =
        m.field === "email"
          ? "This email address is already registered in another team."
          : "This registration number is already registered in another team.";
    if (Object.keys(e).length === 0) return true;
    setErrors(e);
    setStep(
      e.teamName
        ? 1
        : res.data.members.some((m) => m.memberNumber === 1)
          ? 2
          : 3,
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
    return false;
  }

  async function goNext() {
    if (checking) return;
    const e = validateStep(step);
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    if (!(await isFree(step + 1))) return;
    setErrors({});
    setStep((s) => Math.min(s + 1, STEPS.length));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goBack() {
    if (checking) return;
    setErrors({});
    setStep((s) => Math.max(s - 1, 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function goToStep(target: number) {
    if (target === step || checking) return;
    if (target < step) {
      setErrors({});
      setStep(target);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    // Validate sequentially to jump forward.
    for (let i = step; i < target; i++) {
      const e = validateStep(i);
      if (Object.keys(e).length > 0) {
        setErrors(e);
        setStep(i);
        return;
      }
    }
    if (!(await isFree(target))) return;
    setErrors({});
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- handlers ---------------- */

  function handleDomainChange(domainId: string) {
    patch({ domainId, problemStatementId: "" });
  }

  async function handleFile(file: File | null) {
    if (!file) {
      patch({ screenshot: null });
      return;
    }
    const screenshotError = checkScreenshot(file);
    if (screenshotError) {
      setErrors((e) => ({ ...e, screenshot: screenshotError }));
      return;
    }
    setErrors((e) => {
      const next = { ...e };
      delete next.screenshot;
      return next;
    });
    patch({ screenshot: file });
  }

  async function handleSubmit() {
    if (submitLock.current || submitting) return;
    if (isRegistrationClosed()) {
      setSubmitErrors(["Registrations for UDBHAV 2K27 are now closed."]);
      return;
    }
    const e = validateAll();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      // Jump to first invalid step for clarity.
      if (e.teamName || e.teamSize) setStep(1);
      else if (Object.keys(e).some((k) => k.startsWith("m1."))) setStep(2);
      else if (Object.keys(e).some((k) => /^m[2-6]\./.test(k))) setStep(3);
      else if (e.domainId || e.problemStatementId) setStep(4);
      else setStep(5);
      return;
    }
    if (!state.screenshot) return;

    submitLock.current = true;
    setSubmitting(true);
    setSubmitErrors([]);
    try {
      // Make sure a reserved Team ID exists before the record is created. If
      // the details changed after the ID was reserved, the backend falls back
      // to allocating a fresh collision-safe ID.
      let claimToken = teamId.claimToken;
      if (!claimToken && captchaSiteKey()) {
        setErrors({});
        setStep(1);
        setTeamId((t) => ({
          ...t,
          error: "Complete the human check to get your Team ID.",
          failedFor: teamNameTrimmed,
        }));
        return;
      }
      if (!claimToken) {
        const reservation = await generateTeamId(
          teamNameTrimmed,
          state.teamSize,
        );
        if (!reservation.ok) {
          setSubmitErrors([
            reservation.errors[0] ??
              "Could not generate a Team ID. Please try again.",
          ]);
          return;
        }
        claimToken = reservation.data.claimToken;
        setTeamId({
          teamId: reservation.data.teamId,
          claimToken: reservation.data.claimToken,
          failedFor: null,
          loading: false,
          error: null,
        });
      }

      const screenshotBase64 = await fileToBase64(state.screenshot);
      const result = await submitRegistration({
        team: {
          teamName: teamNameTrimmed,
          teamSize: state.teamSize,
          firstYearTeam: isFirstYear,
          domainId: state.domainId,
          problemStatementId: state.problemStatementId,
          claimToken,
        },
        members: state.members,
        payment: {
          transactionId: state.transactionId.trim(),
          amount: fee,
          screenshotBase64,
          screenshotMime: state.screenshot.type,
        },
      });
      if (!result.ok) {
        setSubmitErrors(result.errors);
        return;
      }
      // The claim token has been consumed by the successful registration —
      // drop the stored reservation so a revisit cannot reuse a stale token.
      writeStoredTeamId(null);
      const email = state.members[0]!.email.trim();
      writeSubmission({
        teamId: result.data.teamId,
        email,
        teamName: teamNameTrimmed,
        teamSize: state.teamSize,
      });
      setTeamId((t) => ({
        ...t,
        teamId: result.data.teamId,
        claimToken: null,
      }));
      setSubmitted({
        teamId: result.data.teamId,
        email,
        paymentStatus: (result.data.paymentStatus ??
          "under_review") as PaymentStatus,
        registrationStatus: result.data.registrationStatus,
        rejectionReason: null,
      });
      setStep(6);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
      submitLock.current = false;
    }
  }

  /* ---------------- live payment status (after submission) ---------------- */

  const leaderEmail = submitted?.email ?? "";
  const currentTeamId = submitted?.teamId ?? null;
  const refreshStatus = useCallback(async () => {
    if (!currentTeamId) return;
    const res = await getRegistration({ teamId: currentTeamId }, leaderEmail);
    if (!res.ok) return;
    const payment = res.data.payment;
    setSubmitted((prev) =>
      prev
        ? {
            ...prev,
            paymentStatus: (payment?.paymentStatus ??
              prev.paymentStatus) as PaymentStatus,
            registrationStatus:
              res.data.team.registrationStatus ?? prev.registrationStatus,
            rejectionReason: payment?.rejectionReason ?? null,
          }
        : prev,
    );
  }, [currentTeamId, leaderEmail]);

  // Ask once at the start, so a reloaded page shows the real status.
  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (!submitted) return;
    if (
      submitted.paymentStatus === "approved" ||
      submitted.paymentStatus === "rejected" ||
      submitted.paymentStatus === "correction_requested"
    ) {
      return;
    }
    // Poll every 15 seconds while the payment is awaiting review.
    const id = window.setInterval(() => void refreshStatus(), 15_000);
    return () => window.clearInterval(id);
  }, [submitted, refreshStatus]);

  const isSubmitted = submitted !== null;
  // Re-checked regularly, so a page left open closes at the deadline too.
  const isClosed = isRegistrationClosed(useNow(5000));
  const copyTeamId = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTeamId(true);
      window.setTimeout(() => setCopiedTeamId(false), 2000);
    } catch {
      // clipboard unavailable — ignore
    }
  };

  /* ---------------- render ---------------- */

  return (
    <div className="relative">
      <div className="relative">
        <section className="relative pt-6 pb-6 sm:pt-8">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <h1 className="font-display text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-white sm:text-4xl lg:text-5xl">
              Register for UDBHAV 2K27
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-sage-bright/90 sm:text-base">
              Assemble your squad of 4–6 Avengers, choose a domain and problem
              statement, and complete your team payment by{" "}
              <strong className="font-semibold text-white">
                {REGISTRATION_DEADLINE_LABEL}
              </strong>
              .
            </p>
            <p className="mt-2 text-sm text-sage-bright/90">
              Already registered?{" "}
              <Link
                to={`${ROUTES.ROUND_2}?find=utr`}
                className="font-semibold text-emerald-300 underline underline-offset-4 hover:text-white"
              >
                Find your Team ID
              </Link>
            </p>
          </div>
        </section>

        {!isSupabaseConfigured ? (
          <section
            className="relative pb-6"
            aria-label="Registration service status"
          >
            <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-sm text-amber-100"
              >
                <TriangleAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-300"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">
                    Online registration is not available right now.
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                    {import.meta.env.DEV
                      ? "Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart the dev server."
                      : "Please check back soon or contact the organisers using the details below."}
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <section className="relative pb-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Form panel (left) */}
              <div className="lg:col-span-8">
                <div className="register-glass relative overflow-hidden rounded-[2rem] p-5 sm:p-8">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent"
                  />
                  <EnergySparks
                    sparks={[
                      {
                        left: "78%",
                        top: "12%",
                        size: 2,
                        delay: "0.4s",
                        duration: "5.2s",
                      },
                      {
                        left: "12%",
                        top: "60%",
                        size: 2,
                        delay: "1.8s",
                        duration: "6s",
                      },
                    ]}
                  />

                  {isClosed && !isSubmitted ? (
                    <div className="relative py-6 text-center sm:py-10">
                      <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                        Registrations are closed
                      </h2>
                      <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-sage-bright/90">
                        Registration for UDBHAV 2K27 closed on{" "}
                        {REGISTRATION_DEADLINE_LABEL}. For questions, write to{" "}
                        <a
                          href={`mailto:${siteConfig.contact.email}`}
                          className="font-medium text-emerald-300 underline underline-offset-4"
                        >
                          {siteConfig.contact.email}
                        </a>
                        .
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <Stepper
                          step={step}
                          onStepClick={isSubmitted ? undefined : goToStep}
                        />
                      </div>

                      <div
                        key={step}
                        className="animate-step-enter relative mt-7"
                      >
                        {step === 1 ? (
                          <StepTeam
                            state={state}
                            errors={errors}
                            teamId={teamId}
                            onName={(v) => patch({ teamName: v })}
                            onSize={handleTeamSizeChange}
                            onRetryTeamId={
                              captchaReady
                                ? () =>
                                    void requestTeamId(
                                      teamNameTrimmed,
                                      state.teamSize,
                                    )
                                : null
                            }
                            captchaRound={captchaRound}
                            onHuman={(token) => {
                              captchaToken.current = token;
                              setCaptchaReady(Boolean(token));
                              if (token)
                                setTeamId((t) =>
                                  t.error
                                    ? { ...t, error: null, failedFor: null }
                                    : t,
                                );
                            }}
                          />
                        ) : null}

                        {step === 2 ? (
                          <StepLeader
                            state={state}
                            errors={errors}
                            yearOptions={YEAR_OPTIONS}
                            onChange={(u) => patchMember(1, u)}
                          />
                        ) : null}

                        {step === 3 ? (
                          <StepMembers
                            state={state}
                            errors={errors}
                            yearOptions={memberYearOptions}
                            onChange={patchMember}
                          />
                        ) : null}

                        {step === 4 ? (
                          <StepDomain
                            state={state}
                            errors={errors}
                            isFirstYear={isFirstYear}
                            domainProblemStatements={domainProblemStatements}
                            onDomain={handleDomainChange}
                            onProblem={(v) => patch({ problemStatementId: v })}
                          />
                        ) : null}

                        {step === 5 ? (
                          <StepPayment
                            state={state}
                            errors={errors}
                            fee={fee}
                            instructions={paymentInstructions}
                            teamId={teamId.teamId}
                            whatsappUrl={whatsappUrl}
                            onTransactionId={(v) => patch({ transactionId: v })}
                            onFile={handleFile}
                          />
                        ) : null}

                        {step === 6 ? (
                          <StepReview
                            state={state}
                            fee={fee}
                            teamId={teamId.teamId}
                            submitted={submitted}
                            submitting={submitting}
                            submitErrors={submitErrors}
                            onSubmit={handleSubmit}
                            onEdit={goToStep}
                            onRefreshStatus={refreshStatus}
                            whatsappUrl={whatsappUrl}
                            onCopyTeamId={copyTeamId}
                            copiedTeamId={copiedTeamId}
                          />
                        ) : null}
                      </div>

                      {/* Navigation */}
                      {step !== 6 ? (
                        <div className="relative mt-8 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={goBack}
                            disabled={step === 1}
                            className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/40 px-5 py-2.5 text-sm font-medium text-sage-muted transition-all duration-200 hover:border-emerald-400/55 hover:text-sage-bright disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Back
                          </button>
                          <button
                            type="button"
                            onClick={() => void goNext()}
                            disabled={checking}
                            className="cta-energy group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-2.5 text-sm font-bold tracking-wide text-emerald-950 uppercase shadow-[0_0_24px_-6px_rgba(16,185,129,0.9)] transition-all duration-200 hover:shadow-[0_0_32px_-4px_rgba(52,211,153,1)] active:scale-[0.97]"
                          >
                            Continue
                            <ArrowRight
                              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </div>

              {/* Side info panel (right on desktop, below the form on mobile) */}
              <aside className="lg:col-span-4">
                <div className="space-y-4 lg:sticky lg:top-28">
                  <RegistrationDeadlineAlert />
                  {isClosed && !isSubmitted ? null : (
                    <TeamSummary
                      teamId={teamId.teamId}
                      teamSize={state.teamSize}
                      fee={fee}
                    />
                  )}
                </div>
              </aside>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/** Side panel: the team's own details so far. */
function TeamSummary({
  teamId,
  teamSize,
  fee,
}: {
  teamId: string | null;
  teamSize: TeamSize;
  fee: number;
}) {
  const rows = [
    { label: "Team ID", value: teamId ?? "—", mono: true },
    { label: "Team size", value: `${teamSize} Avengers` },
    {
      label: "Round 1 fee",
      value: `${formatInr(fee)} (${teamSize} × ${formatInr(FEE_PER_MEMBER)})`,
    },
    {
      label: "Round 2 fee",
      value: `${formatInr(ROUND_2_TEAM_FEE)} per team, if shortlisted`,
    },
    { label: "Event dates", value: siteConfig.event.dates },
  ];
  return (
    <div className="register-glass rounded-2xl p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-white">
        Your Team
      </h2>
      <dl className="mt-3 divide-y divide-emerald-300/15">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-4 py-2.5 last:pb-0"
          >
            <dt className="text-sm text-sage-muted">{row.label}</dt>
            <dd
              className={`text-right font-semibold text-white ${row.mono ? "font-mono text-base" : "text-sm"}`}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */

function Stepper({
  step,
  onStepClick,
}: {
  step: number;
  onStepClick?: (step: number) => void;
}) {
  return (
    <nav aria-label="Registration progress">
      <ol className="grid grid-cols-6">
        {STEPS.map((s) => {
          const done = step > s.id;
          const active = step === s.id;
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={!onStepClick || !done}
                onClick={() => onStepClick?.(s.id)}
                aria-current={active ? "step" : undefined}
                className="group flex w-full flex-col items-center gap-1.5 rounded-lg px-0.5 py-1 text-center disabled:cursor-default"
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-sm font-bold ${
                    active
                      ? "border-emerald-200 bg-emerald-400 text-emerald-950"
                      : done
                        ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-200 group-enabled:group-hover:border-emerald-200"
                        : "border-emerald-300/25 text-sage-muted"
                  }`}
                >
                  {done ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    s.id
                  )}
                </span>
                <span
                  className={`text-xs leading-tight font-medium max-sm:sr-only ${active ? "text-white" : "text-sage-muted"}`}
                >
                  {s.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-emerald-950/80"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step}
          aria-label="Registration progress"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-300 shadow-[0_0_14px_rgba(52,211,153,0.8)] transition-[width] duration-500 ease-out"
            style={{ width: `${(step / STEPS.length) * 100}%` }}
          />
        </div>
        <p className="font-mono text-[11px] tracking-wide whitespace-nowrap text-sage-dim">
          Step {step} of {STEPS.length}
        </p>
      </div>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Registration Deadline Alert                                         */
/* ------------------------------------------------------------------ */

function CountdownUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-emerald-400/20 bg-[#052419]/75 px-1.5 py-2">
      <span className="font-display text-lg leading-none font-bold tabular-nums text-emerald-100 sm:text-xl">
        {String(value).padStart(2, "0")}
      </span>
      <span className="mt-1 font-mono text-[9px] tracking-[0.14em] text-sage-dim uppercase">
        {label}
      </span>
    </div>
  );
}

/** Registration deadline with a live countdown. */
function RegistrationDeadlineAlert() {
  const now = useNow(1000);
  const diff = REGISTRATION_DEADLINE.getTime() - now;
  const expired = isRegistrationClosed(now);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);

  return (
    <div className="register-glass relative overflow-hidden rounded-2xl p-5 sm:p-6">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/80 to-transparent"
      />
      <span
        aria-hidden="true"
        className="animate-soft-glow pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-emerald-400/14 blur-3xl"
      />
      <EnergySparks
        sparks={[
          {
            left: "86%",
            top: "18%",
            size: 2,
            delay: "0.2s",
            duration: "5.6s",
          },
          {
            left: "10%",
            top: "72%",
            size: 2,
            delay: "1.4s",
            duration: "6.4s",
          },
        ]}
      />
      <div className="relative">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${expired ? "border-rose-400/35 bg-rose-500/10 text-rose-300" : "border-emerald-400/35 bg-emerald-500/10 text-emerald-300 shadow-[0_0_22px_-6px_rgba(52,211,153,0.9)]"}`}
            aria-hidden="true"
          >
            {expired ? (
              <TriangleAlert className="h-6 w-6" />
            ) : (
              <AlarmClock className="h-6 w-6" />
            )}
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold tracking-[0.06em] text-sage-bright uppercase sm:text-lg">
              Registration Alert
            </h2>
            <p className="font-mono text-[10px] tracking-[0.18em] text-emerald-300/80 uppercase">
              UDBHAV 2K27
            </p>
          </div>
        </div>

        <>
          <div className="mt-4 flex items-start gap-2.5">
            <CalendarClock
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"
              aria-hidden="true"
            />
            <div>
              <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                Registrations Close
              </p>
              <p className="mt-0.5 text-sm font-semibold text-sage-bright">
                {REGISTRATION_DEADLINE_LABEL}
              </p>
            </div>
          </div>
          {expired ? (
            <p
              role="status"
              className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-200"
            >
              Registrations for UDBHAV 2K27 are now closed.
            </p>
          ) : (
            <div className="mt-3" role="timer" aria-live="off">
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                <CountdownUnit value={days} label="Days" />
                <CountdownUnit value={hours} label="Hrs" />
                <CountdownUnit value={minutes} label="Min" />
                <CountdownUnit value={seconds} label="Sec" />
              </div>
            </div>
          )}
        </>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 1 — Team Details                                               */
/* ------------------------------------------------------------------ */

function StepTeam({
  state,
  errors,
  teamId,
  onName,
  onSize,
  onRetryTeamId,
  captchaRound,
  onHuman,
}: {
  state: WizardState;
  errors: ErrorMap;
  teamId: TeamIdState;
  onName: (v: string) => void;
  onSize: (v: TeamSize) => void;
  /** Null while the human check has to be done first. */
  onRetryTeamId: (() => void) | null;
  captchaRound: number;
  onHuman: (token: string | null) => void;
}) {
  return (
    <div className="space-y-5">
      <StepHeading
        title="Team Details"
        subtitle="Choose your team name and size."
      />
      <TextField
        id="teamName"
        label="Team Name"
        value={state.teamName}
        onChange={onName}
        error={errors.teamName}
        placeholder="Enter a unique team name"
        maxLength={60}
        required
      />
      <FieldShell label="Team Size" error={errors.teamSize} required>
        <RadioGroup
          label=""
          value={String(state.teamSize)}
          onChange={(v) => onSize(Number(v) as TeamSize)}
          options={TEAM_SIZES.map((s) => ({
            value: String(s),
            label: `${s} Avengers`,
          }))}
          hideLabel
        />
      </FieldShell>

      {/* Team ID — generated automatically as soon as the team details exist */}
      <div
        className="relative overflow-hidden rounded-2xl border border-emerald-400/30 bg-[#052419]/70 p-4 sm:p-5"
        aria-live="polite"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/10 text-emerald-300 shadow-[0_0_20px_-6px_rgba(52,211,153,0.9)]"
              aria-hidden="true"
            >
              <Fingerprint className="h-6 w-6" />
            </span>
            <div>
              <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                Your Team ID
              </p>
              <p
                className="mt-0.5 font-mono text-xl font-bold tracking-wide text-emerald-100"
                data-testid="team-id-value"
              >
                {teamId.teamId ?? (teamId.loading ? "Generating…" : "—")}
              </p>
            </div>
          </div>
          {teamId.loading ? (
            <DoomSealLoader size={42} label="Generating Team ID" />
          ) : teamId.teamId ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-200">
              <Check className="h-4 w-4" aria-hidden="true" />
              Reserved
            </span>
          ) : null}
        </div>
        {teamId.error ? (
          <div className="relative mt-3 flex flex-wrap items-center justify-between gap-3">
            <p role="alert" className="text-xs font-medium text-rose-300">
              {teamId.error}
            </p>
            {onRetryTeamId ? (
              <button
                type="button"
                onClick={onRetryTeamId}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Team ID
              </button>
            ) : null}
          </div>
        ) : teamId.teamId ? (
          <p className="relative mt-3 text-xs leading-relaxed text-sage-muted">
            Keep this ID safe. It stays the same through every step and is saved
            with your registration.
          </p>
        ) : null}
        {teamId.teamId ? null : (
          <HumanCheck key={captchaRound} onToken={onHuman} />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 2 — Team Leader                                                */
/* ------------------------------------------------------------------ */

function StepLeader({
  state,
  errors,
  yearOptions,
  onChange,
}: {
  state: WizardState;
  errors: ErrorMap;
  yearOptions: readonly string[];
  onChange: (u: Partial<MemberInput>) => void;
}) {
  return (
    <div className="space-y-5">
      <StepHeading
        title="Team Leader Details"
        subtitle="The team leader is the primary contact for UDBHAV 2K27."
      />
      <MemberFormSection
        member={state.members[0]!}
        errors={errors}
        yearOptions={yearOptions}
        onChange={onChange}
        isLeader
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 3 — Team Members                                               */
/* ------------------------------------------------------------------ */

function StepMembers({
  state,
  errors,
  yearOptions,
  onChange,
}: {
  state: WizardState;
  errors: ErrorMap;
  yearOptions: readonly string[];
  onChange: (memberNumber: number, u: Partial<MemberInput>) => void;
}) {
  const others = state.members.slice(1);
  return (
    <div className="space-y-5">
      <StepHeading
        title="Avenger Details"
        subtitle="Add details for every remaining Avenger of your team."
      />
      {others.map((m) => (
        <MemberFormSection
          key={m.memberNumber}
          member={m}
          errors={errors}
          yearOptions={yearOptions}
          onChange={(u) => onChange(m.memberNumber, u)}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 4 — Domain & Problem Statement                                 */
/* ------------------------------------------------------------------ */

function StepDomain({
  state,
  errors,
  isFirstYear,
  domainProblemStatements,
  onDomain,
  onProblem,
}: {
  state: WizardState;
  errors: ErrorMap;
  isFirstYear: boolean;
  domainProblemStatements: readonly { id: string; title: string }[];
  onDomain: (v: string) => void;
  onProblem: (v: string) => void;
}) {
  const selectedPs = state.problemStatementId
    ? findProblemStatement(state.problemStatementId)
    : undefined;
  return (
    <div className="space-y-5">
      <StepHeading
        title="Domain & Problem Statement"
        subtitle="Pick one of the five domains, then a problem statement."
      />

      <FieldShell label="Domain" error={errors.domainId} hideLabel required>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {EVENT_DOMAINS.map((d) => {
            const active = state.domainId === d.id;
            const locked = d.id === FIRST_YEAR_DOMAIN_ID && !isFirstYear;
            const Icon = d.icon;
            return (
              <button
                key={d.id}
                type="button"
                disabled={locked}
                onClick={() => onDomain(d.id)}
                aria-pressed={active}
                className={`domain-scope flex items-center gap-3 rounded-xl border p-3 text-left transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
                  active
                    ? "domain-chip-strong border-emerald-400/70"
                    : "border-emerald-400/15 bg-[#052419]/60 hover:border-emerald-400/40"
                }`}
                style={
                  {
                    "--d-primary": d.theme.primary,
                    "--d-rgb": d.theme.rgb,
                  } as CSSProperties
                }
              >
                <span className="domain-icon-box flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-sage-bright">
                    {d.name}
                  </span>
                  <span className="block text-xs text-sage-muted">
                    {locked
                      ? "For teams with a 1st Year leader"
                      : `${d.problemStatements.length} problem statements`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </FieldShell>

      <FieldShell
        label="Problem Statement"
        htmlFor="problemStatementId"
        error={errors.problemStatementId}
        required
      >
        <div className="relative">
          <select
            id="problemStatementId"
            name="problemStatementId"
            value={state.problemStatementId}
            disabled={!state.domainId}
            onChange={(e) => onProblem(e.target.value)}
            aria-invalid={Boolean(errors.problemStatementId)}
            className={`w-full rounded-xl border bg-[#052419]/80 px-4 py-3 text-sm text-sage-bright transition-colors duration-200 focus:ring-2 focus:ring-emerald-400/50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
              errors.problemStatementId
                ? "border-rose-400/50"
                : "border-emerald-400/18 hover:border-emerald-400/35 focus:border-emerald-400/60"
            }`}
          >
            <option value="" disabled>
              {state.domainId
                ? "Select a Problem Statement"
                : "Select a domain first"}
            </option>
            {domainProblemStatements.map((ps) => (
              <option
                key={ps.id}
                value={ps.id}
                className="bg-[#052419] text-sage-bright"
              >
                {ps.id} — {ps.title}
              </option>
            ))}
          </select>
        </div>
      </FieldShell>

      {selectedPs ? (
        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-950/25 p-4">
          <p className="font-mono text-[11px] tracking-wide text-emerald-300">
            {selectedPs.id}
          </p>
          <p className="mt-1 text-sm font-medium text-sage-bright">
            {selectedPs.title}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 5 — Payment                                                    */
/* ------------------------------------------------------------------ */

function StepPayment({
  state,
  errors,
  fee,
  instructions,
  teamId,
  whatsappUrl,
  onTransactionId,
  onFile,
}: {
  state: WizardState;
  errors: ErrorMap;
  fee: number;
  instructions: string | null;
  teamId: string | null;
  whatsappUrl: string | null;
  onTransactionId: (v: string) => void;
  onFile: (f: File | null) => void;
}) {
  return (
    <div className="space-y-5">
      <StepHeading
        title="Payment"
        subtitle="Pay the Round 1 fee, then upload the screenshot and transaction ID."
      />

      <div className="relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-[linear-gradient(150deg,rgba(6,32,22,0.85)_0%,rgba(2,12,8,0.9)_100%)] p-5 sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent"
        />
        <span
          aria-hidden="true"
          className="animate-soft-glow pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-emerald-400/12 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          {/* Summary */}
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <p className="font-mono text-[10px] tracking-[0.16em] text-sage-dim uppercase">
                Registration Summary
              </p>
              <p className="mt-1 font-display text-lg font-semibold text-sage-bright">
                {state.teamName.trim() || "—"}
              </p>
              <p className="font-mono text-xs text-emerald-300">
                {teamId ?? "Team ID generated on step 1"}
              </p>
            </div>
            <dl className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 sm:block">
                <dt className="text-xs text-sage-dim">Number of Avengers</dt>
                <dd className="font-medium text-sage-bright">
                  {state.teamSize}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 sm:block">
                <dt className="text-xs text-sage-dim">Fee per Avenger</dt>
                <dd className="font-medium text-sage-bright">
                  {formatInr(FEE_PER_MEMBER)}
                </dd>
              </div>
            </dl>
          </div>

          {/* QR + prominent amount */}
          <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-3">
            <PaymentQr />
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/12 px-4 py-3 text-center shadow-[0_0_28px_-8px_rgba(16,185,129,0.9)] sm:w-full sm:px-5">
              <p className="font-mono text-[10px] tracking-[0.16em] text-emerald-200/90 uppercase">
                Total Amount
              </p>
              <p
                className="font-display text-3xl leading-tight font-bold text-emerald-100 tabular-nums"
                data-testid="payment-total"
              >
                {formatInr(fee)}
              </p>
              <p className="text-[11px] text-sage-muted">
                {state.teamSize} × {formatInr(FEE_PER_MEMBER)}
              </p>
            </div>
          </div>
        </div>
        {instructions ? (
          <p className="relative mt-5 border-t border-emerald-400/10 pt-4 text-sm leading-relaxed whitespace-pre-line text-sage-muted">
            {instructions}
          </p>
        ) : (
          <p className="relative mt-5 border-t border-emerald-400/10 pt-4 text-xs text-sage-dim">
            Scan the QR code and pay the exact total amount shown.
          </p>
        )}
      </div>

      <TextField
        id="transactionId"
        label="Transaction ID / UTR Number"
        value={state.transactionId}
        onChange={onTransactionId}
        error={errors.transactionId}
        hint={TRANSACTION_ID_HINT}
        placeholder="Enter the UTR of your payment"
        required
      />

      <ScreenshotField
        file={state.screenshot}
        error={errors.screenshot}
        onFile={onFile}
      />

      {/* Join UDBHAV 2K27 WhatsApp Group — shown once the payment details are
          entered (directly after the payment section) */}
      <div
        className="relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-[linear-gradient(150deg,rgba(6,32,22,0.85)_0%,rgba(2,12,8,0.9)_100%)] p-5 sm:p-6"
        data-testid="whatsapp-card"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent"
        />
        <div className="relative flex items-start gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/10 text-emerald-300 shadow-[0_0_20px_-6px_rgba(52,211,153,0.9)]"
            aria-hidden="true"
          >
            <MessageCircle className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold tracking-[0.04em] text-sage-bright uppercase sm:text-lg">
              Join UDBHAV 2K27 WhatsApp Group
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-sage-muted">
              After your payment is verified, join the official group for event
              updates and announcements.
            </p>
          </div>
        </div>
        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer noopener"
            data-testid="whatsapp-join-payment"
            className="cta-energy relative mt-4 inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-3 text-sm font-bold tracking-[0.06em] text-emerald-950 uppercase shadow-[0_0_28px_-6px_rgba(16,185,129,0.9)] transition-all duration-200 hover:shadow-[0_0_36px_-4px_rgba(52,211,153,1)] active:scale-[0.98]"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            Join UDBHAV 2K27 WhatsApp Group
          </a>
        ) : (
          <div className="relative mt-4 rounded-full border border-emerald-400/20 bg-emerald-950/30 px-6 py-3 text-center text-xs text-sage-dim">
            WhatsApp group link will be shared by the organisers.
          </div>
        )}
      </div>

      <p className="rounded-xl border border-emerald-400/15 bg-emerald-950/25 px-4 py-3 text-xs leading-relaxed text-sage-muted">
        Uploading a screenshot does not confirm your registration. Your payment
        is reviewed by the organisers and your registration is confirmed only
        after payment approval.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 6 — Final Review                                               */
/* ------------------------------------------------------------------ */

const PAYMENT_STATUS_STYLES: Record<
  PaymentStatus,
  { badge: string; icon: typeof Clock3; tone: string }
> = {
  pending: {
    badge: "border-emerald-400/35 bg-emerald-500/10 text-emerald-200",
    icon: Clock3,
    tone: "text-emerald-200",
  },
  under_review: {
    badge: "border-emerald-400/40 bg-emerald-500/12 text-emerald-100",
    icon: Hourglass,
    tone: "text-emerald-100",
  },
  correction_requested: {
    badge: "border-amber-400/50 bg-amber-500/12 text-amber-200",
    icon: Hourglass,
    tone: "text-amber-200",
  },
  approved: {
    badge: "border-emerald-300/70 bg-emerald-400/20 text-emerald-50",
    icon: ShieldCheck,
    tone: "text-emerald-50",
  },
  rejected: {
    badge: "border-rose-400/50 bg-rose-500/12 text-rose-200",
    icon: XCircle,
    tone: "text-rose-200",
  },
};

function StepReview({
  state,
  fee,
  teamId,
  submitted,
  submitting,
  submitErrors,
  onSubmit,
  onEdit,
  onRefreshStatus,
  whatsappUrl,
  onCopyTeamId,
  copiedTeamId,
}: {
  state: WizardState;
  fee: number;
  teamId: string | null;
  submitted: SubmittedStatus | null;
  submitting: boolean;
  submitErrors: string[];
  onSubmit: () => void;
  onEdit: (step: number) => void;
  onRefreshStatus: () => void;
  whatsappUrl: string | null;
  onCopyTeamId: (value: string) => void;
  copiedTeamId: boolean;
}) {
  const domain = findDomain(state.domainId);
  const ps = findProblemStatement(state.problemStatementId);
  const isSubmitted = submitted !== null;
  const paymentStatus: PaymentStatus = submitted?.paymentStatus ?? "pending";
  const statusStyle = PAYMENT_STATUS_STYLES[paymentStatus];
  const StatusIcon = statusStyle.icon;
  const isApproved = isSubmitted && paymentStatus === "approved";
  // Both let the team send the payment details again on the payment page.
  const isRejected =
    isSubmitted &&
    (paymentStatus === "rejected" || paymentStatus === "correction_requested");
  const isAwaitingReview = isSubmitted && !isApproved && !isRejected;
  // After a reload only the team itself is known here, not the whole form.
  const hasDetails = state.transactionId !== "";

  return (
    <div className="space-y-6">
      <StepHeading
        title="Final Review"
        subtitle={
          isSubmitted
            ? "Your registration has been submitted. Payment status updates automatically."
            : "Check your details before confirming your registration."
        }
      />

      {/* Submitted banner with live payment status */}
      {submitted ? (
        <div
          className={`relative overflow-hidden rounded-2xl border p-5 ${
            isApproved
              ? "border-emerald-300/60 bg-emerald-400/12"
              : isRejected
                ? "border-rose-400/45 bg-rose-500/10"
                : "border-emerald-400/40 bg-emerald-500/10"
          }`}
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sage-bright">
              {isApproved ? (
                <BadgeCheck
                  className="h-6 w-6 text-emerald-200"
                  aria-hidden="true"
                />
              ) : isRejected ? (
                <XCircle className="h-6 w-6 text-rose-200" aria-hidden="true" />
              ) : (
                <ShieldCheck
                  className="h-6 w-6 text-emerald-200"
                  aria-hidden="true"
                />
              )}
              <p className="font-display text-base font-semibold">
                {isApproved
                  ? "Payment Approved — Registration Confirmed"
                  : isRejected
                    ? `Payment ${PAYMENT_STATUS_LABELS[paymentStatus]}`
                    : "Registration Submitted"}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle.badge}`}
              data-testid="payment-status-badge"
            >
              <StatusIcon className="h-4 w-4" aria-hidden="true" />
              Payment: {PAYMENT_STATUS_LABELS[paymentStatus]}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="font-mono text-lg font-bold tracking-wide text-emerald-100">
              Team ID: {submitted.teamId}
            </p>
            <button
              type="button"
              onClick={() => onCopyTeamId(submitted.teamId)}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 px-3 py-1 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
            >
              {copiedTeamId ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
          </div>

          {isApproved ? (
            <p className="mt-2 text-sm leading-relaxed text-sage-muted">
              Your payment has been verified and your team is confirmed for
              UDBHAV 2K27.
            </p>
          ) : isRejected ? (
            <p className="mt-2 text-sm leading-relaxed text-rose-200/90">
              {submitted.rejectionReason
                ? `Reason: ${submitted.rejectionReason}. `
                : ""}
              <a
                href={ROUTES.ROUND_2}
                className="font-semibold text-white underline underline-offset-4"
              >
                Submit your payment details again
              </a>{" "}
              with your Team ID and leader email.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p className="text-sm leading-relaxed text-sage-muted">
                Payment is awaiting verification by the organisers. Your
                registration is confirmed only after payment approval.
              </p>
              <button
                type="button"
                onClick={onRefreshStatus}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 px-3 py-1 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Refresh status
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* Team summary */}
      <ReviewBlock
        title="Team"
        onEdit={isSubmitted ? undefined : () => onEdit(1)}
      >
        <ReviewRow label="Team Name" value={state.teamName} />
        <ReviewRow label="Team Size" value={`${state.teamSize} Avengers`} />
        <ReviewRow label="Team ID" value={teamId ?? "—"} />
      </ReviewBlock>

      {/* Members — mobile numbers ONLY ever shown for AVENGER-1 */}
      {(isSubmitted && !hasDetails ? [] : state.members).map((m) => (
        <ReviewBlock
          key={m.memberNumber}
          title={
            m.memberNumber === 1
              ? memberHeading(1, m.fullName)
              : memberHeading(m.memberNumber)
          }
          onEdit={
            isSubmitted ? undefined : () => onEdit(m.memberNumber === 1 ? 2 : 3)
          }
        >
          <ReviewRow label="Full Name" value={m.fullName} />
          <ReviewRow label="Year of Study" value={m.yearOfStudy} />
          <ReviewRow label="Branch" value={m.branch} />
          <ReviewRow label="Registration Number" value={m.registrationNumber} />
          <ReviewRow label="Email" value={m.email} />
          <ReviewRow
            label="College"
            value={m.collegeType === "Other" ? m.collegeName : m.collegeType}
          />
          {m.memberNumber === 1 ? (
            <>
              <ReviewRow
                label="WhatsApp Mobile"
                value={m.whatsappMobileNumber ?? ""}
              />
              <ReviewRow
                label="Alternate Mobile"
                value={m.alternateMobileNumber ?? ""}
              />
            </>
          ) : null}
        </ReviewBlock>
      ))}

      {/* Domain */}
      {isSubmitted && !hasDetails ? null : (
        <ReviewBlock
          title="Domain & Problem Statement"
          onEdit={isSubmitted ? undefined : () => onEdit(4)}
        >
          <ReviewRow label="Domain" value={domain ? domain.name : "—"} />
          <ReviewRow label="Problem Statement" value={ps?.title ?? "—"} />
          <ReviewRow label="PS ID" value={ps?.id ?? "—"} />
        </ReviewBlock>
      )}

      {/* Payment */}
      <ReviewBlock
        title="Payment"
        onEdit={isSubmitted ? undefined : () => onEdit(5)}
      >
        {hasDetails ? (
          <ReviewRow label="Transaction ID / UTR" value={state.transactionId} />
        ) : null}
        <ReviewRow label="Payment Amount" value={formatInr(fee)} />
        <ReviewRow
          label="Payment Status"
          value={PAYMENT_STATUS_LABELS[paymentStatus]}
        />
        {hasDetails ? (
          <ReviewRow
            label="Screenshot"
            value={state.screenshot ? state.screenshot.name : "—"}
          />
        ) : null}
      </ReviewBlock>

      {!isSubmitted ? (
        <>
          {submitErrors.length > 0 ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-4 text-sm text-rose-200"
            >
              <p className="font-semibold">Could not submit registration</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {submitErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting}
            className="cta-energy inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-3.5 text-sm font-bold tracking-[0.06em] text-emerald-950 uppercase shadow-[0_0_28px_-6px_rgba(16,185,129,0.9)] transition-all duration-200 hover:shadow-[0_0_36px_-4px_rgba(52,211,153,1)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <LoaderCircle
                  className="h-5 w-5 animate-spin"
                  aria-hidden="true"
                />
                Submitting…
              </>
            ) : (
              "Confirm & Submit Registration"
            )}
          </button>
          <p className="text-center text-xs text-sage-dim">
            Payment will be verified by the organisers. Your registration is
            confirmed only after payment approval.
          </p>
        </>
      ) : (
        <div className="space-y-4">
          {isApproved ? (
            <>
              <p className="rounded-2xl border border-emerald-400/25 bg-emerald-950/25 p-5 text-sm leading-relaxed text-sage-muted">
                Your payment is approved. Join the official UDBHAV 2K27 WhatsApp
                group for event updates, schedules and announcements.
              </p>
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  data-testid="whatsapp-join"
                  className="cta-energy inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-3.5 text-sm font-bold tracking-[0.06em] text-emerald-950 uppercase shadow-[0_0_28px_-6px_rgba(16,185,129,0.9)] transition-all duration-200 hover:shadow-[0_0_36px_-4px_rgba(52,211,153,1)] active:scale-[0.98]"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  Join UDBHAV 2K27 WhatsApp Group
                </a>
              ) : (
                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/30 px-6 py-4 text-center text-sm text-sage-muted">
                  The WhatsApp group invitation link will be shared by the
                  organisers shortly.
                </div>
              )}
            </>
          ) : isRejected ? (
            <p className="rounded-2xl border border-rose-400/25 bg-rose-500/8 p-5 text-sm leading-relaxed text-sage-muted">
              Your payment was not approved. The WhatsApp group invite is only
              shared after payment approval. Please contact the UDBHAV 2K27 team
              at{" "}
              <a
                href={`mailto:${siteConfig.contact.email}`}
                className="font-medium text-emerald-300 underline-offset-4 hover:underline"
              >
                {siteConfig.contact.email}
              </a>
              .
            </p>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-emerald-400/20 bg-emerald-950/25 p-5 text-sm leading-relaxed text-sage-muted">
                Keep your{" "}
                <span className="font-semibold text-sage-bright">Team ID</span>{" "}
                safe — you will need it for all correspondence with the UDBHAV
                2K27 team. The WhatsApp group invitation unlocks once your
                payment is approved.
              </div>
              {isAwaitingReview ? (
                <div className="flex items-center justify-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-950/30 px-6 py-3 text-xs text-sage-dim">
                  <Hourglass className="h-4 w-4" aria-hidden="true" />
                  Payment is{" "}
                  {PAYMENT_STATUS_LABELS[paymentStatus].toLowerCase()} — not yet
                  approved.
                </div>
              ) : null}
            </div>
          )}

          {isSubmitted ? (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                to={ROUTES.HOME}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/40 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
              >
                Back to Home
              </Link>
              <button
                type="button"
                onClick={() => {
                  writeSubmission(null);
                  window.location.reload();
                }}
                className="px-2 py-2.5 text-sm text-sage-bright underline underline-offset-4 hover:text-white"
              >
                Register another team
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function StepHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h2 className="font-display text-xl font-semibold tracking-tight text-sage-bright sm:text-2xl">
        {title}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-sage-muted">
        {subtitle}
      </p>
    </div>
  );
}

function ReviewBlock({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-emerald-400/14 bg-[#052419]/55 p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-semibold tracking-wide text-emerald-200 uppercase">
          {title}
        </h3>
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className="rounded-full border border-emerald-400/30 px-3 py-1 text-xs font-medium text-emerald-300 transition-colors hover:border-emerald-400/60 hover:text-white"
          >
            Edit
          </button>
        ) : null}
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
        {children}
      </dl>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[10px] tracking-[0.12em] text-sage-dim uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm break-words text-sage-bright">
        {value && value.trim() !== "" ? value : "—"}
      </dd>
    </div>
  );
}
