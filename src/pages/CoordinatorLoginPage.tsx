import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ClipboardList, Lock } from "lucide-react";
import { RoleLinks } from "@/components/admin/RoleLinks";
import { LEAD_ROLE } from "@/lib/adminLabels";
import { ROUTES } from "@/constants/routes";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useCoordinatorAuth } from "@/hooks/useCoordinatorAuth";
import {
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";

/**
 * Lab Lead / Tech Lead sign-in for /task_adder. Accounts are created only by
 * admins; passwords are stored hashed by Supabase Auth.
 */
export function CoordinatorLoginPage() {
  const navigate = useNavigate();
  const { user, isCoordinator, isAdmin, loading, signIn } =
    useCoordinatorAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && isCoordinator) {
      navigate(ROUTES.TASK_ADDER, { replace: true });
    }
  }, [loading, user, isCoordinator, navigate]);

  if (!loading && user && isCoordinator) {
    return <Navigate to={ROUTES.TASK_ADDER} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    const res = await signIn(email, password);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    navigate(ROUTES.TASK_ADDER, { replace: true });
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
            <ClipboardList className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] text-slate-500 uppercase">
              UDBHAV 2K27
            </p>
            <h1 className="font-display text-xl font-semibold tracking-tight text-white">
              Lab Lead / Tech Lead Sign In
            </h1>
          </div>
        </div>

        {!isSupabaseConfigured ? (
          <p className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
            Supabase is not configured. Set VITE_SUPABASE_URL and
            VITE_SUPABASE_ANON_KEY and rebuild.
          </p>
        ) : null}

        {!loading && user && !isCoordinator && !isAdmin ? (
          <p className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            This account is not an active Lab Lead / Tech Lead. Ask an admin to
            create or re-activate it.
          </p>
        ) : null}

        {!loading && user && !isCoordinator ? (
          <RoleLinks userId={user.id} current={LEAD_ROLE} className="mt-6" />
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="coord-login-email" className={adminLabelClass}>
              Email
            </label>
            <input
              id="coord-login-email"
              type="email"
              inputMode="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="lead@example.com"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="coord-login-password" className={adminLabelClass}>
              Password
            </label>
            <input
              id="coord-login-password"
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
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-bold uppercase tracking-[0.06em] text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {busy ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Lab Lead / Tech Lead accounts are created by event admins only.
        </p>
        <p className="mt-2 text-center text-xs text-slate-500">
          Event admin?{" "}
          <a
            href={ROUTES.ADMIN_LOGIN}
            className="text-slate-300 underline underline-offset-4 hover:text-white"
          >
            Admin sign in
          </a>
        </p>
      </div>
    </main>
  );
}
