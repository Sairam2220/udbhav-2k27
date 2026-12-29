// UDBHAV 2K27 — request limits for the public functions.
//
// Two counters in the database (take_request in migration 0013), each updated
// in one atomic statement, so parallel requests cannot slip past:
//  1. per visitor address. Many teams register from one campus network, so it
//     stops scripts, not people. Only a keyed hash of the address is stored.
//  2. for everyone together, which holds even when addresses keep changing.
//
// The address comes only from cf-connecting-ip: Cloudflare, in front of every
// Supabase project, overwrites whatever the client sent. x-forwarded-for and
// similar headers can be invented by the client and are never used.
//
// If the counter itself fails (for example before 0013 is applied) requests
// are allowed and the failure is logged, so it cannot close registration.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { errorResponse } from "./cors.ts";

const WINDOW_SECONDS = 600;
export const LIMITS = {
  /** Team IDs reserved. */
  team_id: { visitor: 60, everyone: 600 },
  /** Registrations and payments sent. */
  submit: { visitor: 60, everyone: 600 },
  /** Lookups that found no team. Successful ones are never counted. */
  failed_lookup: { visitor: 50, everyone: 1000 },
  /** Team ID status checks, found or not: Team IDs are easy to guess. */
  team_status: { visitor: 30, everyone: 3000 },
  /** PPT files sent. */
  ppt_upload: { visitor: 20, everyone: 400 },
} as const;
type Limit = keyof typeof LIMITS;

/**
 * Addresses many visitors could seem to share: Cloudflare's own address for
 * requests between its services, and private or internal networks.
 */
const NOT_A_VISITOR =
  /^(?:2a06:98c0:3600:|::1?$|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:|0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/i;

export function visitorAddress(req: Request): string | null {
  const value = (req.headers.get("cf-connecting-ip") ?? "")
    .trim()
    // An IPv4 address written as IPv6 is still that one IPv4 address.
    .replace(/^::ffff:(?=\d+\.)/i, "");
  if (!/^[0-9a-f.:]{3,45}$/i.test(value) || NOT_A_VISITOR.test(value))
    return null;
  // One IPv6 customer owns a whole /64, so count that and not each address.
  if (!value.includes(":")) return value;
  const [head = "", tail] = value.toLowerCase().split("::");
  const left = head.split(":").filter(Boolean);
  const right = (tail ?? "").split(":").filter(Boolean);
  const gap =
    tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(gap).fill("0"), ...right]
    .slice(0, 4)
    .map((part) => part.replace(/^0+(?=.)/, ""))
    .join(":");
}

async function hashed(address: string): Promise<string> {
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${secret}:${address}`),
  );
  return Array.from(new Uint8Array(digest).slice(0, 16), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

async function take(
  supabase: SupabaseClient,
  key: string,
  limit: number,
  count: boolean,
  required = false,
): Promise<Response | null> {
  const { data: allowed, error } = await supabase.rpc("take_request", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: WINDOW_SECONDS,
    p_count: count,
  });
  if (error) {
    console.error("rate limit unavailable", error.message);
    return required
      ? errorResponse("This service is not available right now.", 503)
      : null;
  }
  if (allowed !== false) return null;
  const res = errorResponse(
    "Too many attempts. Please wait 10 minutes and try again.",
    429,
  );
  res.headers.set("Retry-After", String(WINDOW_SECONDS));
  return res;
}

interface Options {
  /** False only asks, without using up an attempt. */
  count?: boolean;
  /** Refuse when the counter fails, instead of allowing the request. */
  required?: boolean;
}

export async function overVisitorLimit(
  supabase: SupabaseClient,
  req: Request,
  limit: Limit,
  { count = true, required }: Options = {},
): Promise<Response | null> {
  const address = visitorAddress(req);
  if (!address) return null;
  return await take(
    supabase,
    `${limit}:${await hashed(address)}`,
    LIMITS[limit].visitor,
    count,
    required,
  );
}

export const overTotalLimit = (
  supabase: SupabaseClient,
  limit: Limit,
  { count = true, required }: Options = {},
) =>
  take(supabase, `${limit}:everyone`, LIMITS[limit].everyone, count, required);

/** Null when the request may continue, otherwise the 429 answer. */
export const overLimit = async (
  supabase: SupabaseClient,
  req: Request,
  limit: Limit,
  options: Options = {},
): Promise<Response | null> =>
  // A visitor who is over their own limit does not use up everyone's.
  (await overVisitorLimit(supabase, req, limit, options)) ??
  (await overTotalLimit(supabase, limit, options));
