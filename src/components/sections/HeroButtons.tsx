import { ActionLink } from "@/components/ui/ActionLink";
import { ROUTES } from "@/constants/routes";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useLoad } from "@/hooks/useLoad";
import { publicContentApi } from "@/lib/adminApi";

/**
 * Sample PPT and Hackathon Task Board, directly below Register Now. An admin
 * switches each one on its own; nothing shows when that cannot be checked.
 */
export function HeroButtons() {
  const { data, error, reload } = useLoad(publicContentApi.homeButtons);
  useAutoRefresh(() => void reload(), 30_000);
  if (error || !data || (!data.samplePpt && !data.taskBoard)) return null;
  return (
    <div className="flex w-full flex-col items-center justify-center gap-3 sm:order-last sm:flex-row sm:gap-4">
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
