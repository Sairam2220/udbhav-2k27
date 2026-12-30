import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import {
  Alert,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { AuthCard } from "@/components/admin/AuthCard";
import { RoleLinks } from "@/components/admin/RoleLinks";
import { ROUTES } from "@/constants/routes";
import { useVerifierAuth } from "@/hooks/useVerifierAuth";
import { VERIFIER_ROLE } from "@/lib/adminLabels";

export function VerifierLoginPage() {
  const { user, isVerifier, loading, signIn, signOut } = useVerifierAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (isVerifier) return <Navigate to={ROUTES.VERIFIER} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password)
      return setError("Enter your email and password.");
    setBusy(true);
    setError(await signIn(email, password));
    setBusy(false);
  };

  return (
    <AuthCard title="Payment Verifier Sign In">
      {!loading && user ? (
        <div className="space-y-4">
          <Alert tone="error">
            {user.email} does not have active Payment Verifier access. Ask an
            event admin.
          </Alert>
          <RoleLinks userId={user.id} current={VERIFIER_ROLE} />
          <button
            type="button"
            onClick={() => void signOut()}
            className={secondaryButtonClass}
          >
            Sign out and use another account
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={(e) => void submit(e)} className="space-y-4">
          <div>
            <label htmlFor="verifier-login-email" className={adminLabelClass}>
              Email
            </label>
            <input
              id="verifier-login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={adminInputClass}
            />
          </div>
          <div>
            <label
              htmlFor="verifier-login-password"
              className={adminLabelClass}
            >
              Password
            </label>
            <input
              id="verifier-login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
            disabled={busy || loading}
            className={`${primaryButtonClass} w-full py-3`}
          >
            {busy ? "Signing in…" : "Sign In"}
          </button>
          <p className="text-center text-xs text-slate-400">
            Accounts are created by event admins. Forgot your password? Ask an
            event admin to set a new one.
          </p>
        </form>
      )}
    </AuthCard>
  );
}
