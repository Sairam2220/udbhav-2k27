// UDBHAV 2K27 — the public address of the website, used in emails and checks.

/** Another address can be set with the secret SITE_URL, without new code. */
export const SITE_URL = (
  Deno.env.get("SITE_URL") || "https://srkrcsi.online"
).replace(/\/+$/, "");
