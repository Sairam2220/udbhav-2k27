import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  Info,
  ListChecks,
  LoaderCircle,
  Paperclip,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EnergyBoundary, EnergySparks } from "@/components/ui/EnergyField";
import { publicContentApi, formatDate, type PublicTask } from "@/lib/adminApi";

const PRIORITY_LABEL: Record<string, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

/**
 * Public Tasks page. Shows only Admin-approved tasks that are currently within
 * their start/end date window. Pending, rejected, draft, expired, withdrawn
 * tasks and all coordinator/approval internals are never returned here.
 */
export function TasksPage() {
  const [tasks, setTasks] = useState<PublicTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await publicContentApi.tasks();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load tasks.");
      return;
    }
    setTasks(res.data.tasks);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAttachment = async (task: PublicTask) => {
    setBusyId(task.id);
    setDownloadError(null);
    const res = await publicContentApi.taskAttachmentDownload(task.id);
    setBusyId(null);
    if (!res.ok) {
      setDownloadError(res.errors[0] ?? "Attachment is no longer available.");
      return;
    }
    window.location.href = res.data.url;
  };

  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      <section className="relative overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-28">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_78%_12%,rgba(36,110,76,0.38),rgba(8,44,28,0.2)_50%,transparent_80%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-30"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-tech-dots opacity-40"
          aria-hidden="true"
        />
        <EnergyBoundary />
        <EnergySparks
          sparks={[
            { left: "10%", top: "24%", size: 2, delay: "0s", duration: "5.4s" },
            {
              left: "82%",
              top: "30%",
              size: 2.5,
              delay: "1.6s",
              duration: "6.2s",
            },
            {
              left: "70%",
              top: "78%",
              size: 2,
              delay: "2.8s",
              duration: "5.8s",
            },
          ]}
        />

        <div className="relative mx-auto w-full max-w-5xl px-5 sm:px-8">
          <Breadcrumbs
            items={[{ label: "Home", to: ROUTES.HOME }, { label: "Tasks" }]}
          />

          <div className="animate-hero-enter inline-flex items-center gap-2.5 rounded-full border border-emerald-400/25 bg-emerald-950/45 px-4 py-1.5 backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-200 uppercase">
              UDBHAV 2K27 · Active Tasks
            </span>
          </div>

          <h1 className="animate-hero-enter-delay-1 mt-5 font-display text-4xl leading-[1.06] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl">
            Tasks for{" "}
            <span className="bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Participants
            </span>
          </h1>
          <p className="animate-hero-enter-delay-2 mt-4 max-w-2xl text-base leading-relaxed text-sage-muted">
            Currently active tasks published by the organisers. Expired tasks
            are removed automatically.
          </p>

          <div className="mt-10">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-sage-muted">
                <LoaderCircle
                  className="h-5 w-5 animate-spin text-emerald-300"
                  aria-hidden="true"
                />
                Loading tasks…
              </div>
            ) : error ? (
              <div className="surface-card rounded-3xl p-8 text-center">
                <Info
                  className="mx-auto h-10 w-10 text-emerald-400"
                  aria-hidden="true"
                />
                <p className="mt-4 text-sm text-sage-muted">{error}</p>
              </div>
            ) : tasks.length === 0 ? (
              <div className="surface-card rounded-3xl p-8 text-center sm:p-12">
                <ListChecks
                  className="mx-auto h-12 w-12 text-emerald-400"
                  aria-hidden="true"
                />
                <h2 className="mt-5 font-display text-2xl font-semibold text-sage-bright">
                  No active tasks right now
                </h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-sage-muted">
                  Approved tasks will appear here during their configured date
                  range.
                </p>
                <div className="mt-7 flex justify-center">
                  <Link
                    to={ROUTES.HOME}
                    className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                    Back to Home
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {downloadError ? (
                  <p role="alert" className="text-sm text-rose-300">
                    {downloadError}
                  </p>
                ) : null}
                {tasks.map((task) => (
                  <article
                    key={task.id}
                    className="relative overflow-hidden rounded-2xl border border-emerald-400/18 bg-[linear-gradient(160deg,rgba(9,24,17,0.82)_0%,rgba(4,12,8,0.9)_100%)] p-6 sm:p-7"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/60 to-transparent"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-medium tracking-[0.12em] text-emerald-200">
                        {task.taskCode}
                      </span>
                      <span className="rounded-full border border-emerald-400/20 bg-emerald-950/40 px-2.5 py-0.5 text-[11px] text-sage-muted">
                        {task.category}
                      </span>
                      {task.priority !== "normal" ? (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            task.priority === "urgent" ||
                            task.priority === "high"
                              ? "border-amber-400/40 bg-amber-500/10 text-amber-200"
                              : "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                          }`}
                        >
                          {PRIORITY_LABEL[task.priority] ?? task.priority}{" "}
                          priority
                        </span>
                      ) : null}
                    </div>

                    <h2 className="mt-3 font-display text-xl font-semibold tracking-tight text-sage-bright sm:text-2xl">
                      {task.title}
                    </h2>

                    {task.description ? (
                      <p className="mt-3 text-sm leading-relaxed text-sage-muted whitespace-pre-line">
                        {task.description}
                      </p>
                    ) : null}

                    {task.instructions ? (
                      <div className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-950/30 p-4">
                        <p className="font-mono text-[10px] tracking-[0.16em] text-emerald-300 uppercase">
                          Instructions
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-sage-bright/90 whitespace-pre-line">
                          {task.instructions}
                        </p>
                      </div>
                    ) : null}

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      {task.startDate || task.endDate ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-950/40 px-3 py-1.5 text-xs text-emerald-200">
                          <CalendarClock
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                          {task.startDate ? formatDate(task.startDate) : "Now"}
                          {" → "}
                          {task.endDate
                            ? formatDate(task.endDate)
                            : "No end date"}
                        </span>
                      ) : null}
                      {task.hasAttachment ? (
                        <button
                          type="button"
                          onClick={() => void handleAttachment(task)}
                          disabled={busyId === task.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white disabled:opacity-50"
                        >
                          {busyId === task.id ? (
                            <LoaderCircle
                              className="h-4 w-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Paperclip className="h-4 w-4" aria-hidden="true" />
                          )}
                          Download attachment
                        </button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
