import { ALL_DOMAINS, EVENT_DOMAINS, findDomain } from "@/data/heroDomains";
import type { AuditEntry, Stage } from "@/lib/adminApi";

/** The one combined event role ("lab_tech_lead" in the database). */
export const LEAD_ROLE = "Lab Lead / Tech Lead";

export const VERIFIER_ROLE = "Payment Verifier";

export const roleLabel = (role: string) =>
  ({
    admin: "Admin",
    lab_tech_lead: LEAD_ROLE,
    payment_verifier: VERIFIER_ROLE,
  })[role] ?? "System";

export const domainName = (id: string) => findDomain(id)?.name ?? id;

/** Domains for filters: today's five, plus an old one only if it has teams. */
export const domainOptions = (used: readonly string[] = []) =>
  ALL_DOMAINS.filter(
    (d) => EVENT_DOMAINS.some((e) => e.id === d.id) || used.includes(d.id),
  );

export const STAGE_LABELS: Record<Stage, string> = {
  INCOMPLETE: "Incomplete",
  PENDING_PAYMENT: "Pending Payment",
  PAYMENT_SUBMITTED: "Payment Submitted",
  UNDER_VERIFICATION: "Under Verification",
  PAYMENT_VERIFIED: "Payment Verified",
  PAYMENT_REJECTED: "Payment Rejected",
  CORRECTION_REQUIRED: "Correction Required",
  CONFIRMED: "Confirmed",
};

const ACTIONS: Record<string, string> = {
  lead_created: `${LEAD_ROLE} added`,
  lead_updated: `${LEAD_ROLE} access changed`,
  lead_password_reset: `${LEAD_ROLE} password reset`,
  verifier_added: `${VERIFIER_ROLE} added`,
  verifier_removed: `${VERIFIER_ROLE} removed`,
  verifier_password_reset: `${VERIFIER_ROLE} password reset`,
  verifier_invited: `${VERIFIER_ROLE} invited`,
  verifier_access_reset: `${VERIFIER_ROLE} password link sent`,
  verifier_activated: `${VERIFIER_ROLE} activated`,
  verifier_deactivated: `${VERIFIER_ROLE} deactivated`,
  verifier_revoked: `${VERIFIER_ROLE} access revoked`,
  email_failed: "Email failed",
  payment_reopened: "Decision reopened by an admin",
  registration_pending_payment: "Registration reopened",
  ppt_recorded: "PPT recorded",
  ppt_replaced: "PPT replaced",
  ppt_submitted: "PPT submitted by the team",
  ppt_resubmitted: "PPT replaced by the team",
  ppt_drive_folder_created: "Google Drive folder created",
  ppt_uploaded: "Sample PPT uploaded",
  ppt_file_replaced: "Sample PPT file replaced",
  ppt_deleted: "Sample PPT deleted",
  privacy_policy_published: "Privacy Policy published",
  round2_payment_settings_changed: "Round 2 payment settings changed",
  whatsapp_links_changed: "WhatsApp group links changed",
  correction_phones_changed: "Phone numbers for corrections changed",
};
export function actionLabel(action: string): string {
  if (ACTIONS[action]) return ACTIONS[action];
  const text = action.replace(/_/g, " ").replace(/\bppt\b/g, "PPT");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const readable = (value: unknown): string =>
  value == null || value === ""
    ? "none"
    : typeof value === "boolean"
      ? value
        ? "yes"
        : "no"
      : Array.isArray(value)
        ? value.map((v) => domainName(String(v))).join(", ") || "none"
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value).replace(/_/g, " ");

/** "status: under review → approved", one line per changed value. */
export function auditChanges(entry: AuditEntry): string[] {
  const before = entry.previous_value ?? {};
  const after = entry.new_value ?? {};
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map((key) => {
      const label = key.replace(/_/g, " ");
      return entry.previous_value
        ? `${label}: ${readable(before[key])} → ${readable(after[key])}`
        : `${label}: ${readable(after[key])}`;
    });
}

/** The free-text part of an entry: a note or a reason. */
export function auditNote(entry: AuditEntry): string | null {
  const d = entry.details ?? {};
  if (typeof d.email_type === "string")
    return [
      `${emailTypeLabel(d.email_type)} email to ${String(d.recipient)}`,
      d.error,
    ]
      .filter(Boolean)
      .join(". ");
  if (typeof d.task === "string")
    return d.remarks_changed ? `${d.task}. Internal remarks changed.` : d.task;
  const text = d.note ?? d.reason ?? d.error;
  return typeof text === "string" ? text : null;
}

const EMAIL_TYPES: Record<string, string> = {
  registration_confirmation: "Registration received (old)",
  payment_approved: "Payment verified",
  payment_rejected: "Payment rejected",
  payment_correction_requested: "Correction required",
  resubmission_notice: "Corrected payment received",
  verifier_invitation: `${VERIFIER_ROLE} invitation`,
  verifier_access_reset: `${VERIFIER_ROLE} password link`,
  test: "Test",
};
export const emailTypeLabel = (type: string) => EMAIL_TYPES[type] ?? type;
export const emailTypeOptions = Object.entries(EMAIL_TYPES);

const ENTITIES: Record<string, string> = {
  lab_tech_leads: `${LEAD_ROLE} account`,
  payment_verifiers: `${VERIFIER_ROLE} account`,
  email_logs: "Email",
  ppt_submissions: "PPT",
  team_tasks: "Team task",
  homepage_feature: "Home page setting",
  team_id_reservations: "Team ID",
};
/** Readable name of the table an audit entry belongs to. */
export function entityLabel(entity: string | null): string {
  if (!entity) return "—";
  const text = ENTITIES[entity] ?? entity.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Edge Function names as shown to people. */
export const functionLabel = (name: string) =>
  name === "coordinator-api" ? `${LEAD_ROLE} API` : name;
