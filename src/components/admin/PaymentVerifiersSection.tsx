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
import { useLoad } from "@/hooks/useLoad";
import {
  adminApi,
  formatDateTime,
  type ApiResult,
  type VerifierRow,
} from "@/lib/adminApi";
import { VERIFIER_ROLE } from "@/lib/adminLabels";

type Change = "link" | "activate" | "deactivate" | "revoke";

const status = (v: VerifierRow) =>
  v.revoked_at
    ? "revoked"
    : !v.is_active
      ? "deactivated"
      : v.accepted_at
        ? "active"
        : "invited";

const CONFIRM: Record<Change, [title: string, text: string, label: string]> = {
  link: [
    "Send a password link?",
    "They get a one-time link by email and choose their own password. Nobody else sees it.",
    "Send link",
  ],
  activate: ["Activate this account?", "They can sign in again.", "Activate"],
  deactivate: [
    "Deactivate this account?",
    "Access stops at once. Their decisions and history stay.",
    "Deactivate",
  ],
  revoke: [
    "Revoke access?",
    "Access and sign-in stop at once. Their decisions and history stay. Only a new invitation restores access.",
    "Revoke access",
  ],
};

/** Payment Verifier accounts. Admin only, enforced by the server. */
export function PaymentVerifiersSection() {
  const { data, error, loading, reload } = useLoad(adminApi.verifiersList);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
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

  const run = async (
    request: Promise<ApiResult<{ emailError?: string | null }>>,
    done: string,
  ) => {
    setBusy(true);
    const res = await request;
    setBusy(false);
    setAsking(null);
    setMessage(
      !res.ok
        ? { tone: "error", text: res.errors[0] ?? "Could not save the change." }
        : res.data.emailError
          ? {
              tone: "error",
              text: `The account is saved, but the email was not sent: ${res.data.emailError} Send the link again when email works.`,
            }
          : { tone: "success", text: done },
    );
    await reload();
    return res.ok;
  };

  const invite = async () => {
    if (name.trim().length < 2)
      return setMessage({ tone: "error", text: "Enter the full name." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      return setMessage({
        tone: "error",
        text: "Enter a valid email address.",
      });
    if (
      await run(
        adminApi.verifierInvite(email.trim(), name.trim()),
        `Invitation sent to ${email.trim()}.`,
      )
    ) {
      setName("");
      setEmail("");
    }
  };
  const confirm = () => {
    if (!asking) return;
    const { verifier: v, change } = asking;
    void (change === "link"
      ? run(adminApi.verifierSendLink(v.id), `Link sent to ${v.email}.`)
      : change === "revoke"
        ? run(adminApi.verifierRevoke(v.id), `${v.full_name}: access revoked.`)
        : run(
            adminApi.verifierSetActive(v.id, change === "activate"),
            `${v.full_name}: ${change}d.`,
          ));
  };

  const verifiers = data?.verifiers ?? [];
  const active = verifiers.filter((v) => status(v) === "active").length;
  return (
    <div className="space-y-5">
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <AdminCard
        title={`Invite a ${VERIFIER_ROLE}`}
        subtitle="They can verify payments and email teams about them. They cannot open any other admin area."
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void invite();
          }}
          className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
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
          <button type="submit" disabled={busy} className={primaryButtonClass}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {busy ? "Working…" : "Send invitation"}
          </button>
        </form>
        <p className="mt-3 text-sm text-slate-400">
          The invitation has a one-time link where they set their own password.
          It needs the Gmail settings to be in place.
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
            Nobody is invited yet. Until then, admins verify the payments.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 text-right font-medium">Open now</th>
                  <th className="px-3 py-2 text-right font-medium">Verified</th>
                  <th className="px-3 py-2 text-right font-medium">Rejected</th>
                  <th className="px-3 py-2 text-right font-medium">
                    Corrections
                  </th>
                  <th className="px-3 py-2 text-right font-medium">Emails</th>
                  <th className="px-3 py-2 font-medium">Last active</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {verifiers.map((v) => {
                  const now = status(v);
                  const action = (change: Change, label: string) => (
                    <button
                      type="button"
                      onClick={() => setAsking({ verifier: v, change })}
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
                      <td className="px-3 py-3 font-medium text-white">
                        {v.full_name}
                        <p className="text-xs font-normal text-slate-400">
                          {v.email}
                        </p>
                      </td>
                      <td className="px-3 py-3">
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
                          className="px-3 py-3 text-right text-slate-200 tabular-nums"
                        >
                          {n}
                        </td>
                      ))}
                      <td className="px-3 py-3 text-slate-300">
                        {v.stats.lastActivity
                          ? formatDateTime(v.stats.lastActivity)
                          : "Never"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex min-w-60 flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActivityOf(v)}
                            aria-label={`History: ${v.full_name}`}
                            className={secondaryButtonClass}
                          >
                            History
                          </button>
                          {now === "deactivated"
                            ? action("activate", "Activate")
                            : action(
                                "link",
                                now === "active"
                                  ? "Reset access"
                                  : "Invite again",
                              )}
                          {now === "active" || now === "invited"
                            ? action("deactivate", "Deactivate")
                            : null}
                          {now !== "revoked"
                            ? action("revoke", "Revoke")
                            : null}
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
            asking.change === "revoke" || asking.change === "deactivate"
              ? "danger"
              : "primary"
          }
          busy={busy}
          onConfirm={confirm}
          onCancel={() => setAsking(null)}
        />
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
