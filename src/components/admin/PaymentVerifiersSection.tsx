import { useState } from "react";
import { UserPlus } from "lucide-react";
import {
  AdminCard,
  Alert,
  ConfirmDialog,
  Drawer,
  EmptyState,
  StatCard,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { AuditTimeline } from "@/components/admin/AuditTimeline";
import { ROUTES } from "@/constants/routes";
import { useLoad } from "@/hooks/useLoad";
import {
  adminApi,
  formatDateTime,
  type ApiResult,
  type VerifierRow,
} from "@/lib/adminApi";
import { LEAD_ROLE, VERIFIER_ROLE } from "@/lib/adminLabels";

type Change = "password" | "add" | "activate" | "deactivate" | "remove";

const status = (v: VerifierRow) =>
  v.revoked_at
    ? "removed"
    : !v.is_active
      ? "deactivated"
      : v.accepted_at
        ? "active"
        : "not_signed_in";

const CONFIRM: Record<Change, [title: string, text: string, label: string]> = {
  password: [
    "Set a new password?",
    "It applies to every role of this account. No email is sent, so share it privately.",
    "Set password",
  ],
  add: [
    "Add them again?",
    "They can verify payments again with the account and password they already have.",
    "Add again",
  ],
  activate: [
    "Activate this role?",
    "They can verify payments again.",
    "Activate",
  ],
  deactivate: [
    "Deactivate this role?",
    "Payment access stops at once. Their decisions, history and other roles stay.",
    "Deactivate",
  ],
  remove: [
    `Remove this ${VERIFIER_ROLE}?`,
    "Payment access stops at once. Their decisions, history and other roles stay. You can add them again later.",
    "Remove",
  ],
};

/** Payment Verifier accounts. Admin only, enforced by the server. */
export function PaymentVerifiersSection() {
  const { data, error, loading, reload } = useLoad(adminApi.verifiersList);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [asking, setAsking] = useState<{
    verifier: VerifierRow;
    change: Change;
  } | null>(null);
  const [activityOf, setActivityOf] = useState<VerifierRow | null>(null);

  const run = async <T,>(
    request: Promise<ApiResult<T>>,
    done: (data: T) => string,
  ) => {
    setBusy(true);
    const res = await request;
    setBusy(false);
    setAsking(null);
    setMessage(
      !res.ok
        ? { tone: "error", text: res.errors[0] ?? "Could not save the change." }
        : { tone: "success", text: done(res.data) },
    );
    await reload();
    return res.ok;
  };

  const add = (to: string, fullName: string, initial: string) =>
    run(adminApi.verifierAdd(to, fullName, initial), (added) =>
      added.newAccount
        ? `${to} added. Share the password with them privately; no email was sent.`
        : `${to} added. They sign in with the password they already have; no email was sent.`,
    );
  const submit = async () => {
    if (name.trim().length < 2)
      return setMessage({ tone: "error", text: "Enter the full name." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      return setMessage({
        tone: "error",
        text: "Enter a valid email address.",
      });
    if (password && password.length < 8)
      return setMessage({
        tone: "error",
        text: "Password must be at least 8 characters.",
      });
    if (await add(email.trim().toLowerCase(), name.trim(), password)) {
      setName("");
      setEmail("");
      setPassword("");
    }
  };
  const confirm = () => {
    if (!asking) return;
    const { verifier: v, change } = asking;
    if (change === "add") void add(v.email, v.full_name, "");
    else if (change === "password")
      void run(
        adminApi.verifierReset(v.id, newPassword),
        () => `New password set for ${v.email}. Share it privately.`,
      );
    else if (change === "remove")
      void run(
        adminApi.verifierRemove(v.id),
        () => `${v.full_name} is no longer a ${VERIFIER_ROLE}.`,
      );
    else
      void run(
        adminApi.verifierSetActive(v.id, change === "activate"),
        () => `${v.full_name}: ${change}d.`,
      );
  };

  const verifiers = data?.verifiers ?? [];
  const active = verifiers.filter((v) => v.is_active && !v.revoked_at).length;
  return (
    <div className="space-y-5">
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <AdminCard
        title={`Add a ${VERIFIER_ROLE}`}
        subtitle="They can verify payments and email teams about them. This role opens no other admin area."
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-end"
        >
          <div>
            <label htmlFor="verifier-name" className={adminLabelClass}>
              Full name
            </label>
            <input
              id="verifier-name"
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="verifier-email" className={adminLabelClass}>
              Email
            </label>
            <input
              id="verifier-email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="verifier-password" className={adminLabelClass}>
              Password (new accounts only)
            </label>
            <input
              id="verifier-password"
              type="text"
              autoComplete="off"
              value={password}
              placeholder="Min 8 characters"
              onChange={(e) => setPassword(e.target.value)}
              className={adminInputClass}
            />
          </div>
          <button type="submit" disabled={busy} className={primaryButtonClass}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {busy ? "Working…" : `Add ${VERIFIER_ROLE}`}
          </button>
        </form>
        <p className="mt-3 text-sm text-slate-400">
          No email is sent. If the email already has an account, for example as
          an Admin or a {LEAD_ROLE}, leave the password empty: the person keeps
          the one they have. Otherwise set one and share it privately. They sign
          in at <span className="font-mono">{ROUTES.VERIFIER_LOGIN}</span>.
        </p>
      </AdminCard>

      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <StatCard label="Active verifiers" value={String(active)} />
        <StatCard
          label="Payments waiting"
          value={data ? String(data.waiting) : "—"}
          tone={data?.waiting ? "waiting" : "default"}
        />
      </div>

      <AdminCard title={`${VERIFIER_ROLE}s`}>
        {!data ? (
          loading ? (
            <EmptyState>Loading the accounts…</EmptyState>
          ) : null
        ) : verifiers.length === 0 ? (
          <EmptyState>
            Nobody is added yet. Until then, admins verify the payments.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="px-2 py-2 font-medium">Name</th>
                  <th className="px-2 py-2 font-medium">Status</th>
                  <th className="px-2 py-2 text-right font-medium">Open now</th>
                  <th className="px-2 py-2 text-right font-medium">Verified</th>
                  <th className="px-2 py-2 text-right font-medium">Rejected</th>
                  <th className="px-2 py-2 text-right font-medium">
                    Corrections
                  </th>
                  <th className="px-2 py-2 text-right font-medium">Emails</th>
                  <th className="px-2 py-2 font-medium">Last active</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {verifiers.map((v) => {
                  const now = status(v);
                  const action = (change: Change, label: string) => (
                    <button
                      type="button"
                      onClick={() => {
                        setNewPassword("");
                        setAsking({ verifier: v, change });
                      }}
                      aria-label={`${label}: ${v.full_name}`}
                      className={secondaryButtonClass}
                    >
                      {label}
                    </button>
                  );
                  return (
                    <tr
                      key={v.id}
                      className="border-t border-slate-800 align-top"
                    >
                      <td className="px-2 py-3 font-medium text-white">
                        {v.full_name}
                        <p className="text-xs font-normal text-slate-400">
                          {v.email}
                        </p>
                      </td>
                      <td className="px-2 py-3">
                        <StatusBadge status={now} />
                      </td>
                      {[
                        v.stats.underReview,
                        v.stats.verified,
                        v.stats.rejected,
                        v.stats.corrections,
                        v.stats.emailsSent,
                      ].map((n, i) => (
                        <td
                          key={i}
                          className="px-2 py-3 text-right text-slate-200 tabular-nums"
                        >
                          {n}
                        </td>
                      ))}
                      <td className="px-2 py-3 text-slate-300">
                        {v.stats.lastActivity
                          ? formatDateTime(v.stats.lastActivity)
                          : "Never"}
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex min-w-56 flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActivityOf(v)}
                            aria-label={`History: ${v.full_name}`}
                            className={secondaryButtonClass}
                          >
                            History
                          </button>
                          {now === "removed" ? (
                            action("add", "Add again")
                          ) : (
                            <>
                              {action("password", "Reset password")}
                              {now === "deactivated"
                                ? action("activate", "Activate")
                                : action("deactivate", "Deactivate")}
                              {action("remove", "Remove")}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {asking ? (
        <ConfirmDialog
          open
          title={CONFIRM[asking.change][0]}
          message={`${asking.verifier.full_name} (${asking.verifier.email}). ${CONFIRM[asking.change][1]}`}
          confirmLabel={CONFIRM[asking.change][2]}
          tone={
            asking.change === "remove" || asking.change === "deactivate"
              ? "danger"
              : "primary"
          }
          busy={busy}
          onConfirm={confirm}
          onCancel={() => setAsking(null)}
        >
          {asking.change === "password" ? (
            <>
              <label
                htmlFor="verifier-new-password"
                className={adminLabelClass}
              >
                New password
              </label>
              <input
                id="verifier-new-password"
                type="text"
                autoComplete="off"
                value={newPassword}
                placeholder="Min 8 characters"
                onChange={(e) => setNewPassword(e.target.value)}
                className={adminInputClass}
              />
            </>
          ) : null}
        </ConfirmDialog>
      ) : null}
      {activityOf ? (
        <Drawer
          title={activityOf.full_name}
          subtitle="Decisions, notes, emails and sign-ins. Latest 200."
          onClose={() => setActivityOf(null)}
        >
          <VerifierActivity id={activityOf.id} />
        </Drawer>
      ) : null}
    </div>
  );
}

function VerifierActivity({ id }: { id: string }) {
  const { data, error } = useLoad(() => adminApi.verifierActivity(id), id);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <EmptyState>Loading the history…</EmptyState>;
  return <AuditTimeline entries={data.entries} showTeam />;
}
