// UDBHAV 2K27 — technical error reporting for Edge Functions.
// Failures are stored in system_events for the Technical Operations dashboard.
// Only the function name, status code and our own error text are stored: never
// request bodies, headers, tokens or environment values.

import { serviceClient } from "./auth.ts";
import { errorResponse } from "./cors.ts";

/** Remove email addresses and long secrets from a message before it is shown. */
export function redact(message: string): string {
  return message
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g, "[email]")
    .replace(/[A-Za-z0-9_\-.]{40,}/g, "[redacted]")
    .slice(0, 500);
}

/**
 * Wrap a function's request handler: a thrown error becomes a 500, and every
 * server error is recorded. Conflicts on the two public submission functions
 * (e.g. a transaction ID that was already used) are recorded as warnings.
 */
export function monitored(
  source: string,
  handler: (req: Request) => Promise<Response> | Response,
): (req: Request) => Promise<Response> {
  return async (req) => {
    let res: Response;
    try {
      res = await handler(req);
    } catch (err) {
      console.error(`${source} crashed`, err);
      res = errorResponse("Unexpected server error.", 500);
    }
    const warning = res.status === 409 && source.startsWith("submit-");
    if (res.status >= 500 || warning) {
      try {
        const body = await res.clone().json();
        await serviceClient()
          .from("system_events")
          .insert({
            source,
            level: warning ? "warning" : "error",
            message: redact(String(body.error ?? "Unknown error")),
            status_code: res.status,
          });
      } catch (err) {
        // Reporting must never change the caller's response.
        console.error("system_events insert failed", err);
      }
    }
    return res;
  };
}
