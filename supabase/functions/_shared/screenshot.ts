// UDBHAV 2K27 — payment screenshot checks and private storage, shared by the
// Round 1 (submit-registration) and Round 2 (submit-round2-payment) functions.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_SCREENSHOT_BYTES,
  detectImageMime,
} from "./validation.ts";

const BUCKET = "payment-screenshots";
const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/webp": "webp",
};

interface Screenshot {
  ok: true;
  bytes: Uint8Array;
  mime: string;
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Validate `screenshotBase64` / `screenshotMime` from a request's payment. */
export function readScreenshot(
  rawPayment: unknown,
): Screenshot | { ok: false; error: string } {
  const payment = (rawPayment ?? {}) as Record<string, unknown>;
  const base64 = payment.screenshotBase64;
  const claimedMime = payment.screenshotMime;
  if (typeof base64 !== "string" || !base64) {
    return { ok: false, error: "screenshot: payment screenshot is required." };
  }
  if (
    !ACCEPTED_IMAGE_TYPES.includes(
      claimedMime as (typeof ACCEPTED_IMAGE_TYPES)[number],
    )
  ) {
    return {
      ok: false,
      error: "screenshot: unsupported image type (PNG, JPEG or WebP only).",
    };
  }
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(base64);
  } catch {
    return { ok: false, error: "screenshot: invalid image data." };
  }
  if (bytes.byteLength > MAX_SCREENSHOT_BYTES) {
    return { ok: false, error: "screenshot: image must be 5 MB or smaller." };
  }
  // Store under the type the bytes really are, not the type the client claims.
  const mime = detectImageMime(bytes);
  if (!mime) {
    return {
      ok: false,
      error: "screenshot: the file is not a valid PNG, JPEG or WebP image.",
    };
  }
  return { ok: true, bytes, mime };
}

/** Upload to a random private path (never uses user input). Null on failure. */
export async function storeScreenshot(
  supabase: SupabaseClient,
  { bytes, mime }: Screenshot,
): Promise<string | null> {
  const id = crypto.randomUUID().replaceAll("-", "");
  const path = `registrations/${new Date().toISOString().slice(0, 10)}/${id}.${EXTENSIONS[mime] ?? "jpg"}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: mime, upsert: false });
  if (error) {
    console.error("screenshot upload failed", error);
    return null;
  }
  return path;
}

export async function removeScreenshot(
  supabase: SupabaseClient,
  path: string,
): Promise<void> {
  await supabase.storage.from(BUCKET).remove([path]);
}
