import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Clock3,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import {
  AdminShell,
  AdminCard,
  StatCard,
  Alert,
  type AdminSection,
} from "@/components/admin/AdminShell";
import {
  adminApi,
  type AdminMemberRow,
  type AdminOverviewStats,
  type AdminPaymentRow,
  type AdminTeamRow,
  paymentsByTeam,
} from "@/lib/adminApi";
import { findDomain } from "@/data/heroDomains";
import {
  FEE_PER_MEMBER,
  PAYMENT_STATUS_LABELS,
  REGISTRATION_DEADLINE_LABEL,
  ROUND_2_TEAM_FEE,
  formatInr,
  isRegistrationClosed,
  type PaymentStatus,
} from "@/lib/registration/data";
import { RegistrationsSection } from "@/components/admin/RegistrationsSection";
import { PaymentsSection } from "@/components/admin/PaymentsSection";
import { AnalyticsSection } from "@/components/admin/AnalyticsSection";
import { SamplePptSection } from "@/components/admin/SamplePptSection";
import { TaskManagementSection } from "@/components/admin/TaskManagementSection";
import { CertificateManagementSection } from "@/components/admin/CertificateManagementSection";
import { EmailManagementSection } from "@/components/admin/EmailManagementSection";
import { CoordinatorManagementSection } from "@/components/admin/CoordinatorManagementSection";
import { HomepageFeatureSection } from "@/components/admin/HomepageFeatureSection";
import { SettingsSection } from "@/components/admin/SettingsSection";

export interface AdminData {
  teams: AdminTeamRow[];
  members: AdminMemberRow[];
  payments: AdminPaymentRow[];
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { user, isAdmin, loading, signOut } = useAdminAuth();

  const [section, setSection] = useState<AdminSection>(() => {
    const hash = window.location.hash.replace("#", "");
    const valid: AdminSection[] = [
      "overview",
      "registrations",
      "payments",
      "domains",
      "problem-statements",
      "ppt",
      "tasks",
      "certificates",
      "emails",
      "coordinators",
      "homepage",
      "settings",
    ];
    return (valid as string[]).includes(hash)
      ? (hash as AdminSection)
      : "overview";
  });

  const handleSectionChange = useCallback((next: AdminSection) => {
    setSection(next);
    window.history.replaceState(null, "", `#${next}`);
  }, []);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [data, setData] = useState<AdminData>({
    teams: [],
    members: [],
    payments: [],
  });
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setDataLoading(true);
    setLoadError(null);
    const [overviewRes, exportRes] = await Promise.all([
      adminApi.overview(),
      adminApi.export(),
    ]);
    if (!overviewRes.ok || !exportRes.ok) {
      setLoadError(
        (!overviewRes.ok ? overviewRes.errors[0] : null) ??
          (!exportRes.ok ? exportRes.errors[0] : null) ??
          "Could not load admin data.",
      );
      setDataLoading(false);
      return;
    }
    setStats(overviewRes.data.stats);
    setData({
      teams: exportRes.data.teams,
      members: exportRes.data.members,
      payments: exportRes.data.payments,
    });
    setDataLoading(false);
  }, []);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      void loadAll();
    }
  }, [loading, user, isAdmin, loadAll, refreshTick]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-5 text-sm text-slate-400">
        Checking admin session…
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-5">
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
    <AdminShell section={section} onSectionChange={handleSectionChange}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-400">
            Signed in as{" "}
            <span className="font-medium text-slate-200">{user.email}</span>
          </p>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={dataLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${dataLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>

        {loadError ? <Alert tone="error">{loadError}</Alert> : null}

        {section === "overview" ? (
          <OverviewSection
            stats={stats}
            data={data}
            onNavigate={handleSectionChange}
          />
        ) : null}

        {section === "registrations" ? (
          <RegistrationsSection
            data={data}
            onRefresh={() => setRefreshTick((t) => t + 1)}
          />
        ) : null}

        {section === "payments" ? (
          <PaymentsSection
            data={data}
            onChanged={() => setRefreshTick((t) => t + 1)}
          />
        ) : null}

        {section === "domains" ? (
          <AnalyticsSection
            mode="domains"
            teams={data.teams}
            members={data.members}
            payments={data.payments}
          />
        ) : null}

        {section === "problem-statements" ? (
          <AnalyticsSection
            mode="problem-statements"
            teams={data.teams}
            members={data.members}
            payments={data.payments}
          />
        ) : null}

        {section === "ppt" ? <SamplePptSection /> : null}

        {section === "tasks" ? <TaskManagementSection /> : null}

        {section === "certificates" ? <CertificateManagementSection /> : null}

        {section === "emails" ? <EmailManagementSection /> : null}

        {section === "coordinators" ? <CoordinatorManagementSection /> : null}

        {section === "homepage" ? <HomepageFeatureSection /> : null}

        {section === "settings" ? <SettingsSection /> : null}
      </div>
    </AdminShell>
  );
}

/* ------------------------------------------------------------------ */
/* Overview                                                             */
/* ------------------------------------------------------------------ */

function OverviewSection({
  stats,
  data,
  onNavigate,
}: {
  stats: AdminOverviewStats | null;
  data: AdminData;
  onNavigate: (s: AdminSection) => void;
}) {
  const recentTeams = useMemo(
    () =>
      [...data.teams]
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, 6),
    [data.teams],
  );
  const paymentByTeam = useMemo(
    () => paymentsByTeam(data.payments, 1),
    [data.payments],
  );
  const leaderByTeam = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of data.members)
      if (m.member_number === 1) map.set(m.team_id, m.full_name);
    return map;
  }, [data.members]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Registered Teams"
          value={String(stats?.totalTeams ?? data.teams.length)}
          icon={Users}
          tone="emerald"
        />
        <StatCard
          label="Total Participants"
          value={String(stats?.totalParticipants ?? data.members.length)}
          icon={Users}
          tone="sky"
        />
        <StatCard
          label="Pending Payments"
          value={String(stats?.pendingPayments ?? 0)}
          icon={Clock3}
          tone="amber"
          hint="Pending + under review"
        />
        <StatCard
          label="Approved Payments"
          value={String(stats?.approvedPayments ?? 0)}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Rejected Payments"
          value={String(stats?.rejectedPayments ?? 0)}
          icon={XCircle}
          tone="rose"
        />
        <StatCard
          label="Total Revenue (Approved)"
          value={`₹${(stats?.totalRevenue ?? 0).toLocaleString("en-IN")}`}
          icon={IndianRupee}
          tone="emerald"
          hint={`Round 1 ₹${(stats?.round1Revenue ?? 0).toLocaleString("en-IN")} · Round 2 ₹${(stats?.round2Revenue ?? 0).toLocaleString("en-IN")}`}
        />
      </div>

      <p className="rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-4 text-sm text-slate-300">
        Registration {isRegistrationClosed() ? "closed" : "closes"} on{" "}
        <strong className="font-semibold text-white">
          {REGISTRATION_DEADLINE_LABEL}
        </strong>
        . Round 1 fee: {formatInr(FEE_PER_MEMBER)} per member. Round 2 fee:{" "}
        {formatInr(ROUND_2_TEAM_FEE)} per team.
      </p>

      <AdminCard
        title="Recent Registrations"
        subtitle="Latest teams submitted through the public registration form."
        actions={
          <button
            type="button"
            onClick={() => onNavigate("registrations")}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            View all teams
          </button>
        }
      >
        {recentTeams.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            No registrations yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="py-2 pr-4 font-medium">Team ID</th>
                  <th className="py-2 pr-4 font-medium">Team Name</th>
                  <th className="py-2 pr-4 font-medium">Leader</th>
                  <th className="py-2 pr-4 font-medium">Domain</th>
                  <th className="py-2 pr-4 font-medium">Round 1 Payment</th>
                </tr>
              </thead>
              <tbody>
                {recentTeams.map((t) => {
                  const pay = paymentByTeam.get(t.id);
                  return (
                    <tr
                      key={t.id}
                      className="border-b border-slate-800/60 last:border-0"
                    >
                      <td className="py-2.5 pr-4 font-mono text-xs text-emerald-300">
                        {t.team_id}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-200">
                        {t.team_name}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-400">
                        {leaderByTeam.get(t.id) ?? "—"}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-400">
                        {findDomain(t.domain_id)?.shortName ?? t.domain_id}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-400">
                        {PAYMENT_STATUS_LABELS[
                          pay?.payment_status as PaymentStatus
                        ] ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <AdminCard title="Quick Actions">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickAction
            label="Registration Management"
            onClick={() => onNavigate("registrations")}
            icon={Users}
          />
          <QuickAction
            label="Payment Management"
            onClick={() => onNavigate("payments")}
            icon={Wallet}
          />
          <QuickAction
            label="Sample PPT Management"
            onClick={() => onNavigate("ppt")}
            icon={CheckCircle2}
          />
          <QuickAction
            label="Homepage Feature Control"
            onClick={() => onNavigate("homepage")}
            icon={ShieldCheck}
          />
        </div>
      </AdminCard>
    </div>
  );
}

function QuickAction({
  label,
  onClick,
  icon: Icon,
}: {
  label: string;
  onClick: () => void;
  icon: typeof Users;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-left text-sm font-medium text-slate-200 transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/5"
    >
      <Icon className="h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
      {label}
    </button>
  );
}
