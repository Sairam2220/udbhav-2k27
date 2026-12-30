import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
} from "@/components/admin/AdminShell";
import { AuthCard } from "@/components/admin/AuthCard";
import { ROUTES } from "@/constants/routes";
import { supabase } from "@/lib/supabase";

/**
 * For links from invitation emails sent before admins set passwords themselves;
 * no new ones are sent. The one-time token is used only
 * when the form is submitted, so an email scanner that opens the link does not
 * use it up. It is in the hash, which browsers never send to a server.
 */
export function VerifierSetPasswordPage() {
  const navigate = useNavigate();
  const [link] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)),
  );
  const token = link.get("token");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !token) return;
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== repeat) return setError("The passwords are not the same.");
    setBusy(true);
    setError(null);
    if (!verified) {
      const { error: linkError } = await supabase.auth.verifyOtp({
        token_hash: token,
        type: link.get("type") === "invite" ? "invite" : "recovery",
      });
      if (linkError) {
        setBusy(false);
        return setError(
          "This link has expired or was already used. Ask an event admin for a new one.",
        );
      }
      // If only the password is refused, the next try must not reuse the token.
      setVerified(true);
    }
    const { error: saveError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (saveError) return setError(saveError.message);
    navigate(ROUTES.VERIFIER_LOGIN, { replace: true });
  };

  return (
    <AuthCard title="Set Your Password">
      {!token ? (
        <Alert tone="error">
          This link is not complete. Open it again from the email, or ask an
          event admin for a new one.
        </Alert>
      ) : (
        <form noValidate onSubmit={(e) => void submit(e)} className="space-y-4">
          <div>
            <label htmlFor="new-password" className={adminLabelClass}>
              New password (at least 8 characters)
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="repeat-password" className={adminLabelClass}>
              Repeat the password
            </label>
            <input
              id="repeat-password"
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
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
            disabled={busy}
            className={`${primaryButtonClass} w-full py-3`}
          >
            {busy ? "Saving…" : "Save password"}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
