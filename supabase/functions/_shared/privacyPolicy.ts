// UDBHAV 2K27 — the Privacy Policy text. Anyone may read the latest version
// (public-content); only an admin may publish one (admin-api). The text is
// plain text: the website never shows it as HTML.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, jsonResponse } from "./cors.ts";

const TABLE = "privacy_policy_versions";
const MAX_SECTIONS = 40;
const MAX_TITLE = 120;
const MAX_BODY = 5000;

interface Section {
  title: string;
  body: string;
}

const latest = (admin: SupabaseClient, columns: string) =>
  admin
    .from(TABLE)
    .select(columns)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

/** Version 0 with no sections: nothing published yet, use the built-in text. */
export async function readPrivacyPolicy(
  admin: SupabaseClient,
): Promise<Response> {
  const { data, error } = await latest(admin, "version, sections, created_at");
  if (error) return errorResponse("Could not load the Privacy Policy.", 500);
  const row = data as unknown as {
    version: number;
    sections: Section[];
    created_at: string;
  } | null;
  return jsonResponse({
    ok: true,
    version: row?.version ?? 0,
    sections: row?.sections ?? null,
    updatedAt: row?.created_at ?? null,
  });
}

/** Plain text without control characters. Line breaks only where allowed. */
const clean = (value: unknown, lines: boolean) =>
  typeof value === "string"
    ? value
        .replace(/\r\n?/g, "\n")
        // deno-lint-ignore no-control-regex
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
        .replace(/\n/g, lines ? "\n" : " ")
        .trim()
    : "";

function readSections(value: unknown): Section[] | string {
  if (!Array.isArray(value) || value.length < 1)
    return "The Privacy Policy needs at least one section.";
  if (value.length > MAX_SECTIONS)
    return `Use at most ${MAX_SECTIONS} sections.`;
  const sections: Section[] = [];
  for (const [i, raw] of value.entries()) {
    const title = clean(raw?.title, false);
    const body = clean(raw?.body, true);
    if (!title || !body) return `Section ${i + 1}: enter a heading and a text.`;
    if (title.length > MAX_TITLE)
      return `Section ${i + 1}: the heading can have at most ${MAX_TITLE} characters.`;
    if (body.length > MAX_BODY)
      return `Section ${i + 1}: the text can have at most ${MAX_BODY} characters.`;
    sections.push({ title, body });
  }
  return sections;
}

/** Admin only. `version` is the one the admin was editing. */
export async function publishPrivacyPolicy(
  admin: SupabaseClient,
  actor: Actor,
  body: Record<string, unknown>,
): Promise<Response> {
  const sections = readSections(body.sections);
  if (typeof sections === "string") return errorResponse(sections, 422);
  const conflict = () =>
    errorResponse(
      "Another admin published a newer version. Reload it before you publish.",
      409,
    );
  const current = await latest(admin, "version");
  if (current.error)
    return errorResponse("Could not load the Privacy Policy.", 500);
  const version =
    (current.data as unknown as { version: number } | null)?.version ?? 0;
  if (body.version !== version) return conflict();
  const { error } = await admin.from(TABLE).insert({
    version: version + 1,
    sections,
    created_by: actor.id,
    created_by_email: actor.email,
  });
  if (error?.code === "23505") return conflict();
  if (error) return errorResponse("Could not publish the Privacy Policy.", 500);
  await writeAudit(
    admin,
    actor,
    "privacy_policy_published",
    TABLE,
    String(version + 1),
    { details: { sections: sections.length } },
  );
  return await readPrivacyPolicy(admin);
}
