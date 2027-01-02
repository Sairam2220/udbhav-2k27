import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Lock, ShieldCheck } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import {
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";

/**
 * Admin console sign-in. Standalone page (no public navbar/footer styling):
 * only users on the admin allow-list (public.admin_users) can continue.
 */
export function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, isAdmin, loading, signIn } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
    }
  }, [loading, user, isAdmin, navigate]);

  if (!loading && user && isAdmin) {
    return <Navigate to={ROUTES.ADMIN_DASHBOARD} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your admin email and password.");
      return;
    }
    setBusy(true);
    const res = await signIn(email, password);
    if (res.error) {
      setBusy(false);
      setError(res.error);
      return;
    }
    // Verify admin allow-list before navigating.
    navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
    setBusy(false);
  }

  return (
    <main className="admin-scope flex min-h-[100svh] items-center justify-center px-4 py-10">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_45%_at_50%_0%,rgba(16,185,129,0.12),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="relative w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] text-slate-500 uppercase">
              UDBHAV 2K27
            </p>
            <h1 className="font-display text-xl font-semibold tracking-tight text-white">
              Admin Sign In
            </h1>
          </div>
        </div>

        {!isSupabaseConfigured ? (
          <p className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
            Supabase is not configured. Set VITE_SUPABASE_URL and
            VITE_SUPABASE_ANON_KEY and rebuild.
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className={adminLabelClass}>
              Email
            </label>
            <input
              id="admin-email"
              name="admin-email"
              type="email"
              inputMode="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="admin-password" className={adminLabelClass}>
              Password
            </label>
            <input
              id="admin-password"
              name="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className={adminInputClass}
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm font-medium text-rose-300">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy || !isSupabaseConfigured}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-bold uppercase tracking-[0.06em] text-emerald-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {busy ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Authorised organisers only. Admin accounts are created manually by the
          project owner (admin_users allow-list).
        </p>
        <p className="mt-2 text-center text-xs text-slate-500">
          Lab Lead / Tech Lead?{" "}
          <a
            href={ROUTES.TASK_ADDER_LOGIN}
            className="text-slate-300 underline underline-offset-4 hover:text-white"
          >
            Sign in here
          </a>
        </p>
        <p className="mt-2 text-center text-xs text-slate-500">
          Payment Verifier?{" "}
          <a
            href={ROUTES.VERIFIER_LOGIN}
            className="text-slate-300 underline underline-offset-4 hover:text-white"
          >
            Sign in here
          </a>
        </p>
      </div>
    </main>
  );
}
