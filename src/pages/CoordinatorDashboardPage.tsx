import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  ClipboardList,
  Kanban,
  LayoutDashboard,
  Presentation,
  RefreshCw,
  Users,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useCoordinatorAuth } from "@/hooks/useCoordinatorAuth";
import {
  AdminCard,
  AdminShell,
  Alert,
  EmptyState,
  StatCard,
  secondaryButtonClass,
  type NavItem,
} from "@/components/admin/AdminShell";
import { LeadAnalytics } from "@/components/admin/AnalyticsSection";
import { CoordinatorTeams } from "@/components/admin/CoordinatorTeams";
import { EvaluationSection } from "@/components/admin/EvaluationSection";
import { LeadTasks } from "@/components/admin/LeadTasks";
import { OperationsSection } from "@/components/admin/OperationsSection";
import { TeamDetails } from "@/components/admin/TeamDetails";
import { TeamTaskBoard } from "@/components/admin/TeamTaskBoard";
import {
  coordinatorApi,
  type CoordinatorProfile,
  type CoordinatorTaskRow,
  type CoordinatorTeamRow,
} from "@/lib/adminApi";
import { LEAD_ROLE, domainName } from "@/lib/adminLabels";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "teams", label: "Teams", icon: Users },
  { id: "taskboard", label: "Hackathon Task Board", icon: Kanban },
  { id: "evaluation", label: "PPT & Evaluation", icon: Presentation },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "operations", label: "Technical Operations", icon: Activity },
  { id: "tasks", label: "Tasks", icon: ClipboardList },
] as const satisfies readonly NavItem<string>[];
type Section = (typeof NAV)[number]["id"];

/**
 * The one dashboard of the combined Lab Lead / Tech Lead role. Every number
 * comes from coordinator-api, which limits it to the assigned domains and
 * never returns payment records.
 */
export function CoordinatorDashboardPage() {
  const navigate = useNavigate();
  const { user, isCoordinator, isAdmin, loading, signOut } =
    useCoordinatorAuth();
  const [section, setSection] = useState<Section>(
    () =>
      NAV.find((n) => n.id === window.location.hash.slice(1))?.id ?? "overview",
  );
  const go = (next: Section) => {
    setSection(next);
    window.history.replaceState(null, "", `#${next}`);
  };
  const [profile, setProfile] = useState<CoordinatorProfile | null>(null);
  const [teams, setTeams] = useState<CoordinatorTeamRow[]>([]);
  const [tasks, setTasks] = useState<CoordinatorTaskRow[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openTeam, setOpenTeam] = useState<string | null>(null);

  const load = useCallback(async () => {
    setDataLoading(true);
    const [meRes, teamsRes, tasksRes] = await Promise.all([
      coordinatorApi.me(),
      coordinatorApi.teamsList(),
      coordinatorApi.tasksList(),
    ]);
    setDataLoading(false);
    const failed = [meRes, teamsRes, tasksRes].find((r) => !r.ok);
    setError(
      failed && !failed.ok
        ? (failed.errors[0] ?? "Could not load your dashboard.")
        : null,
    );
    if (meRes.ok) setProfile(meRes.data.coordinator);
    if (teamsRes.ok) setTeams(teamsRes.data.teams);
    if (tasksRes.ok) setTasks(tasksRes.data.tasks);
  }, []);
  const refresh = () => void load();

  useEffect(() => {
    if (!loading && user && isCoordinator) void load();
  }, [loading, user, isCoordinator, load]);

  if (loading) {
    return (
      <div className="admin-scope flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Checking your session…
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="admin-scope flex min-h-screen items-center justify-center bg-slate-950 px-5">
        <p className="max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
          Supabase is not configured. Sign-in is unavailable.
        </p>
      </div>
    );
  }

  if (!user || !isCoordinator) {
    if (user && isAdmin) {
      // An admin who is not a lead as well: only a lead row opens this page.
      return (
        <div className="admin-scope flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 px-5 text-center text-slate-100">
          <h1 className="font-display text-xl font-semibold text-white">
            Admin account detected
          </h1>
          <p className="max-w-md text-sm text-slate-400">
            This is the {LEAD_ROLE} dashboard. Admin accounts use the Admin
            Console.
          </p>
          <a
            href={ROUTES.ADMIN_DASHBOARD}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-400"
          >
            Go to Admin Console
          </a>
        </div>
      );
    }
    return <Navigate to={ROUTES.TASK_ADDER_LOGIN} replace />;
  }

  const domains = profile?.assigned_domains ?? [];
  const confirmed = teams.filter((t) => t.stage === "CONFIRMED");
  const received = teams.filter((t) => t.submission);
  const completed = received.filter(
    (t) => t.submission!.evaluation_status === "completed",
  );
  const missing = confirmed.filter((t) => !t.submission).length;

  return (
    <AdminShell
      nav={NAV}
      section={section}
      onSectionChange={go}
      role={LEAD_ROLE}
      email={user.email ?? ""}
      userId={user.id}
      onLogout={async () => {
        await signOut();
        navigate(ROUTES.TASK_ADDER_LOGIN, { replace: true });
      }}
    >
      <div className="space-y-5">
        {error ? <Alert tone="error">{error}</Alert> : null}
        {profile && domains.length === 0 ? (
          <Alert tone="info">
            No domains are assigned to you yet. Ask an admin for access.
          </Alert>
        ) : null}
        {["overview", "teams", "evaluation"].includes(section) ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-300">
              {domains.map(domainName).join(", ")}
            </p>
            <button
              type="button"
              onClick={refresh}
              disabled={dataLoading}
              className={secondaryButtonClass}
            >
              <RefreshCw
                className={`h-4 w-4 ${dataLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        ) : null}

        {section === "overview" ? (
          !profile ? (
            <EmptyState>Loading…</EmptyState>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard
                  large
                  tone="good"
                  label="Confirmed teams"
                  value={String(confirmed.length)}
                  hint={`${teams.length - confirmed.length} submitted, not confirmed`}
                />
                <StatCard
                  large
                  tone={received.length > completed.length ? "waiting" : "good"}
                  label="PPTs to evaluate"
                  value={String(received.length - completed.length)}
                  hint={`${completed.length} of ${received.length} received are evaluated`}
                />
                <StatCard
                  large
                  tone={missing ? "waiting" : "default"}
                  label="PPTs pending"
                  value={String(missing)}
                  hint="Confirmed teams without a PPT"
                />
              </div>
              <AdminCard title="By domain">
                {domains.length === 0 ? (
                  <EmptyState>No domains assigned.</EmptyState>
                ) : (
                  <ul className="divide-y divide-slate-800">
                    {domains.map((id) => {
                      const count = (list: CoordinatorTeamRow[]) =>
                        list.filter((t) => t.domain_id === id).length;
                      return (
                        <li
                          key={id}
                          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm first:pt-0 last:pb-0"
                        >
                          <span className="font-medium text-white">
                            {domainName(id)}
                          </span>
                          <span className="text-slate-300 tabular-nums">
                            {count(confirmed)} confirmed, {count(received)} PPTs
                            received, {count(completed)} evaluated,{" "}
                            {count(
                              teams.filter((t) => t.submission?.recommended),
                            )}{" "}
                            recommended
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </AdminCard>
            </>
          )
        ) : null}
        {section === "teams" ? (
          <CoordinatorTeams
            teams={teams}
            domains={domains}
            onOpenTeam={setOpenTeam}
          />
        ) : null}
        {section === "taskboard" ? (
          <TeamTaskBoard api={coordinatorApi} canAdd />
        ) : null}
        {section === "evaluation" ? (
          <EvaluationSection
            teams={teams}
            submissions={received.map((t) => t.submission!)}
            onOpenTeam={setOpenTeam}
          />
        ) : null}
        {section === "analytics" ? <LeadAnalytics domains={domains} /> : null}
        {section === "operations" ? (
          <OperationsSection load={coordinatorApi.operations} />
        ) : null}
        {section === "tasks" ? (
          <LeadTasks tasks={tasks} loading={dataLoading} onChanged={refresh} />
        ) : null}
      </div>
      {openTeam ? (
        <TeamDetails
          teamId={openTeam}
          api={coordinatorApi}
          isAdmin={false}
          onClose={() => setOpenTeam(null)}
          onChanged={refresh}
        />
      ) : null}
    </AdminShell>
  );
}
