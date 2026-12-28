import { useMemo, useState } from "react";
import { CheckCircle2, Download, Eye, Search, XCircle } from "lucide-react";
import {
  AdminCard,
  Alert,
  ConfirmDialog,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/AdminShell";
import {
  downloadCsv,
  formatDateTime,
  type AdminMemberRow,
  type AdminPaymentRow,
  type AdminTeamRow,
} from "@/lib/adminApi";
import { Pager, usePager } from "@/components/admin/Pager";
import {
  FEE_PER_MEMBER,
  PAYMENT_STATUS_LABELS,
  ROUND_2_TEAM_FEE,
  formatInr,
  type PaymentStatus,
} from "@/lib/registration/data";
import { adminPaymentAction } from "@/lib/registration/api";

/** How a payment's amount is made up: per member in Round 1, per team in Round 2. */
function feeBasis(payment: AdminPaymentRow, team: AdminTeamRow | null) {
  return payment.round === 2
    ? `${formatInr(ROUND_2_TEAM_FEE)} per team`
    : `${formatInr(FEE_PER_MEMBER)} × ${team?.team_size ?? "?"} members`;
}

interface Props {
  data: {
    teams: AdminTeamRow[];
    members: AdminMemberRow[];
    payments: AdminPaymentRow[];
  };
  onChanged: () => void;
}

export function PaymentsSection({ data, onChanged }: Props) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [round, setRound] = useState("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [screenshot, setScreenshot] = useState<{
    url: string;
    teamId: string;
  } | null>(null);
  const [screenshotBusy, setScreenshotBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<
    | { action: "approve"; payment: AdminPaymentRow; team: AdminTeamRow }
    | { action: "reject"; payment: AdminPaymentRow; team: AdminTeamRow }
    | null
  >(null);
  const [rejectReason, setRejectReason] = useState("");

  const teamById = useMemo(() => {
    const m = new Map<string, AdminTeamRow>();
    for (const t of data.teams) m.set(t.id, t);
    return m;
  }, [data.teams]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.payments
      .map((p) => ({ payment: p, team: teamById.get(p.team_id) ?? null }))
      .filter(({ payment, team }) => {
        const matchesQuery =
          !q ||
          (team?.team_id ?? "").toLowerCase().includes(q) ||
          (team?.team_name ?? "").toLowerCase().includes(q) ||
          payment.transaction_id.toLowerCase().includes(q);
        const matchesStatus =
          statusFilter === "all" || payment.payment_status === statusFilter;
        const matchesRound = round === "all" || payment.round === Number(round);
        return matchesQuery && matchesStatus && matchesRound;
      })
      .sort((a, b) => (a.payment.created_at < b.payment.created_at ? 1 : -1));
  }, [data.payments, teamById, search, statusFilter, round]);
  const { pageRows, pager } = usePager(rows);
  const approvedTotal = rows.reduce(
    (sum, { payment }) =>
      payment.payment_status === "approved"
        ? sum + Number(payment.amount ?? 0)
        : sum,
    0,
  );

  const handleViewScreenshot = async (
    payment: AdminPaymentRow,
    teamId: string,
  ) => {
    setScreenshotBusy(payment.id);
    setError(null);
    const res = await adminPaymentAction({
      action: "screenshot_url",
      paymentId: payment.id,
    });
    setScreenshotBusy(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load screenshot.");
      return;
    }
    if (res.data.url) setScreenshot({ url: res.data.url, teamId });
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    if (confirm.action === "reject" && !rejectReason.trim()) {
      setError("Enter a rejection reason.");
      return;
    }
    setBusy(confirm.action);
    setError(null);
    setSuccess(null);
    const res = await adminPaymentAction({
      action: confirm.action,
      paymentId: confirm.payment.id,
      reason: confirm.action === "reject" ? rejectReason.trim() : undefined,
    });
    setBusy(null);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not update payment.");
      return;
    }
    setSuccess(
      confirm.action === "approve"
        ? `Round ${confirm.payment.round} payment approved for ${confirm.team.team_id}.${confirm.payment.round === 1 ? " Registration confirmed." : ""}`
        : `Round ${confirm.payment.round} payment rejected for ${confirm.team.team_id}.`,
    );
    setConfirm(null);
    setRejectReason("");
    onChanged();
  };

  const handleExportPayments = () => {
    const header = [
      "Team ID",
      "Team Name",
      "Members",
      "Round",
      "Fee",
      "Total Amount",
      "Transaction ID / UTR",
      "Payment Date",
      "Payment Status",
      "Rejection Reason",
    ];
    const body = rows.map(({ payment, team }) => [
      team?.team_id ?? "",
      team?.team_name ?? "",
      team?.team_size ?? "",
      payment.round,
      feeBasis(payment, team),
      payment.amount ?? "",
      payment.transaction_id,
      payment.created_at,
      PAYMENT_STATUS_LABELS[payment.payment_status as PaymentStatus] ??
        payment.payment_status,
      payment.rejection_reason ?? "",
    ]);
    downloadCsv(
      `udbhav-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...body],
    );
  };

  return (
    <div className="space-y-5">
      {success ? <Alert tone="success">{success}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <AdminCard
        title="Payment Management"
        subtitle={`${rows.length} payments · ${formatInr(approvedTotal)} approved`}
        actions={
          <button
            type="button"
            onClick={handleExportPayments}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="pay-search" className={adminLabelClass}>
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="pay-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Team ID, team name or transaction ID"
                className={`${adminInputClass} pl-9`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="pay-status" className={adminLabelClass}>
              Payment Status
            </label>
            <select
              id="pay-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label htmlFor="pay-round" className={adminLabelClass}>
              Round
            </label>
            <select
              id="pay-round"
              value={round}
              onChange={(e) => setRound(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">Both rounds</option>
              <option value="1">Round 1 (per member)</option>
              <option value="2">Round 2 (per team)</option>
            </select>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[64rem] text-left text-sm">
            <thead className="bg-slate-900/80 text-[11px] tracking-wide text-slate-400 uppercase">
              <tr>
                <th className="px-3 py-3 font-medium">Team ID</th>
                <th className="px-3 py-3 font-medium">Team Name</th>
                <th className="px-3 py-3 font-medium">Round</th>
                <th className="px-3 py-3 font-medium">Fee</th>
                <th className="px-3 py-3 font-medium">Total</th>
                <th className="px-3 py-3 font-medium">Transaction ID / UTR</th>
                <th className="px-3 py-3 font-medium">Submitted</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-3 py-10 text-center text-sm text-slate-500"
                  >
                    {data.payments.length === 0
                      ? "No payments yet."
                      : "No payments match this filter."}
                  </td>
                </tr>
              ) : (
                pageRows.map(({ payment, team }) => {
                  const finalized =
                    payment.payment_status === "approved" ||
                    payment.payment_status === "rejected";
                  return (
                    <tr
                      key={payment.id}
                      className="border-t border-slate-800/70 hover:bg-slate-800/30"
                    >
                      <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap text-emerald-300">
                        {team?.team_id ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-100">
                        {team?.team_name ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-400">
                        Round {payment.round}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-400">
                        {feeBasis(payment, team)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-white tabular-nums">
                        {payment.amount != null ? `₹${payment.amount}` : "—"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-300">
                        {payment.transaction_id}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400">
                        {formatDateTime(payment.created_at)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={payment.payment_status} />
                        {payment.rejection_reason ? (
                          <p
                            className="mt-1 max-w-[14rem] truncate text-[11px] text-rose-300"
                            title={payment.rejection_reason}
                          >
                            {payment.rejection_reason}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleViewScreenshot(payment, team?.team_id ?? "")
                            }
                            disabled={
                              !payment.screenshot_path ||
                              screenshotBusy === payment.id
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-40"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            {screenshotBusy === payment.id ? "…" : "Screenshot"}
                          </button>
                          {!finalized && team ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectReason("");
                                  setError(null);
                                  setConfirm({
                                    action: "approve",
                                    payment,
                                    team,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-400"
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectReason("");
                                  setError(null);
                                  setConfirm({
                                    action: "reject",
                                    payment,
                                    team,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                              >
                                <XCircle
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Reject
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-500">
                              Finalized
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </AdminCard>

      {screenshot ? (
        <div
          className="fixed inset-0 z-[65] flex items-start justify-center overflow-y-auto p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Payment screenshot"
        >
          <button
            type="button"
            aria-label="Close"
            className="fixed inset-0 bg-black/70"
            onClick={() => setScreenshot(null)}
          />
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-sm font-semibold text-white">
                Payment Screenshot · {screenshot.teamId}
              </p>
              <button
                type="button"
                onClick={() => setScreenshot(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close screenshot"
              >
                <XCircle className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <img
              src={screenshot.url}
              alt="Payment screenshot"
              className="max-h-[70vh] w-full rounded-xl border border-slate-800 bg-black object-contain"
            />
            <p className="mt-2 text-[11px] text-slate-500">
              Signed link expires in 10 minutes.
            </p>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm?.action === "approve"
            ? `Approve this Round ${confirm.payment.round} payment?`
            : `Reject this Round ${confirm?.payment.round ?? 1} payment?`
        }
        message={
          confirm
            ? confirm.action === "approve"
              ? `Team ${confirm.team.team_id} (${confirm.team.team_name}) · ₹${confirm.payment.amount ?? "—"} (${feeBasis(confirm.payment, confirm.team)}) · TXN ${confirm.payment.transaction_id}. ${confirm.payment.round === 2 ? "Approving confirms the team's Round 2 payment." : "Approving confirms the registration and unlocks the WhatsApp group join option for the participant."}`
              : `Team ${confirm.team.team_id} (${confirm.team.team_name}) · TXN ${confirm.payment.transaction_id}. ${confirm.payment.round === 2 ? "The team stays registered and can submit its Round 2 payment again." : "Rejecting marks the registration as rejected."}`
            : undefined
        }
        confirmLabel={
          confirm?.action === "approve" ? "Approve Payment" : "Reject Payment"
        }
        tone={confirm?.action === "approve" ? "primary" : "danger"}
        busy={busy !== null}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (busy === null) setConfirm(null);
        }}
      >
        {confirm?.action === "reject" ? (
          <div>
            <label htmlFor="reject-reason" className={adminLabelClass}>
              Rejection reason <span className="text-rose-400">*</span>
            </label>
            <textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Explain why this payment is being rejected"
              className={adminInputClass}
            />
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
