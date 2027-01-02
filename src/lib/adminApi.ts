import { FunctionsFetchError, isAuthApiError } from "@supabase/supabase-js";
import type { PolicySection } from "@/data/privacyPolicy";
import type { WhatsAppUrls } from "@/lib/registration/data";
import { buildXlsx } from "@/lib/xlsx";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { TaskPriority, TeamTaskStatus } from "@/lib/taskBoard";

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; errors: string[] };

/** The server no longer accepts this sign-in (it was ended elsewhere). */
const signInRefused = (error: unknown) =>
  (error as { context?: Response } | null)?.context?.status === 401;

export async function invoke<T>(
  fn: string,
  body: Record<string, unknown>,
): Promise<ApiResult<T>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      errors: [
        import.meta.env.DEV
          ? "Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart the dev server."
          : "This service is not available right now. Please check back soon.",
      ],
    };
  }
  try {
    let res = await supabase.functions.invoke(fn, { body });
    if (signInRefused(res.error)) {
      const renewed = await supabase.auth.refreshSession();
      if (renewed.data.session)
        res = await supabase.functions.invoke(fn, { body });
      else if (
        isAuthApiError(renewed.error) &&
        (renewed.error.status ?? 500) < 429
      )
        // Its session is gone: clear it here, so the page asks to sign in. Not
        // for a network problem or a rate limit, which pass.
        await supabase.auth.signOut({ scope: "local" });
    }
    const { data, error } = res;
    if (error) {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === "function") {
        try {
          const parsed = (await ctx.json()) as {
            error?: string;
            details?: unknown;
          };
          const details = Array.isArray(parsed.details)
            ? (parsed.details as string[])
            : parsed.error
              ? [parsed.error]
              : [];
          if (details.length) return { ok: false, errors: details };
        } catch {
          // ignore
        }
      }
      return {
        ok: false,
        errors: [
          error instanceof FunctionsFetchError
            ? "Could not reach the server. Check your internet connection and try again."
            : error.message || "Request failed.",
        ],
      };
    }
    const payload = data as { ok?: boolean; error?: string; details?: unknown };
    if (payload && payload.ok === false) {
      const details = Array.isArray(payload.details)
        ? (payload.details as string[])
        : [payload.error ?? "Request failed."];
      return { ok: false, errors: details };
    }
    return { ok: true, data: data as T };
  } catch (err) {
    return {
      ok: false,
      errors: [err instanceof Error ? err.message : "Network error."],
    };
  }
}

/* ------------------------------------------------------------------ */
/* Shared types                                                        */
/* ------------------------------------------------------------------ */

/** Registration lifecycle, worked out on the server from the stored statuses. */
export type Stage =
  | "INCOMPLETE"
  | "PENDING_PAYMENT"
  | "PAYMENT_SUBMITTED"
  | "UNDER_VERIFICATION"
  | "PAYMENT_VERIFIED"
  | "PAYMENT_REJECTED"
  | "CORRECTION_REQUIRED"
  | "CONFIRMED";

/** Dashboard numbers; the counting rules are in _shared/metrics.ts. */
export interface AdminMetrics {
  registration: {
    started: number;
    complete: number;
    incomplete: number;
    confirmed: number;
    confirmedParticipants: number;
    averageTeamSize: number | null;
    stages: Record<Stage, number>;
  };
  payments: {
    submitted: number;
    pendingVerification: number;
    /** Opened by a reviewer, not decided. Part of pendingVerification. */
    underReview: number;
    correctionRequested: number;
    verified: number;
    rejected: number;
    round1Revenue: number;
    round2Revenue: number;
    verifiedRevenue: number;
    unverifiedAmount: number;
    rejectedAmount: number;
  };
  emails: { sent: number; failed: number };
  evaluation: {
    received: number;
    pending: number;
    completed: number;
    recommended: number;
    shortlisted: number;
  };
}

export interface AnalyticsFilters {
  from?: string;
  to?: string;
  round?: 1 | 2;
  domain?: string;
  paymentStatus?: string;
  stage?: string;
  /** Email of the reviewer. */
  verifier?: string;
}
export interface DomainProgress {
  domainId: string;
  teams: number;
  confirmed: number;
  participants: number;
  pptReceived: number;
  pptPending: number;
  notStarted: number;
  inReview: number;
  completed: number;
  recommended: number;
  shortlisted: number;
}
/** What a Lab Lead / Tech Lead receives: no payment figures. */
export interface LeadAnalyticsData {
  totals: {
    started: number;
    submitted: number;
    confirmed: number;
    unconfirmed: number;
    participants: number;
  };
  registrationTrend: { date: string; submitted: number; confirmed: number }[];
  domains: DomainProgress[];
  problemStatements: { psId: string; teams: number }[];
  teamSizes: { size: number; teams: number }[];
}
export interface AdminAnalyticsData extends LeadAnalyticsData {
  rounds: { round: number; teams: number; confirmed: number }[];
  funnel: { label: string; count: number }[];
  incomplete: { label: string; count: number }[];
  deadline: { at: string; daysLeft: number; submittedLast7Days: number };
  revenueTrend: { date: string; round1: number; round2: number }[];
  revenue: { round1: number; round2: number };
  verificationTrend: {
    date: string;
    approved: number;
    rejected: number;
    correction_requested: number;
  }[];
  ageing: { label: string; count: number; amount: number }[];
  rejectionReasons: { reason: string; count: number }[];
  turnaround: {
    decisions: number;
    medianHours: number | null;
    averageHours: number | null;
  };
  paymentComparison: { label: string; count: number; amount: number }[];
  successRatio: number | null;
  reviewerActivity: {
    email: string;
    open: number;
    approved: number;
    rejected: number;
    corrections: number;
  }[];
  emailTrend: { date: string; sent: number; failed: number }[];
  leadActivity: { email: string; actions: number; last: string }[];
  incidentTrend: { date: string; error: number; warning: number }[];
}

export interface AdminTeamRow {
  id: string;
  team_id: string;
  team_name: string;
  team_size: number;
  domain_id: string;
  problem_statement_id: string;
  registration_status: string;
  /** Set when the team is shortlisted for Round 2. */
  shortlisted_at: string | null;
  created_at: string;
  /** Every member of the chosen team size is registered. */
  complete: boolean;
  stage: Stage;
}

export interface AdminMemberRow {
  id: string;
  team_id: string;
  member_number: number;
  full_name: string;
  year_of_study: string;
  branch: string;
  registration_number: string;
  email: string;
  college_type: string;
  college_name: string | null;
  whatsapp_mobile_number: string | null;
  alternate_mobile_number: string | null;
}

export interface AdminPaymentRow {
  id: string;
  team_id: string;
  round: 1 | 2;
  transaction_id: string;
  screenshot_path: string | null;
  amount: number | null;
  payment_status: string;
  rejection_reason: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  verification_started_at: string | null;
  received_amount: number | null;
  received_on: string | null;
  created_at: string;
  /** Checks that did not pass. */
  warnings: PaymentCheck[];
}

export interface PaymentCheck {
  id: string;
  label: string;
  status: "pass" | "warning" | "fail";
  detail: string;
}

export type EvaluationStatus = "not_started" | "in_review" | "completed";
export interface SubmissionRow {
  team_id: string;
  file_name: string | null;
  file_size: number | null;
  external_url: string | null;
  submitted_at: string;
  recorded_by_email: string | null;
  evaluation_status: EvaluationStatus;
  score: number | null;
  recommended: boolean | null;
  evaluation_notes: string | null;
  evaluated_by_email: string | null;
  evaluated_at: string | null;
}

export interface AdminData {
  teams: AdminTeamRow[];
  members: AdminMemberRow[];
  payments: AdminPaymentRow[];
  submissions: SubmissionRow[];
}

/** Whether the team was emailed about the payment's current decision. */
export interface EmailState {
  status: "not_due" | "not_sent" | "sending" | "sent" | "failed";
  type: EmailType | null;
  sentAt: string | null;
  sentBy: string | null;
  recipient: string | null;
  error: string | null;
  count: number;
}

interface ReviewerColumns {
  has_screenshot: boolean;
  verification_started_email: string | null;
  reviewed_by_email: string | null;
  reviewed_by_role: string | null;
}
export interface QueueRow
  extends
    Omit<AdminPaymentRow, "screenshot_path" | "submitted_at">,
    ReviewerColumns {
  submitted_at: string;
  /** The team corrected this payment after a reviewer sent it back. */
  resubmitted_at: string | null;
  team_code: string | null;
  team_name: string | null;
  leader_name: string | null;
  leader_email: string | null;
  member_count: number;
  expected_amount: number;
  email: EmailState;
}

/** What a decision answers. `email` is null when none is sent by itself. */
export interface DecisionResult {
  paymentStatus: string;
  registrationStatus: string;
  email: { sentTo: string | null; error: string | null } | null;
}

export interface PaymentEmail {
  type: EmailType;
  recipient: string;
  recipientName: string;
  subject: string;
  html: string;
}

export interface VerifierRow {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  revoked_at: string | null;
  invited_at: string | null;
  accepted_at: string | null;
  last_login_at: string | null;
  created_at: string;
  stats: {
    underReview: number;
    verified: number;
    rejected: number;
    corrections: number;
    emailsSent: number;
    lastActivity: string | null;
  };
}

export interface PaymentDetails {
  payment: Omit<AdminPaymentRow, "warnings" | "screenshot_path"> &
    ReviewerColumns & {
      receipt_confirmed_at: string | null;
      resubmitted_at: string | null;
    };
  team: AdminTeamRow & {
    member_count: number;
    leader?: { full_name: string; email: string; phone: string | null };
  };
  members: Pick<
    AdminMemberRow,
    | "member_number"
    | "full_name"
    | "year_of_study"
    | "branch"
    | "college_type"
    | "college_name"
  >[];
  email: EmailState;
  expectedAmount: number;
  checks: PaymentCheck[];
  reasonCodes: string[];
  history: AuditEntry[];
}

export interface TeamDetailsData {
  team: AdminTeamRow & { first_year_team: boolean };
  /** Leads receive members without contact details. */
  members: (Omit<
    AdminMemberRow,
    | "id"
    | "team_id"
    | "registration_number"
    | "email"
    | "whatsapp_mobile_number"
    | "alternate_mobile_number"
  > &
    Partial<AdminMemberRow>)[];
  payments: Omit<AdminPaymentRow, "warnings">[];
  submission: SubmissionRow | null;
  timeline: AuditEntry[];
}

export type Health = "healthy" | "warning" | "failed";
export interface OperationsData {
  checkedAt: string;
  services: ServiceCheck[];
  functions: ServiceCheck[];
  errors24h: number;
  eventsAvailable: boolean;
  events: {
    id: string;
    source: string;
    level: "warning" | "error";
    message: string;
    status_code: number | null;
    created_at: string;
  }[];
  storage: { bucket: string; files: number; bytes: number }[];
  email: Record<"pending" | "sending" | "sent" | "failed", number | null>;
  emailFailures: {
    id: string;
    email_type: string;
    team_code: string | null;
    last_error: string | null;
    updated_at: string;
  }[];
  certificates: Record<
    "pending" | "generated" | "failed" | "emailed" | "emailFailed",
    number | null
  >;
  ppt: { received: number | null; uploaded: number | null };
}
export interface ServiceCheck {
  id: string;
  label: string;
  status: Health;
  detail: string;
  latencyMs?: number;
}

export type ReportCell = string | number | null;

/** One round's payments, keyed by team. */
export function paymentsByTeam(
  payments: readonly AdminPaymentRow[],
  round: 1 | 2,
): Map<string, AdminPaymentRow> {
  return new Map(
    payments.filter((p) => p.round === round).map((p) => [p.team_id, p]),
  );
}

/** A Lab Lead / Tech Lead account (stored in the lab_tech_leads table). */
export interface CoordinatorRow {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  /** Domains whose teams this lead may view and evaluate. */
  assigned_domains: string[];
  created_at: string;
  last_login_at: string | null;
  deactivated_at: string | null;
}

export type PptStatus =
  "draft" | "approved" | "published" | "expired" | "deactivated";
export interface PptRow {
  id: string;
  title: string;
  description: string;
  file_path: string;
  file_name: string;
  file_mime: string;
  file_size: number;
  status: PptStatus;
  publish_start: string | null;
  publish_end: string | null;
  approved_at: string | null;
  published_at: string | null;
  deactivated_at: string | null;
  created_at: string;
  updated_at: string;
  publiclyActive?: boolean;
}

export type TaskStatus =
  "pending" | "approved" | "rejected" | "published" | "expired" | "withdrawn";
export interface TaskHistoryRow {
  id: string;
  task_id: string;
  event: string;
  actor_email: string | null;
  note: string | null;
  created_at: string;
}
export interface AdminTaskRow {
  id: string;
  task_code: string;
  title: string;
  description: string;
  category: string;
  instructions: string;
  priority: string;
  start_date: string | null;
  end_date: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  status: TaskStatus;
  source: "lab_tech_lead" | "admin";
  lead_id: string | null;
  submitted_by_email: string | null;
  submitted_at: string;
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  lead?: { id: string; full_name: string; email: string } | null;
  history?: TaskHistoryRow[];
}

export interface CoordinatorTaskRow {
  id: string;
  task_code: string;
  title: string;
  description: string;
  category: string;
  instructions: string;
  priority: string;
  start_date: string | null;
  end_date: string | null;
  status: TaskStatus;
  rejection_reason: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  attachment_name: string | null;
  hasAttachment: boolean;
}

export interface FeatureConfig {
  selected_feature: "sample_ppt" | "tasks" | "none";
  fallback_to_other: boolean;
  available: { sample_ppt: boolean; tasks: boolean };
  resolved: "sample_ppt" | "tasks" | "none";
  updated_at: string | null;
}

export interface AuditEntry {
  id: string;
  actor_email: string | null;
  actor_role: string;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  previous_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  created_at: string;
}

export interface CertificateRow {
  id: string;
  certificate_id: string;
  member_id: string;
  team_id: string;
  full_name: string;
  email: string;
  team_name: string;
  team_code: string;
  generation_status: "pending" | "generated" | "failed";
  email_status: "not_sent" | "sending" | "sent" | "failed";
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  generated_at: string | null;
  sent_at: string | null;
  sent_to: string | null;
  last_error: string | null;
  send_attempts: number;
  updated_at: string;
  created_at: string;
}

export interface EligibleParticipant {
  member_id: string;
  team_id: string;
  full_name: string;
  email: string;
  team_name: string;
  team_code: string;
  member_number: number;
  payment_status: string | null;
  registration_status: string;
  certificate: CertificateRow | null;
}

/* ------------------------------------------------------------------ */
/* Admin API                                                           */
/* ------------------------------------------------------------------ */

/** Team details and PPT evaluation: same actions for admins and leads. */
export interface EvaluationApi {
  teamDetails: (teamId: string) => Promise<ApiResult<TeamDetailsData>>;
  submissionSave: (payload: {
    teamId: string;
    fileName?: string;
    fileBase64?: string;
    externalUrl?: string;
  }) => Promise<ApiResult<{ submission: SubmissionRow }>>;
  /** `url` is null for a PPT in Google Drive: use submissionFile. */
  submissionUrl: (teamId: string) => Promise<ApiResult<{ url: string | null }>>;
  submissionFile: (teamId: string) => Promise<ApiResult<Blob>>;
  evaluationSave: (payload: {
    teamId: string;
    status: EvaluationStatus;
    score: number | null;
    recommended: boolean | null;
    notes: string;
  }) => Promise<ApiResult<{ submission: SubmissionRow }>>;
}
const evaluationApi = (fn: "admin-api" | "coordinator-api"): EvaluationApi => ({
  teamDetails: (teamId) => invoke(fn, { action: "team_details", teamId }),
  submissionSave: (payload) =>
    invoke(fn, { action: "submission_save", ...payload }),
  submissionUrl: (teamId) => invoke(fn, { action: "submission_url", teamId }),
  submissionFile: (teamId) => invoke(fn, { action: "submission_file", teamId }),
  evaluationSave: (payload) =>
    invoke(fn, { action: "evaluation_save", ...payload }),
});

/** Which optional buttons the home page shows below Register Now. */
export interface HomeButtons {
  samplePpt: boolean;
  taskBoard: boolean;
  pptSubmission: boolean;
}

/* ---------------- PPT Submission Management ---------------- */

export type PptSubmissionStatus =
  "submitted" | "resubmitted" | "not_submitted" | "payment_not_approved";
export interface PptSubmissionRow {
  id: string;
  teamId: string;
  teamName: string;
  domainId: string;
  paymentStatus: "approved" | "pending" | "rejected" | "correction_required";
  status: PptSubmissionStatus;
  submission: {
    fileName: string | null;
    fileSize: number | null;
    submittedAt: string;
    source: "team" | "organiser";
    /** A link an organiser recorded instead of a file. */
    isLink: boolean;
    /** Opens only for Google accounts with access to the organisers' folder. */
    driveUrl: string | null;
    evaluationStatus: EvaluationStatus;
    earlierVersions: number;
  } | null;
}
export interface PptSubmissionSettings {
  visible: boolean;
  open: boolean;
  deadline: string | null;
  resubmission: boolean;
  /** Teams can submit at this moment. */
  accepting: boolean;
  closedReason: string | null;
  drive: { configured: boolean; connected: boolean; folderUrl: string | null };
}
export interface PptSubmissionList {
  settings: PptSubmissionSettings;
  rows: PptSubmissionRow[];
  summary: {
    eligible: number;
    submitted: number;
    eligibleSubmitted: number;
    pending: number;
    notSubmitted: number;
    blocked: number;
    completion: number | null;
    domains: { domainId: string; eligible: number; submitted: number }[];
  };
}
export interface PptVersion {
  id: string;
  version: number;
  file_name: string | null;
  external_url: string | null;
  submitted_at: string;
  replaced_at: string | null;
}

/* ---------------- Hackathon Task Board ---------------- */

export interface TeamTaskTeam {
  id: string;
  team_id: string;
  team_name: string;
  domain_id: string;
}
export interface TeamTaskRow {
  id: string;
  team: TeamTaskTeam;
  title: string;
  description: string;
  work_assigned: string;
  work_completed: string;
  status: TeamTaskStatus;
  priority: TaskPriority;
  /** Never sent to the public board. */
  internal_remarks: string;
  created_by_email: string | null;
  updated_by_email: string | null;
  created_at: string;
  updated_at: string;
}
export interface TeamTaskFields {
  title?: string;
  description?: string;
  workAssigned?: string;
  workCompleted?: string;
  status?: TeamTaskStatus;
  priority?: TaskPriority;
  internalRemarks?: string;
}
export interface TeamTaskApi {
  teamTasksList: () => Promise<
    ApiResult<{ tasks: TeamTaskRow[]; teams: TeamTaskTeam[]; visible: boolean }>
  >;
  /** With `id` it changes only the given fields; otherwise it adds a task. */
  teamTaskSave: (
    payload: TeamTaskFields & { id?: string; teamId?: string },
  ) => Promise<ApiResult<{ task: TeamTaskRow }>>;
  teamTaskDelete: (id: string) => Promise<ApiResult<Record<string, unknown>>>;
  teamTaskHistory: (
    id: string,
  ) => Promise<ApiResult<{ entries: AuditEntry[] }>>;
}
const teamTaskApi = (fn: "admin-api" | "coordinator-api"): TeamTaskApi => ({
  teamTasksList: () => invoke(fn, { action: "team_tasks_list" }),
  teamTaskSave: (payload) =>
    invoke(fn, { action: "team_task_save", ...payload }),
  teamTaskDelete: (id) => invoke(fn, { action: "team_task_delete", id }),
  teamTaskHistory: (id) => invoke(fn, { action: "team_task_history", id }),
});

/** Payment verification, for Admins and Payment Verifiers. */
export const paymentApi = {
  me: () =>
    invoke<{ role: "admin" | "payment_verifier"; fullName: string | null }>(
      "admin-payment",
      { action: "me" },
    ),
  queue: () =>
    invoke<{ payments: QueueRow[] }>("admin-payment", { action: "queue" }),
  activity: (page: number) =>
    invoke<{ entries: AuditEntry[]; total: number; pageSize: number }>(
      "admin-payment",
      { action: "activity", page },
    ),
  emailHistory: (params: { page: number; status?: string; search?: string }) =>
    invoke<{ emails: EmailLogRow[]; total: number; pageSize: number }>(
      "admin-payment",
      { action: "email_history", ...params },
    ),
  emailPreview: (paymentId: string) =>
    invoke<{ state: EmailState; email: PaymentEmail }>("admin-payment", {
      action: "email_preview",
      paymentId,
    }),
  /** Sends one email. The server refuses if the preview is out of date. */
  sendEmail: (paymentId: string, email: PaymentEmail, resend: boolean) =>
    invoke<{ state: EmailState }>("admin-payment", {
      action: "send_email",
      paymentId,
      emailType: email.type,
      recipient: email.recipient,
      resend,
    }),
  /** Admin only: take the decision back. */
  reopen: (paymentId: string, overrideReason: string) =>
    invoke<{ paymentStatus: string }>("admin-payment", {
      action: "reopen",
      paymentId,
      overrideReason,
    }),
  details: (paymentId: string) =>
    invoke<PaymentDetails>("admin-payment", { action: "details", paymentId }),
  screenshotUrl: (paymentId: string) =>
    invoke<{ url: string }>("admin-payment", {
      action: "screenshot_url",
      paymentId,
    }),
  addNote: (paymentId: string, note: string) =>
    invoke<Record<string, unknown>>("admin-payment", {
      action: "add_note",
      paymentId,
      note,
    }),
  /** `overrideReason` (admin only) replaces an existing decision. */
  approve: (
    paymentId: string,
    receivedAmount: number,
    receivedOn: string,
    overrideReason?: string,
  ) =>
    invoke<DecisionResult>("admin-payment", {
      action: "approve",
      paymentId,
      receiptConfirmed: true,
      receivedAmount,
      receivedOn,
      overrideReason,
    }),
  decline: (
    action: "reject" | "request_correction",
    paymentId: string,
    reason: string,
    reasonCode: string,
    overrideReason?: string,
  ) =>
    invoke<DecisionResult>("admin-payment", {
      action,
      paymentId,
      reason,
      reasonCode,
      overrideReason,
    }),
};

export const adminApi = {
  ...evaluationApi("admin-api"),
  ...teamTaskApi("admin-api"),
  round2Settings: () =>
    invoke<Round2Settings>("admin-api", { action: "round2_settings" }),
  saveRound2Settings: (settings: {
    open: boolean;
    upiId: string;
    upiName: string;
  }) =>
    invoke<Round2Settings>("admin-api", {
      action: "round2_settings_save",
      ...settings,
    }),
  correctionPhones: () =>
    invoke<{ phones: string[] }>("admin-api", { action: "correction_phones" }),
  saveCorrectionPhones: (phones: string[]) =>
    invoke<{ phones: string[] }>("admin-api", {
      action: "correction_phones_save",
      phones,
    }),
  /** An empty text takes the link off the website. */
  saveWhatsAppLinks: (links: Record<"captains" | "avengers", string>) =>
    invoke<WhatsAppLinks>("admin-api", {
      action: "whatsapp_links_save",
      ...links,
    }),
  homeButtonVisibility: (button: keyof HomeButtons, visible: boolean) =>
    invoke<HomeButtons>("admin-api", {
      action: "home_button_visibility",
      button,
      visible,
    }),
  pptSubmissions: () =>
    invoke<PptSubmissionList>("admin-api", { action: "ppt_submissions_list" }),
  pptSubmissionSettings: (changes: {
    open?: boolean;
    resubmission?: boolean;
    deadline?: string | null;
  }) =>
    invoke<{ settings: PptSubmissionSettings }>("admin-api", {
      action: "ppt_submission_settings",
      ...changes,
    }),
  pptDriveConnect: () =>
    invoke<{ settings: PptSubmissionSettings }>("admin-api", {
      action: "ppt_drive_connect",
    }),
  pptSubmissionVersions: (teamId: string) =>
    invoke<{ versions: PptVersion[] }>("admin-api", {
      action: "ppt_submission_versions",
      teamId,
    }),
  pptVersionFile: (versionId: string) =>
    invoke<Blob>("admin-api", { action: "ppt_version_file", versionId }),
  /** `version` is the one that was edited; a newer one is not overwritten. */
  publishPrivacyPolicy: (version: number, sections: PolicySection[]) =>
    invoke<PublishedPolicy>("admin-api", {
      action: "privacy_policy_publish",
      version,
      sections,
    }),
  overview: () =>
    invoke<{ metrics: AdminMetrics }>("admin-api", { action: "overview" }),
  analytics: (filters: AnalyticsFilters) =>
    invoke<{ analytics: AdminAnalyticsData }>("admin-api", {
      action: "analytics",
      filters,
    }),
  export: () => invoke<AdminData>("admin-api", { action: "export" }),
  operations: () =>
    invoke<OperationsData>("admin-api", { action: "operations" }),
  report: (type: string, filters: { from?: string; to?: string }) =>
    invoke<{ columns: string[]; rows: ReportCell[][] }>("admin-api", {
      action: "report",
      type,
      filters,
    }),
  /** Record a CSV made in the browser from a filtered table. */
  exportLogged: (name: string, rows: number) =>
    invoke<Record<string, unknown>>("admin-api", {
      action: "export_logged",
      name,
      rows,
    }),
  teamShortlist: (id: string, shortlisted: boolean) =>
    invoke<{ team: Pick<AdminTeamRow, "id" | "team_id" | "shortlisted_at"> }>(
      "admin-api",
      { action: "team_shortlist", id, shortlisted },
    ),

  verifiersList: () =>
    invoke<{ waiting: number; verifiers: VerifierRow[] }>("admin-api", {
      action: "verifiers_list",
    }),
  /** The password is used only when the email has no account yet. */
  verifierAdd: (email: string, fullName: string, password: string) =>
    invoke<{ newAccount: boolean }>("admin-api", {
      action: "verifier_add",
      email,
      fullName,
      password,
    }),
  verifierReset: (id: string, password: string) =>
    invoke<Record<string, unknown>>("admin-api", {
      action: "verifier_reset",
      id,
      password,
    }),
  verifierSetActive: (id: string, isActive: boolean) =>
    invoke<Record<string, unknown>>("admin-api", {
      action: "verifier_update",
      id,
      isActive,
    }),
  verifierRemove: (id: string) =>
    invoke<Record<string, unknown>>("admin-api", {
      action: "verifier_remove",
      id,
    }),
  verifierActivity: (id: string) =>
    invoke<{ entries: AuditEntry[] }>("admin-api", {
      action: "verifier_activity",
      id,
    }),

  coordinatorsList: () =>
    invoke<{ coordinators: CoordinatorRow[] }>("admin-api", {
      action: "coordinators_list",
    }),
  coordinatorCreate: (payload: {
    email: string;
    fullName: string;
    phone?: string;
    password: string;
  }) =>
    invoke<{ coordinator: CoordinatorRow; newAccount: boolean }>("admin-api", {
      action: "coordinator_create",
      ...payload,
    }),
  coordinatorUpdate: (payload: {
    id: string;
    fullName?: string;
    phone?: string;
    isActive?: boolean;
    assignedDomains?: string[];
  }) =>
    invoke<{ coordinator: CoordinatorRow }>("admin-api", {
      action: "coordinator_update",
      ...payload,
    }),
  coordinatorReset: (payload: { id: string; password: string }) =>
    invoke<Record<string, unknown>>("admin-api", {
      action: "coordinator_reset",
      ...payload,
    }),

  pptList: () =>
    invoke<{ items: PptRow[]; now: string }>("admin-api", {
      action: "ppt_list",
    }),
  pptUpload: (payload: {
    title: string;
    description: string;
    fileName: string;
    fileMime: string;
    fileBase64: string;
    publishStart?: string | null;
    publishEnd?: string | null;
  }) =>
    invoke<{ item: PptRow }>("admin-api", { action: "ppt_upload", ...payload }),
  pptUpdate: (payload: Record<string, unknown>) =>
    invoke<{ item: PptRow }>("admin-api", { action: "ppt_update", ...payload }),
  pptDelete: (id: string) =>
    invoke<Record<string, unknown>>("admin-api", { action: "ppt_delete", id }),
  pptDownloadUrl: (id: string) =>
    invoke<{ url: string; fileName: string }>("admin-api", {
      action: "ppt_download_url",
      id,
    }),

  tasksList: () =>
    invoke<{ tasks: AdminTaskRow[] }>("admin-api", { action: "tasks_list" }),
  taskCreate: (payload: Record<string, unknown>) =>
    invoke<{ task: AdminTaskRow }>("admin-api", {
      action: "task_create",
      ...payload,
    }),
  taskUpdate: (payload: Record<string, unknown>) =>
    invoke<{ task: AdminTaskRow }>("admin-api", {
      action: "task_update",
      ...payload,
    }),
  taskReview: (payload: {
    id: string;
    decision: "approve" | "reject";
    reason?: string;
  }) =>
    invoke<{ task: AdminTaskRow }>("admin-api", {
      action: "task_review",
      ...payload,
    }),
  taskDelete: (id: string) =>
    invoke<Record<string, unknown>>("admin-api", { action: "task_delete", id }),
  taskAttachmentUrl: (id: string) =>
    invoke<{ url: string; fileName: string }>("admin-api", {
      action: "task_attachment_url",
      id,
    }),

  featureGet: () =>
    invoke<FeatureConfig>("admin-api", { action: "feature_get" }),
  featureSet: (
    feature: "sample_ppt" | "tasks" | "none",
    fallbackToOther: boolean,
  ) =>
    invoke<FeatureConfig>("admin-api", {
      action: "feature_set",
      feature,
      fallbackToOther,
    }),

  auditList: (params: {
    page: number;
    role?: string;
    search?: string;
    from?: string;
    to?: string;
  }) =>
    invoke<{
      entries: AuditEntry[];
      total: number;
      page: number;
      pageSize: number;
    }>("admin-api", { action: "audit_list", ...params }),
};

/* ------------------------------------------------------------------ */
/* Email Management API                                                */
/* ------------------------------------------------------------------ */

export type EmailType =
  | "registration_confirmation"
  | "payment_approved"
  | "payment_rejected"
  | "payment_correction_requested"
  | "resubmission_notice"
  | "verifier_invitation"
  | "verifier_access_reset"
  | "test";

export type EmailLogStatus = "pending" | "sending" | "sent" | "failed";

export interface EmailLogRow {
  id: string;
  email_type: EmailType;
  team_id: string | null;
  team_code: string | null;
  payment_id: string | null;
  recipient_email: string;
  recipient_name: string | null;
  subject: string;
  status: EmailLogStatus;
  attempts: number;
  last_error: string | null;
  sent_at: string | null;
  sent_by_email: string | null;
  sent_by_role: string | null;
  is_resend: boolean;
  provider_response: string | null;
  created_at: string;
  updated_at: string;
}

export interface EmailStats {
  total: number;
  pending: number;
  sending: number;
  sent: number;
  failed: number;
}

export const emailAdminApi = {
  list: (
    params: {
      status?: string;
      type?: string;
      search?: string;
      page?: number;
      pageSize?: number;
    } = {},
  ) =>
    invoke<{
      smtpConfigured: boolean;
      stats: EmailStats;
      logs: EmailLogRow[];
      total: number;
      page: number;
      pageSize: number;
    }>("email-admin", { action: "list", ...params }),
  retry: (id: string) =>
    invoke<{ status: string; reason?: string; logId: string }>("email-admin", {
      action: "retry",
      id,
    }),
  testSend: (to: string) =>
    invoke<{ status: string; logId: string }>("email-admin", {
      action: "test_send",
      to,
    }),
};

/* ------------------------------------------------------------------ */
/* Certificate API                                                     */
/* ------------------------------------------------------------------ */

export const certificateApi = {
  list: () =>
    invoke<{
      workerConfigured: boolean;
      participants: EligibleParticipant[];
      certificates: CertificateRow[];
    }>("certificate-api", { action: "list" }),
  generate: (memberId: string) =>
    invoke<{ certificate: CertificateRow }>("certificate-api", {
      action: "generate",
      memberId,
    }),
  generateBulk: (memberIds?: string[]) =>
    invoke<{
      total: number;
      remaining: number;
      generated: number;
      failed: number;
      results: {
        memberId: string;
        ok: boolean;
        error?: string;
        certificate?: CertificateRow;
      }[];
    }>("certificate-api", {
      action: "generate_bulk",
      ...(memberIds ? { memberIds } : {}),
    }),
  downloadUrl: (certificateId: string) =>
    invoke<{ url: string; fileName: string }>("certificate-api", {
      action: "download_url",
      certificateId,
    }),
  send: (certificateId: string, force = false) =>
    invoke<{ certificate: CertificateRow; alreadySent: boolean }>(
      "certificate-api",
      { action: "send", certificateId, force },
    ),
  sendBulk: (certificateIds?: string[]) =>
    invoke<{
      total: number;
      remaining: number;
      sent: number;
      failed: number;
      results: {
        certificateId: string;
        certificate_id: string;
        ok: boolean;
        error?: string;
      }[];
    }>("certificate-api", {
      action: "send_bulk",
      ...(certificateIds ? { certificateIds } : {}),
    }),
};

/* ------------------------------------------------------------------ */
/* Lab Lead / Tech Lead API                                            */
/* ------------------------------------------------------------------ */

export interface CoordinatorProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  assigned_domains: string[];
  created_at: string;
}

export interface CoordinatorTeamRow {
  id: string;
  team_id: string;
  team_name: string;
  team_size: number;
  domain_id: string;
  problem_statement_id: string;
  shortlisted_at: string | null;
  complete: boolean;
  stage: Stage;
  submission: SubmissionRow | null;
  created_at: string;
  team_members: {
    member_number: number;
    full_name: string;
    year_of_study: string;
    branch: string;
    college_type: string;
    college_name: string | null;
  }[];
}

export const coordinatorApi = {
  ...evaluationApi("coordinator-api"),
  ...teamTaskApi("coordinator-api"),
  analytics: (filters: AnalyticsFilters) =>
    invoke<{ analytics: LeadAnalyticsData }>("coordinator-api", {
      action: "analytics",
      filters,
    }),
  operations: () =>
    invoke<OperationsData>("coordinator-api", { action: "operations" }),
  me: () =>
    invoke<{
      coordinator: CoordinatorProfile;
      counts: {
        total: number;
        pending: number;
        approved: number;
        rejected: number;
        withdrawn: number;
      };
    }>("coordinator-api", { action: "me" }),
  teamsList: () =>
    invoke<{ teams: CoordinatorTeamRow[] }>("coordinator-api", {
      action: "teams_list",
    }),
  tasksList: () =>
    invoke<{ tasks: CoordinatorTaskRow[] }>("coordinator-api", {
      action: "tasks_list",
    }),
  taskCreate: (payload: Record<string, unknown>) =>
    invoke<{
      task: { id: string; task_code: string; title: string; status: string };
    }>("coordinator-api", { action: "task_create", ...payload }),
  taskUpdate: (payload: Record<string, unknown>) =>
    invoke<{
      task: { id: string; task_code: string; title: string; status: string };
    }>("coordinator-api", { action: "task_update", ...payload }),
  taskWithdraw: (id: string) =>
    invoke<Record<string, unknown>>("coordinator-api", {
      action: "task_withdraw",
      id,
    }),
  attachmentUrl: (id: string) =>
    invoke<{ url: string; fileName: string }>("coordinator-api", {
      action: "attachment_url",
      id,
    }),
};

/* ------------------------------------------------------------------ */
/* Public content API                                                  */
/* ------------------------------------------------------------------ */

export interface PublicPpt {
  id: string;
  title: string;
  description: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  publishStart: string | null;
  publishEnd: string | null;
}
export interface PublicTask {
  id: string;
  taskCode: string;
  title: string;
  description: string;
  category: string;
  instructions: string;
  priority: string;
  startDate: string | null;
  endDate: string | null;
  hasAttachment: boolean;
  attachmentName: string | null;
}

export interface PublicTeamTask {
  id: string;
  teamName: string;
  teamId: string;
  domainId: string;
  title: string;
  description: string;
  workAssigned: string;
  workCompleted: string;
  status: TeamTaskStatus;
  priority: TaskPriority;
  updatedAt: string;
}

/** Save a file that a function sent back. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Version 0 without sections: nothing is published, use the built-in text. */
export interface PublishedPolicy {
  version: number;
  sections: PolicySection[] | null;
  updatedAt: string | null;
}

/** Round 2 payments: the switch and the account they go to. */
export interface Round2Settings {
  open: boolean;
  upiId: string | null;
  upiName: string | null;
}

/** `savedAt` is null until an admin saves the links for the first time. */
export type WhatsAppLinks = WhatsAppUrls & { savedAt: string | null };

export const publicContentApi = {
  round2Status: () =>
    invoke<{ open: boolean }>("public-content", { action: "round2_status" }),
  whatsappLinks: () =>
    invoke<WhatsAppLinks>("public-content", { action: "whatsapp_links" }),
  privacyPolicy: () =>
    invoke<PublishedPolicy>("public-content", { action: "privacy_policy" }),
  homeButtons: () =>
    invoke<HomeButtons>("public-content", { action: "home_buttons" }),
  taskBoard: () =>
    invoke<{ tasks: PublicTeamTask[] }>("public-content", {
      action: "task_board",
    }),
  feature: () =>
    invoke<{
      selected: "sample_ppt" | "tasks" | "none";
      resolved: "sample_ppt" | "tasks" | "none";
      available: { sample_ppt: boolean; tasks: boolean };
    }>("public-content", { action: "feature" }),
  ppt: () =>
    invoke<{ ppt: PublicPpt | null }>("public-content", { action: "ppt" }),
  pptDownload: (id: string) =>
    invoke<Blob>("public-content", {
      action: "ppt_download",
      id,
    }),
  tasks: () =>
    invoke<{ tasks: PublicTask[] }>("public-content", { action: "tasks" }),
  taskAttachmentDownload: (id: string) =>
    invoke<Blob>("public-content", {
      action: "task_attachment_download",
      id,
    }),
};

/* ------------------------------------------------------------------ */
/* File helpers                                                        */
/* ------------------------------------------------------------------ */

export async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** CSV export (Excel-compatible UTF-8 with BOM). */
export function downloadCsv(
  filename: string,
  rows: (string | number | null | undefined)[][],
) {
  const escape = (value: string | number | null | undefined) => {
    let s = value === null || value === undefined ? "" : String(value);
    // Text typed by a visitor must not run as a formula in Excel or Sheets.
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "\uFEFF" + rows.map((r) => r.map(escape).join(",")).join("\r\n");
  saveFile(filename, new Blob([csv], { type: "text/csv;charset=utf-8;" }));
}

export function downloadXlsx(
  filename: string,
  sheetName: string,
  rows: (string | number | null | undefined)[][],
) {
  saveFile(filename, buildXlsx(sheetName, rows));
}

function saveFile(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
