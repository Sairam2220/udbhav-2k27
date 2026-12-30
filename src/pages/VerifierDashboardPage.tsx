import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  CircleCheck,
  CircleX,
  History,
  LayoutDashboard,
  Mail,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  AdminCard,
  AdminShell,
  Alert,
  EmptyState,
  StatCard,
  secondaryButtonClass,
  type NavItem,
} from "@/components/admin/AdminShell";
import { AuditTimeline } from "@/components/admin/AuditTimeline";
import { EmailHistory } from "@/components/admin/EmailHistory";
import { Pager } from "@/components/admin/Pager";
import {
  PaymentsSection,
  emailDue,
  queueStatus,
  type QueueStatus,
} from "@/components/admin/PaymentsSection";
import { ROUTES } from "@/constants/routes";
import { useLoad } from "@/hooks/useLoad";
import { useVerifierAuth } from "@/hooks/useVerifierAuth";
import { formatDateTime, paymentApi, type QueueRow } from "@/lib/adminApi";
import { VERIFIER_ROLE } from "@/lib/adminLabels";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "queue", label: "Payment Queue", icon: Wallet },
  { id: "verified", label: "Verified Payments", icon: CircleCheck },
  { id: "rejected", label: "Rejected Payments", icon: CircleX },
  { id: "emails", label: "Email History", icon: Mail },
  { id: "activity", label: "My Activity", icon: History },
] as const satisfies readonly NavItem<string>[];
type Section = (typeof NAV)[number]["id"];

/** The Payment Verifier dashboard: payments and their emails, nothing else. */
export function VerifierDashboardPage() {
  const navigate = useNavigate();
  const { user, isVerifier, loading, signOut } = useVerifierAuth();
  if (loading)
    return (
      <div className="admin-scope flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Checking your session…
      </div>
    );
  if (!user || !isVerifier)
    return <Navigate to={ROUTES.VERIFIER_LOGIN} replace />;
  return (
    <Dashboard
      email={user.email ?? ""}
      userId={user.id}
      onLogout={async () => {
        await signOut();
        navigate(ROUTES.VERIFIER_LOGIN, { replace: true });
      }}
    />
  );
}

function Dashboard({
  email,
  userId,
  onLogout,
}: {
  email: string;
  userId: string;
  onLogout: () => void;
}) {
  const [section, setSection] = useState<Section>(
    () =>
      NAV.find((n) => n.id === window.location.hash.slice(1))?.id ?? "overview",
  );
  const go = useCallback((next: Section) => {
    setSection(next);
    window.history.replaceState(null, "", `#${next}`);
  }, []);
  // Records the sign-in time shown to admins.
  useEffect(() => void paymentApi.me(), []);
  const { data, error, loading, reload } = useLoad(paymentApi.queue);
  const payments = data?.payments ?? null;
  const count = (status: QueueStatus) =>
    payments?.filter((p) => queueStatus(p) === status).length ?? 0;
  const waiting = count("pending") + count("under_review");

  return (
    <AdminShell
      nav={NAV.map((item) =>
        item.id === "queue" ? { ...item, badge: waiting } : item,
      )}
      section={section}
      onSectionChange={go}
      role={VERIFIER_ROLE}
      email={email}
      userId={userId}
      onLogout={onLogout}
    >
      <div className="space-y-5">
        {error ? <Alert tone="error">{error}</Alert> : null}
        {section === "emails" || section === "activity" ? null : (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void reload()}
              disabled={loading}
              className={secondaryButtonClass}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        )}
        {section === "overview" ? (
          payments ? (
            <Overview
              payments={payments}
              count={count}
              email={email}
              onOpenQueue={() => go("queue")}
            />
          ) : error ? null : (
            <EmptyState>Loading the payments…</EmptyState>
          )
        ) : null}
        {section === "queue" ||
        section === "verified" ||
        section === "rejected" ? (
          <PaymentsSection
            key={section}
            payments={payments}
            isAdmin={false}
            only={section === "queue" ? undefined : section}
            onChanged={() => void reload()}
          />
        ) : null}
        {section === "emails" ? <EmailHistory /> : null}
        {section === "activity" ? <MyActivity /> : null}
      </div>
    </AdminShell>
  );
}

const indianDay = (iso: string | number) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function Overview({
  payments,
  count,
  email,
  onOpenQueue,
}: {
  payments: QueueRow[];
  count: (status: QueueStatus) => number;
  email: string;
  onOpenQueue: () => void;
}) {
  const emails = useLoad(() =>
    paymentApi.emailHistory({ page: 1, status: "sent" }),
  );
  const today = payments.filter(
    (p) => p.reviewed_at && indianDay(p.reviewed_at) === indianDay(Date.now()),
  );
  const due = payments.filter(emailDue).length;
  const next = payments
    .filter((p) => ["pending", "under_review"].includes(queueStatus(p)))
    .sort((a, b) => a.submitted_at.localeCompare(b.submitted_at));
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="Pending verification"
          value={String(count("pending"))}
          tone={count("pending") ? "waiting" : "default"}
          hint="Not opened yet"
        />
        <StatCard
          label="Under review"
          value={String(count("under_review"))}
          hint="Opened, not decided"
        />
        <StatCard
          label="Verified"
          value={String(count("verified"))}
          tone="good"
        />
        <StatCard label="Rejected" value={String(count("rejected"))} />
        <StatCard
          label="Payments submitted"
          value={String(payments.length)}
          hint={`${count("correction_required")} waiting for a correction`}
        />
        <StatCard
          label="Emails to send"
          value={String(due)}
          tone={due ? "waiting" : "default"}
          hint="Decided, team not told yet"
        />
        <StatCard
          label="Emails sent"
          value={emails.data ? String(emails.data.total) : "—"}
        />
        <StatCard
          label="Decided today"
          value={String(today.length)}
          hint={`${today.filter((p) => p.reviewed_by_email === email).length} by you`}
        />
      </div>
      <AdminCard
        title="Next to verify"
        subtitle="Longest waiting first"
        actions={
          <button
            type="button"
            onClick={onOpenQueue}
            className={secondaryButtonClass}
          >
            Open the queue
          </button>
        }
      >
        {next.length === 0 ? (
          <EmptyState>Every submitted payment has a decision.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-800">
            {next.slice(0, 6).map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm first:pt-0 last:pb-0"
              >
                <span className="font-medium text-white">
                  {p.team_name}{" "}
                  <span className="font-normal text-slate-400">
                    {p.team_code} · Round {p.round}
                  </span>
                </span>
                <span className="text-slate-300">
                  {formatDateTime(p.submitted_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </>
  );
}

function MyActivity() {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(
    () => paymentApi.activity(page),
    String(page),
  );
  return (
    <AdminCard subtitle="Entries cannot be edited or deleted." title="History">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {data ? (
        <>
          <AuditTimeline entries={data.entries} showTeam />
          <Pager
            page={page}
            pages={Math.max(1, Math.ceil(data.total / data.pageSize))}
            total={data.total}
            pageSize={data.pageSize}
            setPage={setPage}
          />
        </>
      ) : error ? null : (
        <EmptyState>Loading your activity…</EmptyState>
      )}
    </AdminCard>
  );
}
