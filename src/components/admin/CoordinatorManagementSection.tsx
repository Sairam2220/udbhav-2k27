import { useCallback, useEffect, useState } from "react";
import {
  KeyRound,
  LoaderCircle,
  Power,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import {
  AdminCard,
  Alert,
  ConfirmDialog,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { LEAD_ROLE } from "@/lib/adminLabels";
import { adminApi, formatDateTime, type CoordinatorRow } from "@/lib/adminApi";

export function CoordinatorManagementSection({
  onChanged,
}: {
  onChanged: () => void;
}) {
  const [coordinators, setCoordinators] = useState<CoordinatorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);

  const [resetTarget, setResetTarget] = useState<CoordinatorRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [toggleTarget, setToggleTarget] = useState<CoordinatorRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.coordinatorsList();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load the accounts.");
      return;
    }
    setCoordinators(res.data.coordinators);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const flash = (msg: string) => {
    setSuccess(msg);
    setError(null);
    window.setTimeout(() => setSuccess((s) => (s === msg ? null : s)), 4000);
  };

  const handleCreate = async () => {
    setError(null);
    if (fullName.trim().length < 2)
      return setError("Enter the person's full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      return setError("Enter a valid email address.");
    // The server asks for a password when the email has no account yet.
    if (password && password.length < 8)
      return setError("Password must be at least 8 characters.");
    setCreating(true);
    const res = await adminApi.coordinatorCreate({
      email: email.trim().toLowerCase(),
      fullName: fullName.trim(),
      phone: phone.trim() || undefined,
      password,
    });
    setCreating(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not create the account.");
      return;
    }
    setFullName("");
    setEmail("");
    setPhone("");
    setPassword("");
    flash(
      res.data.newAccount
        ? `Account created for ${res.data.coordinator.email}.`
        : `${res.data.coordinator.email} already had an account. It now has this role too, with the same password.`,
    );
    await load();
    onChanged();
  };

  const handleToggle = async () => {
    if (!toggleTarget) return;
    setBusyId(toggleTarget.id);
    const res = await adminApi.coordinatorUpdate({
      id: toggleTarget.id,
      isActive: !toggleTarget.is_active,
    });
    setBusyId(null);
    setToggleTarget(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not update the account.");
      return;
    }
    flash(
      res.data.coordinator.is_active
        ? "Account re-activated."
        : "Account deactivated.",
    );
    await load();
    onChanged();
  };

  const handleDomain = async (c: CoordinatorRow, domainId: string) => {
    const current = c.assigned_domains ?? [];
    setBusyId(c.id);
    const res = await adminApi.coordinatorUpdate({
      id: c.id,
      assignedDomains: current.includes(domainId)
        ? current.filter((d) => d !== domainId)
        : [...current, domainId],
    });
    setBusyId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not update domain access.");
      return;
    }
    flash(`Domain access updated for ${c.full_name}.`);
    await load();
    onChanged();
  };

  const handleReset = async () => {
    if (!resetTarget) return;
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    setBusyId(resetTarget.id);
    const res = await adminApi.coordinatorReset({
      id: resetTarget.id,
      password: newPassword,
    });
    setBusyId(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not reset password.");
      return;
    }
    setResetTarget(null);
    setNewPassword("");
    flash("Password reset.");
  };

  return (
    <div className="space-y-5">
      {success ? <Alert tone="success">{success}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <AdminCard
        title={`Add a ${LEAD_ROLE}`}
        subtitle="One role for lab and technical leads. They evaluate PPTs in the domains you assign, watch technical operations and manage their own tasks. They cannot see or decide payments."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="coord-name" className={adminLabelClass}>
              Full Name <span className="text-rose-400">*</span>
            </label>
            <input
              id="coord-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={120}
              className={adminInputClass}
              placeholder="Full name"
            />
          </div>
          <div>
            <label htmlFor="coord-email" className={adminLabelClass}>
              Email <span className="text-rose-400">*</span>
            </label>
            <input
              id="coord-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={adminInputClass}
              placeholder="lead@example.com"
              autoComplete="off"
            />
          </div>
          <div>
            <label htmlFor="coord-phone" className={adminLabelClass}>
              Phone (optional)
            </label>
            <input
              id="coord-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={adminInputClass}
              placeholder="Optional contact number"
            />
          </div>
          <div>
            <label htmlFor="coord-password" className={adminLabelClass}>
              Password (new accounts only)
            </label>
            <input
              id="coord-password"
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={adminInputClass}
              placeholder="Min 8 characters"
              autoComplete="new-password"
            />
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          If the email already has an account in another role, leave the
          password empty: the person keeps the one they have. Share a new
          password privately. They sign in at{" "}
          <span className="font-mono text-slate-400">/task_adder</span>.
          Passwords are stored by Supabase Auth (hashed), never in this
          frontend.
        </p>
        <button
          type="button"
          onClick={() => void handleCreate()}
          disabled={creating}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-emerald-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          {creating ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="h-4 w-4" aria-hidden="true" />
          )}
          {creating ? "Creating…" : "Create Account"}
        </button>
      </AdminCard>

      <AdminCard
        title={`${LEAD_ROLE} accounts`}
        subtitle={`${coordinators.length} account${coordinators.length === 1 ? "" : "s"}`}
        actions={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />{" "}
            Refresh
          </button>
        }
      >
        {loading && coordinators.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading…</p>
        ) : coordinators.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            No accounts yet. Add one above.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[50rem] text-left text-sm">
              <thead className="bg-slate-900/80 text-[11px] tracking-wide text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3 font-medium">Name</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Domain access</th>
                  <th className="px-3 py-3 font-medium">Last Sign-in</th>
                  <th className="px-3 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {coordinators.map((c) => (
                  <tr
                    key={c.id}
                    className="border-t border-slate-800/70 hover:bg-slate-800/30"
                  >
                    <td className="px-3 py-2.5 font-medium text-slate-100">
                      {c.full_name}
                      <p className="text-xs font-normal text-slate-400">
                        {c.email}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${c.is_active ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" : "border-slate-500/40 bg-slate-500/15 text-slate-300"}`}
                      >
                        {c.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex max-w-xs flex-wrap gap-1.5">
                        {EVENT_DOMAINS.map((d) => {
                          const on = (c.assigned_domains ?? []).includes(d.id);
                          return (
                            <button
                              key={d.id}
                              type="button"
                              aria-pressed={on}
                              aria-label={`${d.name} access for ${c.full_name}`}
                              disabled={busyId === c.id}
                              onClick={() => void handleDomain(c, d.id)}
                              className={`rounded-md border px-2 py-1 text-[11px] font-semibold disabled:opacity-50 ${on ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200" : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200"}`}
                            >
                              {d.code}
                            </button>
                          );
                        })}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 text-xs text-slate-400">
                      {c.last_login_at
                        ? formatDateTime(c.last_login_at)
                        : "Never"}
                      <p className="text-slate-500">
                        Added {formatDateTime(c.created_at)}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(c);
                            setNewPassword("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
                        >
                          <KeyRound
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />{" "}
                          Reset Password
                        </button>
                        <button
                          type="button"
                          onClick={() => setToggleTarget(c)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${
                            c.is_active
                              ? "border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                              : "border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                          {c.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {resetTarget ? (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reset password"
        >
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-black/70"
            onClick={() => setResetTarget(null)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6">
            <h3 className="font-display text-lg font-semibold text-white">
              Reset Password
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Set a new password for{" "}
              <span className="text-slate-200">{resetTarget.email}</span>. It
              applies to every role of this account.
            </p>
            <div className="mt-4">
              <label htmlFor="coord-new-password" className={adminLabelClass}>
                New Password
              </label>
              <input
                id="coord-new-password"
                type="text"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={adminInputClass}
                placeholder="Min 8 characters"
                autoComplete="new-password"
              />
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={busyId === resetTarget.id}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {busyId === resetTarget.id ? "Saving…" : "Reset Password"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={toggleTarget !== null}
        title={
          toggleTarget?.is_active
            ? "Deactivate this account?"
            : "Activate this account?"
        }
        message={
          toggleTarget?.is_active
            ? `${toggleTarget.full_name} (${toggleTarget.email}) will no longer be able to sign in to /task_adder.`
            : `${toggleTarget?.full_name} (${toggleTarget?.email}) will regain access to /task_adder.`
        }
        confirmLabel={toggleTarget?.is_active ? "Deactivate" : "Activate"}
        tone={toggleTarget?.is_active ? "danger" : "primary"}
        busy={toggleTarget !== null && busyId === toggleTarget.id}
        onConfirm={() => void handleToggle()}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}
