import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Award,
  BarChart3,
  ClipboardList,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { useAdminAuth } from "@/hooks/useAdminAuth";

export type AdminSection =
  | "overview"
  | "registrations"
  | "payments"
  | "domains"
  | "problem-statements"
  | "ppt"
  | "tasks"
  | "certificates"
  | "emails"
  | "coordinators"
  | "homepage"
  | "settings";

const NAV: {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  group: string;
}[] = [
  {
    id: "overview",
    label: "Dashboard Overview",
    icon: LayoutDashboard,
    group: "Overview",
  },
  {
    id: "registrations",
    label: "Registration Management",
    icon: Users,
    group: "Registrations",
  },
  {
    id: "payments",
    label: "Payment Management",
    icon: Wallet,
    group: "Registrations",
  },
  {
    id: "domains",
    label: "Domain Analytics",
    icon: BarChart3,
    group: "Analytics",
  },
  {
    id: "problem-statements",
    label: "Problem Statement Analytics",
    icon: ClipboardList,
    group: "Analytics",
  },
  {
    id: "ppt",
    label: "Sample PPT Management",
    icon: FileText,
    group: "Content",
  },
  { id: "tasks", label: "Task Management", icon: Activity, group: "Content" },
  {
    id: "certificates",
    label: "Certificate Management",
    icon: Award,
    group: "Content",
  },
  { id: "emails", label: "Email Management", icon: Mail, group: "System" },
  {
    id: "coordinators",
    label: "Coordinator Management",
    icon: ShieldCheck,
    group: "People",
  },
  {
    id: "homepage",
    label: "Homepage Feature Control",
    icon: Home,
    group: "Content",
  },
  { id: "settings", label: "Settings", icon: Settings, group: "System" },
];

export function AdminShell({
  section,
  onSectionChange,
  children,
}: {
  section: AdminSection;
  onSectionChange: (s: AdminSection) => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { user, signOut } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const groups = Array.from(new Set(NAV.map((n) => n.group)));

  const handleLogout = async () => {
    await signOut();
    navigate(ROUTES.ADMIN_LOGIN, { replace: true });
  };

  const navContent = (
    <nav className="flex flex-col gap-5" aria-label="Admin sections">
      {groups.map((group) => (
        <div key={group}>
          <p className="px-3 pb-2 font-mono text-[10px] font-semibold tracking-[0.18em] text-slate-500 uppercase">
            {group}
          </p>
          <div className="space-y-0.5">
            {NAV.filter((n) => n.group === group).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSectionChange(item.id);
                    setMobileOpen(false);
                  }}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    active
                      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
                      : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                  }`}
                >
                  <Icon
                    className="h-[18px] w-[18px] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="admin-scope flex min-h-screen w-full bg-slate-950 text-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-800 bg-slate-900 lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold tracking-wide text-white">
              UDBHAV 2K27
            </p>
            <p className="font-mono text-[10px] tracking-[0.16em] text-slate-500 uppercase">
              Admin Console
            </p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">{navContent}</div>
        <div className="border-t border-slate-800 p-4">
          <p className="truncate text-xs text-slate-500">
            {user?.email ?? "—"}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-800 bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <span className="font-display text-sm font-bold text-white">
                UDBHAV Admin
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">{navContent}</div>
            <div className="border-t border-slate-800 p-4">
              <p className="truncate text-xs text-slate-500">
                {user?.email ?? "—"}
              </p>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-700 p-2 text-slate-300 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div>
              <h1 className="font-display text-lg font-semibold tracking-tight text-white">
                {NAV.find((n) => n.id === section)?.label ?? "Admin"}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                UDBHAV 2K27 · Admin Management System
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Admin
          </span>
        </header>
        <main className="flex-1 overflow-x-hidden p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small shared admin UI primitives                                    */
/* ------------------------------------------------------------------ */

export function AdminCard({
  title,
  subtitle,
  actions,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6 ${className}`}
    >
      {title || actions ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title ? (
              <h2 className="font-display text-base font-semibold tracking-tight text-white">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "emerald",
  hint,
}: {
  label: string;
  value: string;
  icon: typeof Users;
  tone?: "emerald" | "amber" | "rose" | "sky";
  hint?: string;
}) {
  const tones = {
    emerald: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    rose: "border-rose-500/25 bg-rose-500/10 text-rose-300",
    sky: "border-sky-500/25 bg-sky-500/10 text-sky-300",
  } as const;
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[10px] font-medium tracking-[0.14em] text-slate-400 uppercase">
          {label}
        </p>
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-xl border ${tones[tone]}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 font-display text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    under_review: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    approved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    rejected: "border-rose-500/40 bg-rose-500/15 text-rose-200",
    published: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    expired: "border-slate-500/40 bg-slate-500/15 text-slate-300",
    deactivated: "border-slate-500/40 bg-slate-500/15 text-slate-300",
    draft: "border-slate-500/40 bg-slate-500/15 text-slate-300",
    withdrawn: "border-slate-500/40 bg-slate-500/15 text-slate-300",
    confirmed: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    pending_payment: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    low: "border-slate-500/40 bg-slate-500/15 text-slate-300",
    normal: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    high: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    urgent: "border-rose-500/40 bg-rose-500/15 text-rose-200",
  };
  const label = status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        styles[status] ?? "border-slate-500/40 bg-slate-500/15 text-slate-300"
      }`}
    >
      {label}
    </span>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        aria-label="Cancel"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={busy ? undefined : onCancel}
      />
      <div className="relative w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <h3 className="font-display text-lg font-semibold text-white">
          {title}
        </h3>
        {message ? (
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            {message}
          </p>
        ) : null}
        {children ? <div className="mt-4">{children}</div> : null}
        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
              tone === "danger"
                ? "bg-rose-500 text-white hover:bg-rose-400"
                : "bg-emerald-500 text-emerald-950 hover:bg-emerald-400"
            }`}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Alert({
  tone,
  children,
}: {
  tone: "error" | "success" | "info";
  children: ReactNode;
}) {
  const styles = {
    error: "border-rose-500/40 bg-rose-500/10 text-rose-200",
    success: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
    info: "border-sky-500/40 bg-sky-500/10 text-sky-200",
  } as const;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm ${styles[tone]}`}
    >
      {children}
    </div>
  );
}

export const adminInputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 transition-colors focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50";

export const adminLabelClass =
  "mb-1.5 block text-xs font-medium tracking-wide text-slate-300";
