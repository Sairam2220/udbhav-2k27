import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  FileDown,
  FileUp,
  Kanban,
  LayoutDashboard,
  Presentation,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
  UserCheck,
  Wallet,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { isSupabaseConfigured } from "@/lib/supabase";
import { RoleLinks } from "@/components/admin/RoleLinks";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import {
  AdminShell,
  Alert,
  secondaryButtonClass,
  type NavItem,
} from "@/components/admin/AdminShell";
import {
  adminApi,
  type AdminData,
  type AdminMetrics,
  paymentApi,
  type CoordinatorRow,
  type QueueRow,
  type VerifierRow,
} from "@/lib/adminApi";
import { LEAD_ROLE, VERIFIER_ROLE } from "@/lib/adminLabels";
import { AnalyticsSection } from "@/components/admin/AnalyticsSection";
import { AuditSection } from "@/components/admin/AuditSection";
import { CoordinatorManagementSection } from "@/components/admin/CoordinatorManagementSection";
import { EvaluationSection } from "@/components/admin/EvaluationSection";
import { OperationsSection } from "@/components/admin/OperationsSection";
import { OverviewSection } from "@/components/admin/OverviewSection";
import { PaymentsSection } from "@/components/admin/PaymentsSection";
import { PaymentVerifiersSection } from "@/components/admin/PaymentVerifiersSection";
import { PptSubmissionsSection } from "@/components/admin/PptSubmissionsSection";
import { RegistrationsSection } from "@/components/admin/RegistrationsSection";
import { ReportsSection } from "@/components/admin/ReportsSection";
import {
  SETTINGS_TABS,
  SettingsSection,
  type SettingsTab,
} from "@/components/admin/SettingsSection";
import { TeamDetails } from "@/components/admin/TeamDetails";
import { HomeButtonVisibility } from "@/components/admin/HomeButtonVisibility";
import { TeamTaskBoard } from "@/components/admin/TeamTaskBoard";
import { TeamsSection } from "@/components/admin/TeamsSection";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "registrations", label: "Registrations", icon: UserPlus },
  { id: "payments", label: "Payment Verification", icon: Wallet },
  { id: "verifiers", label: `${VERIFIER_ROLE}s`, icon: UserCheck },
  { id: "teams", label: "Team Management", icon: Users },
  { id: "leads", label: LEAD_ROLE, icon: UserCog },
  { id: "taskboard", label: "Hackathon Task Board", icon: Kanban },
  { id: "evaluation", label: "PPT & Evaluation", icon: Presentation },
  { id: "submissions", label: "PPT Submissions", icon: FileUp },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "operations", label: "Technical Operations", icon: Activity },
  { id: "audit", label: "Audit Logs", icon: ScrollText },
  { id: "reports", label: "Reports", icon: FileDown },
  { id: "settings", label: "Settings", icon: Settings },
] as const satisfies readonly NavItem<string>[];
export type AdminSection = (typeof NAV)[number]["id"];

/** Old bookmarks keep working. */
const MOVED: Record<string, AdminSection> = {
  coordinators: "leads",
  domains: "analytics",
  "problem-statements": "analytics",
};
const EMPTY: AdminData = {
  teams: [],
  members: [],
  payments: [],
  submissions: [],
  drafts: [],
};
/** Sections that show the shared team and payment data. */
const DATA_SECTIONS: AdminSection[] = [
  "overview",
  "registrations",
  "payments",
  "teams",
  "evaluation",
];

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { user, isAdmin, loading, signOut } = useAdminAuth();

  // The address keeps the section, or the settings tab (#emails, #tasks, …).
  const [hash, setHash] = useState(() => window.location.hash.slice(1));
  const section: AdminSection = SETTINGS_TABS.includes(hash)
    ? "settings"
    : (NAV.find((n) => n.id === hash)?.id ?? MOVED[hash] ?? "overview");
  const go = useCallback((next: string) => {
    setHash(next);
    window.history.replaceState(null, "", `#${next}`);
  }, []);

  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [data, setData] = useState<AdminData>(EMPTY);
  const [leads, setLeads] = useState<CoordinatorRow[]>([]);
  const [queue, setQueue] = useState<QueueRow[] | null>(null);
  const [verifiers, setVerifiers] = useState<VerifierRow[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openTeam, setOpenTeam] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setDataLoading(true);
    const results = await Promise.all([
      paymentApi.queue(),
      adminApi.verifiersList(),
      adminApi.overview(),
      adminApi.export(),
      adminApi.coordinatorsList(),
    ]);
    setDataLoading(false);
    const [queueRes, verifiersRes, overviewRes, exportRes, leadsRes] = results;
    const failed = results.find((r) => !r.ok);
    if (queueRes.ok) setQueue(queueRes.data.payments);
    if (verifiersRes.ok) setVerifiers(verifiersRes.data.verifiers);
    setLoadError(
      failed && !failed.ok
        ? (failed.errors[0] ?? "Could not load admin data.")
        : null,
    );
    if (overviewRes.ok) setMetrics(overviewRes.data.metrics);
    if (exportRes.ok) setData(exportRes.data);
    if (leadsRes.ok) setLeads(leadsRes.data.coordinators);
  }, []);
  /** Counts saved changes, for sections that load their own data. */
  const [changes, setChanges] = useState(0);
  const refresh = () => {
    setChanges((n) => n + 1);
    void loadAll();
  };

  useEffect(() => {
    if (!loading && user && isAdmin) void loadAll();
  }, [loading, user, isAdmin, loadAll]);

  const leadsByDomain = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const lead of leads.filter((l) => l.is_active))
      for (const domain of lead.assigned_domains ?? [])
        map.set(domain, [...(map.get(domain) ?? []), lead.full_name]);
    return map;
  }, [leads]);

  if (loading) {
    return (
      <div className="admin-scope flex min-h-screen items-center justify-center bg-slate-950 px-5 text-sm text-slate-400">
        Checking admin session…
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="admin-scope flex min-h-screen items-center justify-center bg-slate-950 px-5">
        <p className="max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
          Supabase is not configured. Set VITE_SUPABASE_URL and
          VITE_SUPABASE_ANON_KEY to use the admin dashboard.
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={ROUTES.ADMIN_LOGIN} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="admin-scope flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 px-5 text-center text-slate-100">
        <ShieldCheck className="h-10 w-10 text-rose-300" aria-hidden="true" />
        <h1 className="font-display text-xl font-semibold text-white">
          Admin access required
        </h1>
        <p className="max-w-md text-sm text-slate-400">
          Your account is signed in but is not on the admin allow-list. Contact
          the project owner to be added to <code>admin_users</code>.
        </p>
        <RoleLinks userId={user.id} current="Admin" />
        <button
          type="button"
          onClick={async () => {
            await signOut();
            navigate(ROUTES.ADMIN_LOGIN, { replace: true });
          }}
          className="rounded-lg border border-slate-700 px-5 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <AdminShell
      nav={NAV.map((item) =>
        item.id === "payments"
          ? { ...item, badge: metrics?.payments.pendingVerification }
          : item,
      )}
      section={section}
      onSectionChange={go}
      role="Admin"
      email={user.email ?? ""}
      userId={user.id}
      onLogout={async () => {
        await signOut();
        navigate(ROUTES.ADMIN_LOGIN, { replace: true });
      }}
    >
      <div className="space-y-5">
        {loadError ? <Alert tone="error">{loadError}</Alert> : null}
        {DATA_SECTIONS.includes(section) ? (
          <div className="flex justify-end">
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
          <OverviewSection
            metrics={metrics}
            data={data}
            verifiers={verifiers}
            onNavigate={go}
          />
        ) : null}
        {section === "registrations" ? (
          <RegistrationsSection data={data} onOpenTeam={setOpenTeam} />
        ) : null}
        {section === "payments" ? (
          <PaymentsSection payments={queue} isAdmin onChanged={refresh} />
        ) : null}
        {section === "verifiers" ? <PaymentVerifiersSection /> : null}
        {section === "teams" ? (
          <TeamsSection
            data={data}
            onOpenTeam={setOpenTeam}
            onChanged={refresh}
          />
        ) : null}
        {section === "leads" ? (
          <CoordinatorManagementSection onChanged={refresh} />
        ) : null}
        {section === "taskboard" ? (
          <TeamTaskBoard
            api={adminApi}
            canAdd={false}
            header={(visible, reload) => (
              <HomeButtonVisibility
                button="taskBoard"
                visible={visible}
                onChanged={reload}
              />
            )}
          />
        ) : null}
        {section === "evaluation" ? (
          <EvaluationSection
            teams={data.teams}
            submissions={data.submissions}
            leadsByDomain={leadsByDomain}
            onOpenTeam={setOpenTeam}
          />
        ) : null}
        {section === "submissions" ? (
          <PptSubmissionsSection changes={changes} onOpenTeam={setOpenTeam} />
        ) : null}
        {section === "analytics" ? <AnalyticsSection /> : null}
        {section === "operations" ? (
          <OperationsSection load={adminApi.operations} />
        ) : null}
        {section === "audit" ? <AuditSection /> : null}
        {section === "reports" ? <ReportsSection /> : null}
        {section === "settings" ? (
          <SettingsSection
            tab={
              (SETTINGS_TABS.includes(hash) ? hash : "settings") as SettingsTab
            }
            onTabChange={go}
          />
        ) : null}
      </div>
      {openTeam ? (
        <TeamDetails
          teamId={openTeam}
          api={adminApi}
          isAdmin
          onClose={() => setOpenTeam(null)}
          onChanged={refresh}
        />
      ) : null}
    </AdminShell>
  );
}
