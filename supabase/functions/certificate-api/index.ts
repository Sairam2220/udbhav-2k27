// UDBHAV 2K27 — certificate-api Edge Function
// Admin-gated gateway for the Participant Certificate system.
//
// The Pillow/Gmail rendering lives in a small Python worker
// (`certificates-worker/`) because Pillow cannot run inside a Deno Edge
// Function. This function:
//   * verifies the caller is an admin (requireAdmin — service role),
//   * builds the eligible-participant list from Supabase,
//   * asks the worker to render / email certificates,
//   * stores generated images in the private `certificates` bucket and tracks
//     generation + email status in `public.certificates`.
//
// Worker credentials (WORKER_URL, WORKER_SECRET) are Supabase function secrets
// and never reach the browser.
//
// Actions (POST JSON, { action }):
//   list              — eligible participants + certificate rows + status
//   generate          — generate one certificate image (memberId)
//   generate_bulk     — generate images for all eligible/selected members
//   download_url      — short-lived signed URL for a generated certificate
//   send              — email one certificate (certificateId)
//   send_bulk         — email all eligible certificates with email_status not_sent/failed
//
// Bulk jobs run inline, at most MAX_BATCH items per request, and return per-item
// results plus `remaining`; the admin panel calls them in small batches and
// displays live progress. Nothing is marked "sent" unless
// the worker's SMTP send actually succeeded.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import {
  authFailure,
  errorResponse,
  forbidden,
  handleOptions,
  jsonResponse,
  requireAdmin,
  serviceClient,
} from "../_shared/auth.ts";
import { fetchAll } from "../_shared/db.ts";
import { writeAudit } from "../_shared/audit.ts";
import { monitored } from "../_shared/events.ts";

const CERT_BUCKET = "certificates";
const WORKER_TIMEOUT_MS = 120_000;
/** Most items handled in one bulk request (Edge Functions have a time limit). */
const MAX_BATCH = 20;
/** A row left in "sending" longer than this was interrupted and may be retried. */
const STALE_SENDING_MS = 10 * 60 * 1000;
const CERT_COLUMNS =
  "id, certificate_id, member_id, team_id, full_name, email, team_name, team_code, generation_status, email_status, file_path, file_name, file_size, generated_at, sent_at, sent_to, last_error, send_attempts, created_at, updated_at";

function s(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

interface EligibleRow {
  member_id: string;
  team_id: string;
  full_name: string;
  email: string;
  team_name: string;
  team_code: string;
  member_number: number;
  payment_status: string | null;
  registration_status: string;
}

interface CertificateRow {
  id: string;
  certificate_id: string;
  member_id: string;
  team_id: string;
  full_name: string;
  email: string;
  team_name: string;
  team_code: string;
  generation_status: string;
  email_status: string;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  generated_at: string | null;
  sent_at: string | null;
  sent_to: string | null;
  last_error: string | null;
  send_attempts: number;
  created_at: string;
  updated_at: string;
}

/* ------------------------------------------------------------------ */
/* Worker client                                                       */
/* ------------------------------------------------------------------ */

function workerConfig(): { url: string; secret: string } | null {
  const url = (Deno.env.get("WORKER_URL") ?? "").trim().replace(/\/+$/, "");
  const secret = (Deno.env.get("WORKER_SECRET") ?? "").trim();
  if (!url || !secret) return null;
  return { url, secret };
}

async function workerPost<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<
  { ok: true; data: T } | { ok: false; error: string; status: number }
> {
  const cfg = workerConfig();
  if (!cfg) {
    return {
      ok: false,
      status: 503,
      error:
        "Certificate worker is not configured. Set WORKER_URL and WORKER_SECRET as Supabase function secrets.",
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WORKER_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.url}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": cfg.secret,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { error: text.slice(0, 300) };
    }
    if (!res.ok || parsed.ok === false) {
      return {
        ok: false,
        status: res.status,
        error: String(parsed.error ?? `Worker responded ${res.status}`),
      };
    }
    return { ok: true, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : "Worker request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

function b64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* ------------------------------------------------------------------ */
/* Supabase helpers                                                    */
/* ------------------------------------------------------------------ */

/**
 * Eligible participants = members of teams with an approved payment
 * (or a confirmed registration). Each member gets one certificate.
 */
async function eligibleParticipants(
  admin: SupabaseClient,
): Promise<EligibleRow[]> {
  const [teamsRes, membersRes, paymentsRes] = await Promise.all([
    fetchAll((a, b) =>
      admin
        .from("teams")
        .select("id, team_id, team_name, registration_status")
        .order("id")
        .range(a, b),
    ),
    fetchAll((a, b) =>
      admin
        .from("team_members")
        .select("id, team_id, member_number, full_name, email")
        .order("id")
        .range(a, b),
    ),
    fetchAll((a, b) =>
      admin
        .from("payments")
        .select("team_id, payment_status")
        .eq("round", 1)
        .order("id")
        .range(a, b),
    ),
  ]);
  if (teamsRes.error || membersRes.error || paymentsRes.error) {
    throw new Error("Could not load registrations for certificates.");
  }
  const teams = new Map<
    string,
    { team_id: string; team_name: string; registration_status: string }
  >();
  for (const t of teamsRes.data ?? []) {
    teams.set(t.id as string, {
      team_id: t.team_id as string,
      team_name: t.team_name as string,
      registration_status: t.registration_status as string,
    });
  }
  const payByTeam = new Map<string, string>();
  for (const p of paymentsRes.data ?? []) {
    payByTeam.set(p.team_id as string, String(p.payment_status ?? ""));
  }

  const rows: EligibleRow[] = [];
  for (const m of membersRes.data ?? []) {
    const team = teams.get(m.team_id as string);
    if (!team) continue;
    const paymentStatus = payByTeam.get(m.team_id as string) ?? null;
    const eligible =
      paymentStatus === "approved" || team.registration_status === "confirmed";
    if (!eligible) continue;
    rows.push({
      member_id: m.id as string,
      team_id: m.team_id as string,
      full_name: String(m.full_name ?? ""),
      email: String(m.email ?? "").toLowerCase(),
      team_name: team.team_name,
      team_code: team.team_id,
      member_number: Number(m.member_number ?? 0),
      payment_status: paymentStatus,
      registration_status: team.registration_status,
    });
  }
  // Newest team first, members of a team together in AVENGER order.
  return rows.sort(
    (a, b) =>
      b.team_code.localeCompare(a.team_code, "en", { numeric: true }) ||
      a.member_number - b.member_number,
  );
}

async function allCertificates(
  admin: SupabaseClient,
): Promise<CertificateRow[]> {
  const { data, error } = await fetchAll((a, b) =>
    admin
      .from("certificates")
      .select(CERT_COLUMNS)
      .order("created_at", { ascending: false })
      .order("id")
      .range(a, b),
  );
  if (error) throw new Error(error.message);
  return data as CertificateRow[];
}

/**
 * Make sure a certificate row exists for a member. Unique constraint on
 * member_id prevents duplicates; concurrent calls resolve to the same row.
 * Returns the existing row unchanged if present.
 */
async function ensureCertificate(
  admin: SupabaseClient,
  participant: EligibleRow,
  actorId: string,
): Promise<CertificateRow> {
  const existing = await admin
    .from("certificates")
    .select(CERT_COLUMNS)
    .eq("member_id", participant.member_id)
    .maybeSingle();
  if (existing.error) throw new Error(existing.error.message);
  if (existing.data) return existing.data as CertificateRow;

  const { data: certId, error: idErr } = await admin.rpc("next_certificate_id");
  if (idErr || !certId) throw new Error("Could not allocate a certificate ID.");
  const inserted = await admin
    .from("certificates")
    .insert({
      certificate_id: String(certId),
      member_id: participant.member_id,
      team_id: participant.team_id,
      full_name: participant.full_name,
      email: participant.email,
      team_name: participant.team_name,
      team_code: participant.team_code,
      generation_status: "pending",
      email_status: "not_sent",
      generated_by: actorId,
    })
    .select(CERT_COLUMNS)
    .single();
  if (inserted.error) {
    // A concurrent request may have inserted the row — re-read it.
    const retry = await admin
      .from("certificates")
      .select(CERT_COLUMNS)
      .eq("member_id", participant.member_id)
      .maybeSingle();
    if (retry.data) return retry.data as CertificateRow;
    throw new Error(inserted.error.message);
  }
  return inserted.data as CertificateRow;
}

interface RenderedCert {
  png_base64: string;
  file_size: number;
}

/** Render via the worker and store the PNG in the private bucket. */
async function generateOne(
  admin: SupabaseClient,
  cert: CertificateRow,
): Promise<{ ok: true; row: CertificateRow } | { ok: false; error: string }> {
  // Already generated and file exists -> return as-is (idempotent).
  if (cert.generation_status === "generated" && cert.file_path) {
    const dir = cert.file_path.split("/").slice(0, -1).join("/");
    const name = cert.file_path.split("/").pop()!;
    const { data: exists } = await admin.storage.from(CERT_BUCKET).list(dir, {
      search: name,
    });
    if ((exists ?? []).some((f) => f.name === name)) {
      return { ok: true, row: cert };
    }
  }

  const rendered = await workerPost<RenderedCert>("/generate", {
    name: cert.full_name,
    team_name: cert.team_name,
    cert_id: cert.certificate_id,
  });
  if (!rendered.ok) {
    await admin
      .from("certificates")
      .update({ generation_status: "failed", last_error: rendered.error })
      .eq("id", cert.id);
    return { ok: false, error: rendered.error };
  }

  let bytes: Uint8Array;
  try {
    bytes = b64ToBytes(rendered.data.png_base64);
  } catch {
    await admin
      .from("certificates")
      .update({
        generation_status: "failed",
        last_error: "Worker returned invalid image data.",
      })
      .eq("id", cert.id);
    return { ok: false, error: "Worker returned invalid image data." };
  }

  const path = `certificates/${new Date().toISOString().slice(0, 10)}/${cert.certificate_id}.png`;
  const fileName = `UDBHAV-2K27-Certificate-${cert.certificate_id}.png`;
  const { error: upErr } = await admin.storage
    .from(CERT_BUCKET)
    .upload(path, bytes, {
      contentType: "image/png",
      upsert: true,
    });
  if (upErr) {
    await admin
      .from("certificates")
      .update({ generation_status: "failed", last_error: upErr.message })
      .eq("id", cert.id);
    return { ok: false, error: "Could not store the certificate image." };
  }

  const { data: updated, error: updErr } = await admin
    .from("certificates")
    .update({
      generation_status: "generated",
      file_path: path,
      file_name: fileName,
      file_size: bytes.byteLength,
      generated_at: new Date().toISOString(),
      last_error: null,
    })
    .eq("id", cert.id)
    .select(CERT_COLUMNS)
    .single();
  if (updErr)
    return { ok: false, error: "Could not update the certificate record." };
  return { ok: true, row: updated as CertificateRow };
}

/** Email one certificate via the worker. Never marks sent unless SMTP succeeds. */
async function sendOne(
  admin: SupabaseClient,
  cert: CertificateRow,
  opts: { force?: boolean } = {},
): Promise<
  | { ok: true; row: CertificateRow; alreadySent?: boolean }
  | { ok: false; error: string }
> {
  if (cert.email_status === "sent" && !opts.force) {
    return { ok: true, row: cert, alreadySent: true };
  }
  if (!cert.email)
    return { ok: false, error: "Participant has no email address." };

  // Make sure the image exists before sending.
  let row = cert;
  if (!(row.generation_status === "generated" && row.file_path)) {
    const gen = await generateOne(admin, row);
    if (!gen.ok) return { ok: false, error: gen.error };
    row = gen.row;
  }

  let pngBase64: string | undefined;
  if (row.file_path) {
    const { data: blob, error: dlErr } = await admin.storage
      .from(CERT_BUCKET)
      .download(row.file_path);
    if (dlErr || !blob) {
      return {
        ok: false,
        error: "Could not read the stored certificate image.",
      };
    }
    const buf = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < buf.length; i += chunk) {
      binary += String.fromCharCode(...buf.subarray(i, i + chunk));
    }
    pngBase64 = btoa(binary);
  }

  const interrupted =
    row.email_status === "sending" &&
    Date.now() - new Date(row.updated_at).getTime() > STALE_SENDING_MS;
  if (row.email_status === "sending" && !interrupted) {
    return { ok: false, error: "This certificate is already being sent." };
  }
  // Atomic claim: the update only matches the exact version read above, so a
  // double click or two admins never email the same certificate twice. (An `or`
  // filter cannot be used here: PostgREST re-applies it to the updated row.)
  const { data: claimed, error: claimErr } = await admin
    .from("certificates")
    .update({ email_status: "sending", last_error: null })
    .eq("id", row.id)
    .eq("email_status", row.email_status)
    .eq("updated_at", row.updated_at)
    .select("id");
  if (claimErr) {
    console.error("certificate send claim failed", claimErr.message);
    return { ok: false, error: "Could not update the certificate record." };
  }
  if (!claimed || claimed.length === 0) {
    return { ok: false, error: "This certificate is already being sent." };
  }

  const sent = await workerPost<{ email_status?: string }>("/send", {
    name: row.full_name,
    team_name: row.team_name,
    cert_id: row.certificate_id,
    email: row.email,
    png_base64: pngBase64,
  });

  if (!sent.ok) {
    await admin
      .from("certificates")
      .update({
        email_status: "failed",
        last_error: sent.error,
        send_attempts: (row.send_attempts ?? 0) + 1,
      })
      .eq("id", row.id)
      .select("*")
      .single();
    return { ok: false, error: sent.error };
  }

  const { data: updated } = await admin
    .from("certificates")
    .update({
      email_status: "sent",
      sent_at: new Date().toISOString(),
      sent_to: row.email,
      last_error: null,
      send_attempts: (row.send_attempts ?? 0) + 1,
    })
    .eq("id", row.id)
    .select(CERT_COLUMNS)
    .single();
  return { ok: true, row: (updated as CertificateRow) ?? row };
}

/* ------------------------------------------------------------------ */
/* Server                                                              */
/* ------------------------------------------------------------------ */

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const admin = serviceClient();
  let caller: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    caller = await requireAdmin(req, admin);
  } catch (err) {
    return authFailure(
      "certificate-api",
      err,
      "Could not verify admin access.",
    );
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
  if (["generate", "generate_bulk", "send", "send_bulk"].includes(action)) {
    const ids = body.memberIds ?? body.certificateIds;
    await writeAudit(
      admin,
      actor,
      `certificate_${action}_requested`,
      "certificates",
      s(body.memberId) || s(body.certificateId) || null,
      Array.isArray(ids) ? { details: { count: ids.length } } : {},
    );
  }

  try {
    switch (action) {
      case "list": {
        const [eligible, certs] = await Promise.all([
          eligibleParticipants(admin),
          allCertificates(admin),
        ]);
        const certByMember = new Map(certs.map((c) => [c.member_id, c]));
        const participants = eligible.map((p) => ({
          ...p,
          certificate: certByMember.get(p.member_id) ?? null,
        }));
        // Certificate rows whose member is no longer eligible are still shown
        // (so sent history is not lost).
        const eligibleIds = new Set(eligible.map((p) => p.member_id));
        const orphans = certs.filter((c) => !eligibleIds.has(c.member_id));
        return jsonResponse({
          ok: true,
          workerConfigured: Boolean(workerConfig()),
          participants,
          certificates: orphans,
        });
      }

      case "generate": {
        const memberId = s(body.memberId);
        if (!memberId) return errorResponse("memberId is required.", 400);
        const eligible = await eligibleParticipants(admin);
        const participant = eligible.find((p) => p.member_id === memberId);
        if (!participant) {
          return errorResponse(
            "Participant is not eligible for a certificate.",
            404,
          );
        }
        const cert = await ensureCertificate(admin, participant, actor.id);
        const gen = await generateOne(admin, cert);
        if (!gen.ok) return errorResponse(gen.error, 502);
        return jsonResponse({ ok: true, certificate: gen.row });
      }

      case "generate_bulk": {
        const memberIds = Array.isArray(body.memberIds)
          ? (body.memberIds as unknown[]).filter(
              (x): x is string => typeof x === "string",
            )
          : null;
        const eligible = await eligibleParticipants(admin);
        const matching = memberIds
          ? eligible.filter((p) => memberIds.includes(p.member_id))
          : eligible;
        const targets = matching.slice(0, MAX_BATCH);
        const results: {
          memberId: string;
          ok: boolean;
          error?: string;
          certificate?: CertificateRow;
        }[] = [];
        for (const participant of targets) {
          try {
            const cert = await ensureCertificate(admin, participant, actor.id);
            const gen = await generateOne(admin, cert);
            results.push(
              gen.ok
                ? {
                    memberId: participant.member_id,
                    ok: true,
                    certificate: gen.row,
                  }
                : {
                    memberId: participant.member_id,
                    ok: false,
                    error: gen.error,
                  },
            );
          } catch (err) {
            results.push({
              memberId: participant.member_id,
              ok: false,
              error: err instanceof Error ? err.message : "Generation failed",
            });
          }
        }
        return jsonResponse({
          ok: true,
          total: targets.length,
          remaining: matching.length - targets.length,
          generated: results.filter((r) => r.ok).length,
          failed: results.filter((r) => !r.ok).length,
          results,
        });
      }

      case "download_url": {
        const id = s(body.certificateId);
        if (!id) return errorResponse("certificateId is required.", 400);
        const { data: cert, error } = await admin
          .from("certificates")
          .select("file_path, file_name, certificate_id")
          .eq("id", id)
          .maybeSingle();
        if (error || !cert) return errorResponse("Certificate not found.", 404);
        if (!cert.file_path) {
          return errorResponse("Certificate has not been generated yet.", 409);
        }
        const { data: signed, error: signErr } = await admin.storage
          .from(CERT_BUCKET)
          .createSignedUrl(cert.file_path, 600);
        if (signErr || !signed) {
          return errorResponse("Could not create a download link.", 500);
        }
        return jsonResponse({
          ok: true,
          url: signed.signedUrl,
          fileName: cert.file_name ?? `${cert.certificate_id}.png`,
        });
      }

      case "send": {
        const certificateId = s(body.certificateId);
        if (!certificateId)
          return errorResponse("certificateId is required.", 400);
        const { data: cert, error } = await admin
          .from("certificates")
          .select(CERT_COLUMNS)
          .eq("id", certificateId)
          .maybeSingle();
        if (error || !cert) return errorResponse("Certificate not found.", 404);
        const result = await sendOne(admin, cert as CertificateRow, {
          force: body.force === true,
        });
        if (!result.ok) return errorResponse(result.error, 502);
        return jsonResponse({
          ok: true,
          certificate: result.row,
          alreadySent: result.alreadySent ?? false,
        });
      }

      case "send_bulk": {
        const certificateIds = Array.isArray(body.certificateIds)
          ? (body.certificateIds as unknown[]).filter(
              (x): x is string => typeof x === "string",
            )
          : null;
        // Only certificates that are generated and not yet delivered: never
        // sent, failed, or interrupted while sending.
        const staleBefore = new Date(
          Date.now() - STALE_SENDING_MS,
        ).toISOString();
        let query = admin
          .from("certificates")
          .select(CERT_COLUMNS, { count: "exact" })
          .eq("generation_status", "generated")
          .or(
            `email_status.in.(not_sent,failed),and(email_status.eq.sending,updated_at.lt.${staleBefore})`,
          );
        if (certificateIds) query = query.in("id", certificateIds);
        const {
          data: certs,
          error,
          count,
        } = await query.order("id").limit(MAX_BATCH);
        if (error)
          return errorResponse("Could not load certificates to send.", 500);
        const results: {
          certificateId: string;
          certificate_id: string;
          ok: boolean;
          error?: string;
        }[] = [];
        for (const cert of (certs ?? []) as CertificateRow[]) {
          const result = await sendOne(admin, cert);
          results.push(
            result.ok
              ? {
                  certificateId: cert.id,
                  certificate_id: cert.certificate_id,
                  ok: true,
                }
              : {
                  certificateId: cert.id,
                  certificate_id: cert.certificate_id,
                  ok: false,
                  error: result.error,
                },
          );
        }
        return jsonResponse({
          ok: true,
          total: results.length,
          remaining: Math.max(0, (count ?? 0) - results.length),
          sent: results.filter((r) => r.ok).length,
          failed: results.filter((r) => !r.ok).length,
          results,
        });
      }

      default:
        return errorResponse(`Unknown action: ${action}`, 400);
    }
  } catch (err) {
    console.error("certificate-api error", err);
    return errorResponse(
      err instanceof Error ? err.message : "Unexpected server error.",
      500,
    );
  }
}

Deno.serve(monitored("certificate-api", handle));
