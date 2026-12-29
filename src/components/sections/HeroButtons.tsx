import { ActionLink } from "@/components/ui/ActionLink";
import { ROUTES } from "@/constants/routes";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useLoad } from "@/hooks/useLoad";
import { publicContentApi } from "@/lib/adminApi";

/**
 * PPT Submission, Sample PPT and Hackathon Task Board below Register Now. An admin
 * switches each one on its own; nothing shows when that cannot be checked.
 */
export function HeroButtons() {
  const { data, error, reload } = useLoad(publicContentApi.homeButtons);
  useAutoRefresh(() => void reload(), 30_000);
  if (
    error ||
    !data ||
    (!data.samplePpt && !data.taskBoard && !data.pptSubmission)
  )
    return null;
  return (
    <div className="flex w-full flex-col items-center justify-center gap-3 sm:order-last sm:flex-row sm:flex-wrap sm:gap-4">
      {data.pptSubmission ? (
        <ActionLink
          to={ROUTES.PPT_SUBMISSION}
          label="PPT Submission"
          variant="outline"
          className="w-full max-w-72 sm:w-auto"
        />
      ) : null}
      {data.samplePpt ? (
        <ActionLink
          to={ROUTES.SAMPLE_PPT}
          label="Sample PPT"
          variant="outline"
          className="w-full max-w-72 sm:w-auto"
        />
      ) : null}
      {data.taskBoard ? (
        <ActionLink
          to={ROUTES.TASK_BOARD}
          label="Hackathon Task Board"
          variant="outline"
          className="w-full max-w-72 sm:w-auto"
        />
      ) : null}
    </div>
  );
}
