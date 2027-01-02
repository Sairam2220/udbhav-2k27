// UDBHAV 2K27 — the invite links of the two WhatsApp groups. Anyone may read
// them (public-content); only an admin may save them (admin-api).

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, jsonResponse } from "./cors.ts";

const GROUPS = {
  captains: "Avengers Command Center",
  avengers: "Avengers Assemble",
} as const;
type Group = keyof typeof GROUPS;

/** The plain invite link, null for an empty field, undefined when not valid. */
export function inviteLink(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (!text) return null;
  // WhatsApp also shares links with /invite/ or with ?mode=… at the end.
  const code = text.match(
    /^https:\/\/chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]{10,40})\/?(?:\?[\w=&%.-]*)?$/,
  )?.[1];
  return code ? `https://chat.whatsapp.com/${code}` : undefined;
}

async function load(admin: SupabaseClient) {
  const { data, error } = await admin
    .from("homepage_feature")
    .select(
      "whatsapp_captains_url, whatsapp_avengers_url, whatsapp_links_saved_at",
    )
    .eq("id", 1)
    .maybeSingle();
  if (error) {
    console.error("whatsapp links", error.message);
    return null;
  }
  return {
    captains: (data?.whatsapp_captains_url ?? null) as string | null,
    avengers: (data?.whatsapp_avengers_url ?? null) as string | null,
    /** Null: never saved, so the website uses its own settings. */
    savedAt: (data?.whatsapp_links_saved_at ?? null) as string | null,
  };
}

export async function readWhatsAppLinks(
  admin: SupabaseClient,
): Promise<Response> {
  const links = await load(admin);
  return links
    ? jsonResponse({ ok: true, ...links })
    : errorResponse("Could not load the WhatsApp links.", 500);
}

/** Admin only. An empty field takes the link off the website. */
export async function saveWhatsAppLinks(
  admin: SupabaseClient,
  actor: Actor,
  body: Record<string, unknown>,
): Promise<Response> {
  const next = {} as Record<Group, string | null>;
  for (const group of Object.keys(GROUPS) as Group[]) {
    const link = inviteLink(body[group]);
    if (link === undefined)
      return errorResponse(
        `${GROUPS[group]}: enter a WhatsApp invite link that starts with https://chat.whatsapp.com/`,
        422,
      );
    next[group] = link;
  }
  if (next.captains && next.captains === next.avengers)
    return errorResponse("Both groups have the same link.", 422);
  const before = await load(admin);
  if (!before) return errorResponse("Could not save the WhatsApp links.", 500);
  const { error } = await admin.from("homepage_feature").upsert(
    {
      id: 1,
      whatsapp_captains_url: next.captains,
      whatsapp_avengers_url: next.avengers,
      whatsapp_links_saved_at: new Date().toISOString(),
      updated_by: actor.id,
    },
    { onConflict: "id" },
  );
  if (error) return errorResponse("Could not save the WhatsApp links.", 500);
  const changed = (Object.keys(GROUPS) as Group[]).filter(
    (group) => before[group] !== next[group],
  );
  if (changed.length)
    await writeAudit(
      admin,
      actor,
      "whatsapp_links_changed",
      "homepage_feature",
      "1",
      // Which group, not the link: an invite is as good as a key to the group.
      {
        details: {
          note: changed
            .map(
              (g) => `${GROUPS[g]}: ${next[g] ? "link set" : "link removed"}`,
            )
            .join(", "),
        },
      },
    );
  return await readWhatsAppLinks(admin);
}
