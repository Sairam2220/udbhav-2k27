import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; errors: string[] };

async function invoke<T>(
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
    const { data, error } = await supabase.functions.invoke(fn, { body });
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
      return { ok: false, errors: [error.message || "Request failed."] };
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

export interface AdminOverviewStats {
  totalTeams: number;
  totalParticipants: number;
  pendingPayments: number;
  approvedPayments: number;
  rejectedPayments: number;
  round1Revenue: number;
  round2Revenue: number;
  totalRevenue: number;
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
  created_at: string;
}

/** One round's payments, keyed by team. */
export function paymentsByTeam(
  payments: readonly AdminPaymentRow[],
  round: 1 | 2,
): Map<string, AdminPaymentRow> {
  return new Map(
    payments.filter((p) => p.round === round).map((p) => [p.team_id, p]),
  );
}

export interface DomainAnalyticsRow {
  domainId: string;
  teams: number;
  participants: number;
  approvedTeams: number;
}
export interface PsAnalyticsRow {
  psId: string;
  domainId: string;
  teams: number;
}

export interface CoordinatorRow {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  /** Domains whose teams this coordinator may view. */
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
  source: "coordinator" | "admin";
  coordinator_id: string | null;
  submitted_by_email: string | null;
  submitted_at: string;
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  coordinators?: { id: string; full_name: string; email: string } | null;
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
  details: unknown;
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

export const adminApi = {
  overview: () =>
    invoke<{ stats: AdminOverviewStats }>("admin-api", { action: "overview" }),
  analytics: () =>
    invoke<{
      domainAnalytics: DomainAnalyticsRow[];
      problemStatementAnalytics: PsAnalyticsRow[];
    }>("admin-api", { action: "analytics" }),
  export: () =>
    invoke<{
      teams: AdminTeamRow[];
      members: AdminMemberRow[];
      payments: AdminPaymentRow[];
    }>("admin-api", { action: "export" }),
  teamShortlist: (id: string, shortlisted: boolean) =>
    invoke<{ team: Pick<AdminTeamRow, "id" | "team_id" | "shortlisted_at"> }>(
      "admin-api",
      { action: "team_shortlist", id, shortlisted },
    ),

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
    invoke<{ coordinator: CoordinatorRow }>("admin-api", {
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

  auditList: () =>
    invoke<{ entries: AuditEntry[] }>("admin-api", { action: "audit_list" }),
};

/* ------------------------------------------------------------------ */
/* Email Management API                                                */
/* ------------------------------------------------------------------ */

export type EmailType =
  | "registration_confirmation"
  | "payment_approved"
  | "payment_rejected"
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
/* Coordinator API                                                     */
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
  registration_status: string;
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
}

export const publicContentApi = {
  feature: () =>
    invoke<{
      selected: "sample_ppt" | "tasks" | "none";
      resolved: "sample_ppt" | "tasks" | "none";
      available: { sample_ppt: boolean; tasks: boolean };
    }>("public-content", { action: "feature" }),
  ppt: () =>
    invoke<{ ppt: PublicPpt | null }>("public-content", { action: "ppt" }),
  pptDownload: (id: string) =>
    invoke<{ url: string; fileName: string }>("public-content", {
      action: "ppt_download",
      id,
    }),
  tasks: () =>
    invoke<{ tasks: PublicTask[] }>("public-content", { action: "tasks" }),
  taskAttachmentDownload: (id: string) =>
    invoke<{ url: string; fileName: string }>("public-content", {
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
    const s = value === null || value === undefined ? "" : String(value);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "\uFEFF" + rows.map((r) => r.map(escape).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
