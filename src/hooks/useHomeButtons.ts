import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useLoad } from "@/hooks/useLoad";
import { publicContentApi } from "@/lib/adminApi";
import { ROUTES } from "@/constants/routes";

export interface HomeButton {
  to: string;
  /** One or two lines: the tabs on the left edge are narrow. */
  lines: readonly [string, string?];
}

/**
 * The optional buttons, in the order they stand below Know Your Payment Status:
 * the ones an admin shows, then the feature slot (Sample PPT or Tasks). Nothing
 * is shown when a setting cannot be read.
 */
export function useHomeButtons(): HomeButton[] {
  const shown = useLoad(publicContentApi.homeButtons);
  const feature = useLoad(publicContentApi.feature);
  useAutoRefresh(() => void shown.reload(), 30_000);
  useAutoRefresh(() => void feature.reload(), 60_000);

  const on = shown.error ? null : shown.data;
  const slot = feature.error ? "none" : (feature.data?.resolved ?? "none");
  const buttons: HomeButton[] = [];
  if (on?.pptSubmission)
    buttons.push({ to: ROUTES.PPT_SUBMISSION, lines: ["PPT", "Submission"] });
  if (on?.samplePpt || slot === "sample_ppt")
    buttons.push({ to: ROUTES.SAMPLE_PPT, lines: ["Sample PPT"] });
  if (on?.taskBoard)
    buttons.push({ to: ROUTES.TASK_BOARD, lines: ["Hackathon", "Task Board"] });
  if (slot === "tasks") buttons.push({ to: ROUTES.TASKS, lines: ["Tasks"] });
  return buttons;
}
