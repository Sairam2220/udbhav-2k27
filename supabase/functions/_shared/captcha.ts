// UDBHAV 2K27 — optional human check (Cloudflare Turnstile) before a Team ID
// is reserved. It is on only when the TURNSTILE_SECRET_KEY secret is set, and
// Technical Operations shows whether it is. Once on, it fails closed.

import { errorResponse } from "./cors.ts";
import { visitorAddress } from "./rateLimit.ts";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** The widget sends the same name (src/components/registration/HumanCheck.tsx). */
const ACTION = "team-id";

const secretKey = () => (Deno.env.get("TURNSTILE_SECRET_KEY") ?? "").trim();
export const captchaConfigured = () => secretKey() !== "";

/** Null when the visitor passed or the check is off, otherwise the refusal. */
export async function failedCaptcha(
  req: Request,
  token: unknown,
): Promise<Response | null> {
  const secret = secretKey();
  if (!secret) return null;
  if (typeof token !== "string" || !token || token.length > 2048)
    return errorResponse("Complete the human check to get a Team ID.", 403);
  let result: { success?: boolean; action?: string; "error-codes"?: string[] };
  try {
    const remoteip = visitorAddress(req);
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret,
        response: token,
        // An IPv6 address is shortened to its network, which is not an address.
        ...(remoteip?.includes(".") ? { remoteip } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    result = await res.json();
  } catch (err) {
    console.error("human check unavailable", err);
    return errorResponse(
      "The human check is not responding. Please try again.",
      503,
    );
  }
  if (result.success === true && result.action === ACTION) return null;
  const codes = result["error-codes"] ?? [];
  if (codes.some((code) => code.includes("secret"))) {
    // A wrong key is our mistake, so it is reported as a server error.
    console.error("TURNSTILE_SECRET_KEY was refused", codes);
    return errorResponse("The human check is not set up correctly.", 500);
  }
  return errorResponse("The human check failed. Please try it again.", 403);
}
