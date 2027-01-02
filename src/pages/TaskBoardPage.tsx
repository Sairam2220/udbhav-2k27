import { useMemo, useState } from "react";
import {
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDot,
  type LucideIcon,
} from "lucide-react";
import { ActionLink } from "@/components/ui/ActionLink";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ROUTES } from "@/constants/routes";
import { EVENT_DOMAINS, findDomain } from "@/data/heroDomains";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useLoad } from "@/hooks/useLoad";
import {
  formatDateTime,
  publicContentApi,
  type PublicTeamTask,
} from "@/lib/adminApi";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TeamTaskStatus,
} from "@/lib/taskBoard";

const STATUS_STYLE: Record<TeamTaskStatus, [LucideIcon, string]> = {
  not_started: [Circle, "bg-slate-400/15 text-slate-200"],
  in_progress: [CircleDot, "bg-sky-400/15 text-sky-200"],
  completed: [CircleCheck, "bg-emerald-400/20 text-emerald-200"],
  blocked: [CircleAlert, "bg-rose-400/15 text-rose-200"],
};

const PAGE = 24;
const controlClass =
  "h-12 w-full rounded-xl border border-emerald-400/25 bg-emerald-950/60 px-4 text-sm text-sage-bright placeholder:text-sage-dim focus:border-emerald-300/70 focus:ring-2 focus:ring-emerald-400/30 focus:outline-none";

/**
 * Public, read-only Hackathon Task Board. The server refuses the request while
 * an admin hides the board, so opening this address directly shows no task.
 */
export function TaskBoardPage() {
  const { data, error, loading, reload } = useLoad(publicContentApi.taskBoard);
  useAutoRefresh(() => void reload(), 20_000);
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("");
  const [status, setStatus] = useState("");
  const [shown, setShown] = useState(PAGE);

  // A failed refresh must not leave a hidden board on screen.
  const tasks = useMemo(
    () => (error ? [] : (data?.tasks ?? [])),
    [data, error],
  );
  const domains = EVENT_DOMAINS.filter((d) =>
    tasks.some((t) => t.domainId === d.id),
  );
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        (!domain || t.domainId === domain) &&
        (!status || t.status === status) &&
        (!q ||
          t.teamName.toLowerCase().includes(q) ||
          t.teamId.toLowerCase().includes(q)),
    );
  }, [tasks, search, domain, status]);

  return (
    <section className="flex-1 pt-14 pb-20 sm:pt-20 sm:pb-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Breadcrumbs
          items={[
            { label: "Home", to: ROUTES.HOME },
            { label: "Hackathon Task Board" },
          ]}
        />
        <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Hackathon Task Board
        </h1>

        {error ? (
          <Notice
            title="The task board is not available"
            text="It is not open to visitors right now. Please check back later."
          />
        ) : !data ? (
          <p role="status" className="mt-12 text-sage-muted">
            {loading ? "Loading the task board…" : ""}
          </p>
        ) : tasks.length === 0 ? (
          <Notice
            title="No tasks yet"
            text="Team tasks appear here as soon as the event leads add them."
          />
        ) : (
          <>
            <p className="mt-4 max-w-2xl text-base text-sage-bright/85">
              What each team is working on, latest update first. This page
              refreshes by itself.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_16rem_12rem]">
              <input
                type="search"
                aria-label="Search by team name or Team ID"
                placeholder="Search by team name or Team ID"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShown(PAGE);
                }}
                className={`${controlClass} sm:col-span-2 lg:col-span-1`}
              />
              <select
                aria-label="Domain"
                value={domain}
                onChange={(e) => {
                  setDomain(e.target.value);
                  setShown(PAGE);
                }}
                className={controlClass}
              >
                <option value="">All domains</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setShown(PAGE);
                }}
                className={controlClass}
              >
                <option value="">All statuses</option>
                {Object.entries(TASK_STATUSES).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <p role="status" className="mt-5 text-sm text-sage-muted">
              {rows.length === 0
                ? "No tasks match your search."
                : `${rows.length} ${rows.length === 1 ? "task" : "tasks"}`}
            </p>
            {rows.length > 0 ? (
              <div className="surface-card mt-4 rounded-2xl">
                <div
                  aria-hidden="true"
                  className={`hidden border-b border-emerald-400/20 px-6 py-3 text-xs font-medium text-emerald-300 ${COLUMNS}`}
                >
                  <span>Team</span>
                  <span>Task</span>
                  <span>Work assigned</span>
                  <span>Work completed</span>
                  <span>Status</span>
                </div>
                <ul className="divide-y divide-emerald-400/15">
                  {rows.slice(0, shown).map((task) => (
                    <TaskLine key={task.id} task={task} />
                  ))}
                </ul>
              </div>
            ) : null}
            {rows.length > shown ? (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setShown(shown + PAGE)}
                  className="rounded-full border border-emerald-400/40 px-6 py-3 text-sm font-medium text-emerald-200 hover:border-emerald-300 hover:text-white"
                >
                  Show more
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

const COLUMNS =
  "lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_9.5rem] lg:gap-x-6";

function TaskLine({ task }: { task: PublicTeamTask }) {
  const [Icon, style] = STATUS_STYLE[task.status];
  return (
    <li
      className={`relative px-5 py-5 text-sm break-words sm:px-6 lg:py-4 ${COLUMNS}`}
    >
      <div className="pr-32 lg:pr-0">
        <p className="font-semibold text-emerald-200">{task.teamName}</p>
        <p className="mt-0.5 text-xs text-sage-muted">
          {task.teamId}
          <br />
          {findDomain(task.domainId)?.name ?? task.domainId}
        </p>
      </div>
      <div className="mt-3 lg:mt-0">
        <h2 className="font-semibold text-white">{task.title}</h2>
        {task.description ? (
          <p className="mt-1 whitespace-pre-line text-sage-bright/85">
            {task.description}
          </p>
        ) : null}
      </div>
      {(
        [
          ["Work assigned", task.workAssigned],
          ["Work completed", task.workCompleted],
        ] as const
      ).map(([label, text]) => (
        <div key={label} className="mt-3 lg:mt-0">
          <p className="text-xs text-sage-muted lg:sr-only">{label}</p>
          <p
            className={`whitespace-pre-line ${text ? "text-sage-bright" : "text-sage-dim"}`}
          >
            {text || "Nothing recorded yet"}
          </p>
        </div>
      ))}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 text-xs text-sage-muted lg:mt-0 lg:block lg:space-y-1.5">
        <span
          className={`absolute top-5 right-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold sm:right-6 lg:static ${style}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {TASK_STATUSES[task.status]}
        </span>
        <p>{TASK_PRIORITIES[task.priority]} priority</p>
        <p>Updated {formatDateTime(task.updatedAt)}</p>
      </div>
    </li>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="surface-card mt-10 rounded-2xl px-6 py-14 text-center">
      <h2 className="font-display text-2xl font-semibold text-white">
        {title}
      </h2>
      <p className="mx-auto mt-3 mb-7 max-w-md text-sage-muted">{text}</p>
      <ActionLink to={ROUTES.HOME} label="Back to Home" variant="outline" />
    </div>
  );
}
