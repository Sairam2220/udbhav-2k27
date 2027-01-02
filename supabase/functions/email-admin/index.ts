// UDBHAV 2K27 — email-admin Edge Function
// Admin-gated gateway for Email Management in the Admin Panel.
//
// Actions (POST JSON, { action }):
//   list      — delivery stats + email logs with search / status / type filters
//   retry     — retry one failed (or pending) email log row
//   test_send — send a test email to verify Gmail SMTP configuration
//
// All SMTP credentials (GMAIL_USERNAME / GMAIL_APP_PASSWORD) live in Supabase
// function secrets and never reach the browser.

import {
  authFailure,
  errorResponse,
  forbidden,
  handleOptions,
  jsonResponse,
  requireAdmin,
  serviceClient,
} from "../_shared/auth.ts";
import {
  retryEmailLog,
  sendTestEmail,
  smtpConfigured,
} from "../_shared/email.ts";
import { writeAudit } from "../_shared/audit.ts";
import { monitored } from "../_shared/events.ts";

const PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

function s(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

interface EmailLogRow {
  id: string;
  email_type: string;
  team_id: string | null;
  team_code: string | null;
  payment_id: string | null;
  recipient_email: string;
  recipient_name: string | null;
  subject: string;
  status: string;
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

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const admin = serviceClient();
  let caller: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    caller = await requireAdmin(req, admin);
  } catch (err) {
    return authFailure("email-admin", err, "Could not verify admin access.");
  }
  if (!caller) return forbidden("Admin access required.");
  const actor = { ...caller, role: "admin" as const };

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }
  const action = s(body.action);

  try {
    switch (action) {
      case "list": {
        const status = s(body.status);
        const type = s(body.type);
        const search = s(body.search).toLowerCase();
        const page = Math.max(1, Number(body.page ?? 1) || 1);
        const pageSize = Math.min(
          MAX_PAGE_SIZE,
          Math.max(1, Number(body.pageSize ?? PAGE_SIZE) || PAGE_SIZE),
        );
        const from = (page - 1) * pageSize;
        const to = from + pageSize - 1;

        const statuses = ["pending", "sending", "sent", "failed"];
        const types = [
          "registration_confirmation",
          "payment_approved",
          "payment_rejected",
          "payment_correction_requested",
          "resubmission_notice",
          "verifier_invitation",
          "verifier_access_reset",
          "test",
        ];

        let query = admin
          .from("email_logs")
          .select(
            "id, email_type, team_id, team_code, payment_id, recipient_email, recipient_name, subject, status, attempts, last_error, sent_at, sent_by_email, sent_by_role, is_resend, provider_response, created_at, updated_at",
            { count: "exact" },
          )
          .order("created_at", { ascending: false });

        if (statuses.includes(status)) query = query.eq("status", status);
        if (types.includes(type)) query = query.eq("email_type", type);
        if (search) {
          // ilike on recipient, name, team code or subject.
          const pattern = `%${search.replace(/[%_,]/g, "")}%`;
          query = query.or(
            `recipient_email.ilike.${pattern},recipient_name.ilike.${pattern},team_code.ilike.${pattern},subject.ilike.${pattern}`,
          );
        }

        const {
          data: rows,
          error: listErr,
          count,
        } = await query.range(from, to);
        if (listErr) {
          console.error("email_logs list failed", listErr);
          return errorResponse("Could not load email logs.", 500);
        }

        // Delivery statistics across ALL logs (not just the filtered page).
        // Counted in the database so the totals stay right past 1000 rows.
        const counts = await Promise.all(
          statuses.map((value) =>
            admin
              .from("email_logs")
              .select("id", { count: "exact", head: true })
              .eq("status", value),
          ),
        );
        const statErr = counts.find((c) => c.error)?.error;
        if (statErr) {
          console.error("email_logs stats failed", statErr);
          return errorResponse("Could not load email statistics.", 500);
        }
        const [pending, sending, sent, failed] = counts.map(
          (c) => c.count ?? 0,
        );
        const stats = {
          total: pending + sending + sent + failed,
          pending,
          sending,
          sent,
          failed,
        };

        return jsonResponse({
          ok: true,
          smtpConfigured: smtpConfigured(),
          stats,
          logs: (rows ?? []) as EmailLogRow[],
          total: count ?? 0,
          page,
          pageSize,
        });
      }

      case "retry": {
        const id = s(body.id);
        if (!id) return errorResponse("id is required.", 400);
        const result = await retryEmailLog(admin, id, actor);
        await writeAudit(
          admin,
          actor,
          result.status === "failed" ? "email_failed" : "email_retried",
          "email_logs",
          id,
          { details: { result: result.status, error: result.error } },
        );
        if (result.status === "sent") {
          return jsonResponse({ ok: true, status: "sent", logId: id });
        }
        if (result.status === "skipped") {
          return jsonResponse({
            ok: true,
            status: "skipped",
            reason: result.reason,
            logId: id,
          });
        }
        return errorResponse(result.error ?? "Could not send email.", 502);
      }

      case "test_send": {
        const recipient = s(body.to);
        if (!recipient) return errorResponse("to is required.", 400);
        const result = await sendTestEmail(admin, recipient, actor);
        await writeAudit(
          admin,
          actor,
          "test_email_sent",
          "email_logs",
          result.logId ?? null,
          { details: { result: result.status } },
        );
        if (result.status === "sent") {
          return jsonResponse({
            ok: true,
            status: "sent",
            logId: result.logId,
          });
        }
        return errorResponse(
          result.error ??
            (smtpConfigured()
              ? "Could not send test email."
              : "Gmail SMTP is not configured. Set GMAIL_USERNAME and GMAIL_APP_PASSWORD as Supabase function secrets."),
          502,
        );
      }

      default:
        return errorResponse(`Unknown action: ${action}`, 400);
    }
  } catch (err) {
    console.error("email-admin error", err);
    return errorResponse(
      err instanceof Error ? err.message : "Unexpected server error.",
      500,
    );
  }
}

Deno.serve(monitored("email-admin", handle));
