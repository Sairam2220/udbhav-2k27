// n8n email automation trigger helper (server-side only).
// Sends an event to an n8n webhook with an idempotency key. The Edge Function
// records the event in `email_events` BEFORE/after sending so the same
// (team, event) is never dispatched twice.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";

export type EmailEventKey =
  | "registration_submitted"
  | "payment_under_review"
  | "payment_approved"
  | "payment_rejected"
  | `round2_payment_${"approved" | "rejected"}:${string}`;

export interface EmailEventPayload {
  teamId: string; // human-readable Team ID (e.g. UDB27-T-0001)
  teamName: string;
  domainId: string;
  problemStatementId: string;
  paymentStatus: string;
  leader: {
    fullName: string;
    email: string;
    whatsappMobileNumber?: string | null;
  };
}

/**
 * Trigger an n8n webhook for a team event, at most once per (team, event).
 * Returns { sent: boolean, reason?: string }.
 * If N8N_WEBHOOK_URL is not configured, automation is disabled (no throw).
 */
export async function triggerN8nEvent(
  supabase: SupabaseClient,
  teamRowId: string,
  eventKey: EmailEventKey,
  payload: EmailEventPayload,
): Promise<{ sent: boolean; reason?: string }> {
  const webhookUrl = Deno.env.get("N8N_WEBHOOK_URL");
  const webhookSecret = Deno.env.get("N8N_WEBHOOK_SECRET") ?? "";
  if (!webhookUrl) {
    return { sent: false, reason: "n8n_not_configured" };
  }

  // Idempotency: try to claim the event. Unique (team_id, event_key).
  const { error: claimError } = await supabase
    .from("email_events")
    .insert({ team_id: teamRowId, event_key: eventKey });

  if (claimError) {
    // Duplicate claim => already sent.
    return { sent: false, reason: "already_sent" };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(webhookSecret ? { "x-webhook-secret": webhookSecret } : {}),
      },
      body: JSON.stringify({
        event: eventKey,
        teamRowId,
        ...payload,
        site: "UDBHAV 2K27",
      }),
    });
    if (!res.ok) {
      // Release the claim so a retry is possible.
      await supabase
        .from("email_events")
        .delete()
        .eq("team_id", teamRowId)
        .eq("event_key", eventKey);
      return { sent: false, reason: `n8n_http_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    await supabase
      .from("email_events")
      .delete()
      .eq("team_id", teamRowId)
      .eq("event_key", eventKey);
    return { sent: false, reason: `n8n_error: ${String(err)}` };
  }
}
