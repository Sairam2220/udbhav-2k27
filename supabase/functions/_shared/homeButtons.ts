// UDBHAV 2K27 — the optional home page buttons below Register Now.
// Each has its own switch in homepage_feature. Hidden is the default, and also
// the answer whenever the settings cannot be read.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { writeAudit, type Actor } from "./audit.ts";
import { errorResponse, jsonResponse } from "./cors.ts";

const COLUMNS = {
  samplePpt: "sample_ppt_visible",
  taskBoard: "task_board_visible",
  pptSubmission: "ppt_submission_visible",
} as const;
type HomeButton = keyof typeof COLUMNS;
const isHomeButton = (value: unknown): value is HomeButton =>
  typeof value === "string" && Object.hasOwn(COLUMNS, value);

/** A button is shown only when its setting was read and is exactly true. */
export async function homeButtons(
  admin: SupabaseClient,
): Promise<Record<HomeButton, boolean>> {
  const { data, error } = await admin
    .from("homepage_feature")
    // Every column, so a setting that is not in the database yet reads as off.
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) console.error("home button settings", error.message);
  // One unreadable setting means none of them can be trusted.
  const read =
    !error &&
    typeof data?.sample_ppt_visible === "boolean" &&
    typeof data.task_board_visible === "boolean";
  return {
    samplePpt: read && data.sample_ppt_visible === true,
    taskBoard: read && data.task_board_visible === true,
    pptSubmission: read && data.ppt_submission_visible === true,
  };
}

/** Admin only: change one switch. The other one and all content stay as is. */
export async function setHomeButton(
  admin: SupabaseClient,
  actor: Actor,
  button: unknown,
  visible: unknown,
): Promise<Response> {
  if (!isHomeButton(button))
    return errorResponse(
      "button must be samplePpt, taskBoard or pptSubmission.",
      422,
    );
  if (typeof visible !== "boolean")
    return errorResponse("visible must be true or false.", 422);
  const previous = await homeButtons(admin);
  const { error } = await admin
    .from("homepage_feature")
    .upsert(
      { id: 1, [COLUMNS[button]]: visible, updated_by: actor.id },
      { onConflict: "id" },
    );
  if (error) return errorResponse("Could not save the visibility.", 500);
  if (previous[button] !== visible)
    await writeAudit(
      admin,
      actor,
      `${COLUMNS[button].replace(/_visible$/, "")}_visibility_changed`,
      "homepage_feature",
      "1",
      {
        previous: { shown_on_home_page: previous[button] },
        next: { shown_on_home_page: visible },
      },
    );
  return jsonResponse({ ok: true, ...previous, [button]: visible });
}
