// UDBHAV 2K27 — live technical status for Admins and Lab Leads / Tech Leads.
// Read-only. Reports whether a secret is set, never its value.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { smtpConfigured } from "./email.ts";
import { SITE_URL } from "./site.ts";
import { captchaConfigured } from "./captcha.ts";
import { driveConfigured } from "./drive.ts";
import { redact } from "./events.ts";
import { visitorAddress } from "./rateLimit.ts";

type Health = "healthy" | "warning" | "failed";
interface Check {
  id: string;
  label: string;
  status: Health;
  detail: string;
  latencyMs?: number;
}

const FUNCTIONS = [
  "generate-team-id",
  "submit-registration",
  "submit-round2-payment",
  "submit-ppt",
  "get-registration",
  "public-content",
  "admin-api",
  "admin-payment",
  "coordinator-api",
  "email-admin",
  "certificate-api",
];
const SLOW_MS = 3000;

async function probe(
  id: string,
  label: string,
  url: string,
  method: "OPTIONS" | "GET",
): Promise<Check> {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method,
      signal: AbortSignal.timeout(6000),
    });
    await res.body?.cancel();
    const latencyMs = Date.now() - started;
    if (!res.ok)
      return {
        id,
        label,
        status: "failed",
        detail:
          res.status === 404
            ? "Not deployed (404)"
            : `Answered with HTTP ${res.status}`,
        latencyMs,
      };
    return {
      id,
      label,
      status: latencyMs > SLOW_MS ? "warning" : "healthy",
      detail: latencyMs > SLOW_MS ? "Responding slowly" : "Responding",
      latencyMs,
    };
  } catch {
    return { id, label, status: "failed", detail: "No response in 6 seconds" };
  }
}

export async function loadOperations(admin: SupabaseClient, req: Request) {
  const base = Deno.env.get("SUPABASE_URL")!;
  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const count = async (
    table: string,
    // deno-lint-ignore no-explicit-any
    refine: (query: any) => any = (q) => q,
  ): Promise<number | null> => {
    const { count, error } = await refine(
      admin.from(table).select("*", { count: "exact", head: true }),
    );
    return error ? null : (count ?? 0);
  };
  const started = Date.now();
  const database = admin
    .from("teams")
    .select("id", { head: true, count: "exact" })
    .then(({ error }) => ({
      id: "database",
      label: "Supabase database",
      status: (error
        ? "failed"
        : Date.now() - started > SLOW_MS
          ? "warning"
          : "healthy") as Health,
      detail: error ? "Query failed" : "Connected",
      latencyMs: Date.now() - started,
    }));

  const [
    db,
    site,
    functions,
    events,
    errors24h,
    storage,
    emailCounts,
    emailFailures,
    generation,
    delivery,
    ppt,
    limiter,
  ] = await Promise.all([
    database,
    probe("website", "Website", SITE_URL, "GET"),
    Promise.all(
      FUNCTIONS.map((name) =>
        probe(name, name, `${base}/functions/v1/${name}`, "OPTIONS"),
      ),
    ),
    admin
      .from("system_events")
      .select("id, source, level, message, status_code, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("system_events")
      .select("source, level")
      .gte("created_at", since)
      .limit(1000),
    admin.rpc("storage_usage"),
    Promise.all(
      ["pending", "sending", "sent", "failed"].map((s) =>
        count("email_logs", (q) => q.eq("status", s)),
      ),
    ),
    admin
      .from("email_logs")
      .select("id, email_type, team_code, last_error, updated_at")
      .eq("status", "failed")
      .order("updated_at", { ascending: false })
      .limit(20),
    Promise.all(
      ["pending", "generated", "failed"].map((s) =>
        count("certificates", (q) => q.eq("generation_status", s)),
      ),
    ),
    Promise.all(
      ["not_sent", "sending", "sent", "failed"].map((s) =>
        count("certificates", (q) => q.eq("email_status", s)),
      ),
    ),
    Promise.all([
      count("ppt_submissions"),
      count("ppt_submissions", (q) => q.not("file_path", "is", null)),
    ]),
    admin.rpc("take_request", {
      p_key: "status",
      p_limit: 1,
      p_window_seconds: 1,
      p_count: false,
    }),
  ]);

  const recent = errors24h.data ?? [];
  const errorsFrom = (...sources: string[]) =>
    recent.filter((e) => sources.includes(e.source) && e.level === "error")
      .length;
  const warningsFrom = (...sources: string[]) =>
    recent.filter((e) => sources.includes(e.source) && e.level === "warning")
      .length;
  const workflow = (id: string, label: string, sources: string[]): Check => {
    const errors = errorsFrom(...sources);
    const refused = warningsFrom(...sources);
    return {
      id,
      label,
      status: errorsKnown
        ? errors >= 5
          ? "failed"
          : errors > 0
            ? "warning"
            : "healthy"
        : "warning",
      detail: errorsKnown
        ? `${errors} technical ${errors === 1 ? "failure" : "failures"} in 24 hours${refused ? `, ${refused} duplicate or repeated submissions refused` : ""}`
        : "Error log unavailable",
    };
  };
  const errorsKnown = !errors24h.error;
  const [pending, sending, sent, failed] = emailCounts;
  const smtp = smtpConfigured();
  const worker = Boolean(
    Deno.env.get("WORKER_URL") && Deno.env.get("WORKER_SECRET"),
  );
  const services: Check[] = [
    db,
    {
      id: "storage",
      label: "File storage",
      status: storage.error ? "failed" : "healthy",
      detail: storage.error ? "Usage query failed" : "Available",
    },
    site,
    workflow("registration", "Registration workflow", [
      "generate-team-id",
      "submit-registration",
    ]),
    workflow("payments", "Payment workflow", [
      "submit-round2-payment",
      "admin-payment",
    ]),
    {
      id: "request_limits",
      label: "Request limits",
      status: limiter.error
        ? "failed"
        : visitorAddress(req)
          ? "healthy"
          : "warning",
      detail: limiter.error
        ? "Off: apply migration 0013"
        : visitorAddress(req)
          ? "Limited per visitor and in total"
          : "Total limit only: no visitor address received",
    },
    {
      id: "google_drive",
      label: "Google Drive (PPT submissions)",
      status: driveConfigured() ? "healthy" : "warning",
      detail: driveConfigured()
        ? "Secrets are set. Check the connection under PPT Submissions."
        : "Not configured: teams cannot submit PPTs",
    },
    {
      id: "captcha",
      label: "Human check (CAPTCHA)",
      status: captchaConfigured() ? "healthy" : "warning",
      detail: captchaConfigured()
        ? "Required for a new Team ID"
        : "Off: not configured",
    },
    {
      id: "email",
      label: "Email delivery",
      status: !smtp ? "failed" : failed ? "warning" : "healthy",
      detail: !smtp
        ? "Gmail is not configured"
        : failed
          ? `${failed} failed emails to retry`
          : "Configured, no failed emails",
    },
    {
      id: "certificates",
      label: "Certificate generation",
      status: !worker
        ? "warning"
        : generation[2] || delivery[3]
          ? "warning"
          : "healthy",
      detail: !worker
        ? "Certificate worker is not configured"
        : `${generation[1] ?? 0} generated, ${generation[2] ?? 0} failed`,
    },
  ];

  return {
    checkedAt: new Date().toISOString(),
    services,
    functions,
    errors24h: recent.filter((e) => e.level === "error").length,
    events: events.data ?? [],
    eventsAvailable: !events.error,
    storage: storage.data ?? [],
    email: { pending, sending, sent, failed },
    emailFailures: (emailFailures.data ?? []).map((e) => ({
      ...e,
      last_error: e.last_error ? redact(e.last_error) : null,
    })),
    certificates: {
      pending: generation[0],
      generated: generation[1],
      failed: generation[2],
      emailed: delivery[2],
      emailFailed: delivery[3],
    },
    ppt: { received: ppt[0], uploaded: ppt[1] },
  };
}
