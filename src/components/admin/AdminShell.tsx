import { useEffect, useRef, useState, type ReactNode } from "react";
import { LogOut, Menu, ShieldCheck, X, type LucideIcon } from "lucide-react";
import { RoleLinks } from "@/components/admin/RoleLinks";

export interface NavItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  /** Items waiting for a decision. */
  badge?: number;
}

/** Sidebar layout shared by the three staff dashboards. */
export function AdminShell<T extends string>({
  nav,
  section,
  onSectionChange,
  role,
  email,
  userId,
  onLogout,
  children,
}: {
  nav: readonly NavItem<T>[];
  section: T;
  onSectionChange: (section: T) => void;
  role: string;
  email: string;
  userId: string;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebar = (
    <>
      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-5"
        aria-label={`${role} sections`}
      >
        {nav.map(({ id, label, icon: Icon, badge }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              onSectionChange(id);
              setMobileOpen(false);
              window.scrollTo({ top: 0 });
            }}
            aria-current={section === id ? "page" : undefined}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
              section === id
                ? "bg-emerald-500/15 text-emerald-200"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
            }`}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {badge ? (
              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-semibold text-amber-200 tabular-nums">
                {badge}
              </span>
            ) : null}
          </button>
        ))}
      </nav>
      <div className="border-t border-slate-800 p-4">
        <RoleLinks userId={userId} current={role} className="mb-3" />
        <p className="truncate text-xs text-slate-400">{email}</p>
        <button
          type="button"
          onClick={onLogout}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </button>
      </div>
    </>
  );
  const brand = (
    <div className="min-w-0">
      <p className="font-display text-base font-bold text-white">UDBHAV 2K27</p>
      <p className="text-xs text-slate-400">{role}</p>
    </div>
  );

  return (
    <div className="admin-scope flex min-h-screen w-full text-slate-100">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-slate-800 bg-slate-900/90 backdrop-blur-md lg:flex">
        <div className="border-b border-slate-800 px-6 py-5">{brand}</div>
        {sidebar}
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
              {brand}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {sidebar}
          </aside>
        </div>
      ) : null}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-700 p-2 text-slate-300 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="line-clamp-2 font-display text-lg leading-tight font-semibold tracking-tight sm:text-xl text-white">
              {nav.find((n) => n.id === section)?.label}
            </h1>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {role}
          </span>
        </header>
        <main className="flex-1 overflow-x-hidden p-4 sm:p-6">
          <div className="mx-auto max-w-[96rem]">{children}</div>
        </main>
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
      className={`rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6 ${className}`}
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
  hint,
  tone = "default",
  large = false,
}: {
  label: string;
  value: string;
  hint?: string;
  /** Amber for work that is waiting, red for problems. */
  tone?: "default" | "good" | "waiting" | "problem";
  large?: boolean;
}) {
  const tones = {
    default: "text-white",
    good: "text-emerald-300",
    waiting: "text-amber-200",
    problem: "text-rose-300",
  } as const;
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5">
      <p className="text-sm text-slate-300">{label}</p>
      <p
        className={`mt-1.5 font-display font-bold tracking-tight tabular-nums ${large ? "text-3xl sm:text-4xl" : "text-2xl"} ${tones[tone]}`}
      >
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

/** Side panel for one record. Closes with Escape or a click outside. */
export function Drawer({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      // A confirmation dialog on top handles its own Escape first.
      if (e.key === "Escape" && !document.querySelector("[data-confirm]"))
        close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <button
        type="button"
        aria-label="Close details"
        tabIndex={-1}
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="admin-drawer relative flex h-full w-full max-w-5xl flex-col border-l border-slate-800 bg-slate-950 outline-none"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-semibold text-white">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-sm text-slate-400">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

/** Loading, empty and error text in one place. */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-700 px-4 py-8 text-center text-sm text-slate-400">
      {children}
    </p>
  );
}

export const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-emerald-500/50 hover:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-50";
export const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";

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
    payment_verified:
      "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    completed: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    received: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    submitted: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    resubmitted: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    "not submitted": "border-amber-500/40 bg-amber-500/15 text-amber-200",
    sent: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    healthy: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    incomplete: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    correction_requested: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    warning: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    payment_submitted: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    under_verification: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    in_progress: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    blocked: "border-rose-500/40 bg-rose-500/15 text-rose-200",
    in_review: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    payment_rejected: "border-rose-500/40 bg-rose-500/15 text-rose-200",
    verified: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    active: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    invited: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    sending: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    not_sent: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    correction_required: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    removed: "border-slate-500/40 bg-slate-500/15 text-slate-300",
    not_signed_in: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    revoked: "border-rose-500/40 bg-rose-500/15 text-rose-200",
    failed: "border-rose-500/40 bg-rose-500/15 text-rose-200",
    error: "border-rose-500/40 bg-rose-500/15 text-rose-200",
  };
  const key = status.toLowerCase();
  const label = key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        styles[key] ?? "border-slate-500/40 bg-slate-500/15 text-slate-300"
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
      data-confirm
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
