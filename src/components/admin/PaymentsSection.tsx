import { useMemo, useState } from "react";
import { Download, TriangleAlert } from "lucide-react";
import {
  AdminCard,
  EmptyState,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { Pager, usePager } from "@/components/admin/Pager";
import { PaymentReview } from "@/components/admin/PaymentReview";
import {
  adminApi,
  downloadCsv,
  formatDate,
  formatDateTime,
  type QueueRow,
} from "@/lib/adminApi";
import {
  FEE_PER_MEMBER,
  ROUND_2_FEE_PER_MEMBER,
  formatInr,
} from "@/lib/registration/data";

/** What a payment waits for. "Under review" means a reviewer opened it. */
export type QueueStatus =
  "pending" | "under_review" | "correction_required" | "verified" | "rejected";
export function queueStatus(p: QueueRow): QueueStatus {
  if (p.payment_status === "approved") return "verified";
  if (p.payment_status === "rejected") return "rejected";
  if (p.payment_status === "correction_requested") return "correction_required";
  return p.verification_started_at ? "under_review" : "pending";
}
const undecided = (p: QueueRow) =>
  ["pending", "under_review"].includes(queueStatus(p));
/** Decided, but the team has not been told. */
export const emailDue = (p: QueueRow) =>
  ["not_sent", "failed"].includes(p.email.status);

const EMAIL_TEXT = {
  not_sent: "Email not sent",
  failed: "Email failed",
  sending: "Email being sent",
  sent: "Email sent",
} as const;

const TABS: [QueueStatus | "all", string][] = [
  ["pending", "Pending"],
  ["under_review", "Under Review"],
  ["correction_required", "Correction Required"],
  ["verified", "Verified"],
  ["rejected", "Rejected"],
  ["all", "All"],
];

/** The payment queue, shared by Admins and Payment Verifiers. */
export function PaymentsSection({
  payments,
  isAdmin,
  only,
  onChanged,
}: {
  payments: QueueRow[] | null;
  isAdmin: boolean;
  /** Show one status only, without the tabs. */
  only?: QueueStatus;
  onChanged: () => void;
}) {
  const [tab, setTab] = useState<QueueStatus | "all">(only ?? "pending");
  const [search, setSearch] = useState("");
  const [round, setRound] = useState("all");
  const [email, setEmail] = useState("all");
  const [open, setOpen] = useState<string | null>(null);

  const scoped = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (payments ?? []).filter(
      (p) =>
        (round === "all" || String(p.round) === round) &&
        (email === "all" ||
          (email === "sent" ? p.email.status === "sent" : emailDue(p))) &&
        (!q ||
          [
            p.team_code,
            p.team_name,
            p.leader_name,
            p.leader_email,
            p.transaction_id,
          ].some((v) => v?.toLowerCase().includes(q))),
    );
  }, [payments, search, round, email]);
  const rows = scoped
    .filter((p) => tab === "all" || queueStatus(p) === tab)
    // Waiting payments: oldest first, so nobody is forgotten.
    .sort(
      (a, b) =>
        a.submitted_at.localeCompare(b.submitted_at) *
        (tab === "pending" || tab === "under_review" ? 1 : -1),
    );
  const { pageRows, pager } = usePager(rows);

  const exportCsv = () => {
    downloadCsv(
      `udbhav-payments-${tab}-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        [
          "Team ID",
          "Team Name",
          "Team Captain",
          "Captain Email",
          "Round",
          "Avengers",
          "Expected Amount (INR)",
          "Submitted Amount (INR)",
          "Transaction ID",
          "Status",
          "Counts As Revenue",
          "Submitted",
          "Reviewed",
          "Reviewed By",
          "Reason",
          "Email",
        ],
        ...rows.map((p) => [
          p.team_code,
          p.team_name,
          p.leader_name,
          p.leader_email,
          p.round,
          p.member_count,
          p.expected_amount,
          p.amount,
          p.transaction_id,
          queueStatus(p),
          p.payment_status === "approved" ? "Yes" : "No (unverified)",
          p.submitted_at,
          p.reviewed_at,
          p.reviewed_by_email,
          p.rejection_reason,
          p.email.status,
        ]),
      ],
    );
    void adminApi.exportLogged(`payments (${tab})`, rows.length);
  };

  return (
    <div className="space-y-5">
      <p className="max-w-3xl text-sm text-slate-300">
        A screenshot is not proof of payment. Find each transaction in the bank
        or UPI records before you verify it. No bank or payment gateway is
        connected, so nothing is verified automatically.
      </p>

      <AdminCard>
        {only ? null : (
          <div
            role="tablist"
            aria-label="Payment status"
            className="-mx-1 mb-5 flex gap-1 overflow-x-auto px-1"
          >
            {TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium ${tab === id ? "bg-emerald-500/15 text-emerald-200" : "text-slate-400 hover:text-slate-100"}`}
              >
                {label}{" "}
                <span className="tabular-nums opacity-80">
                  {id === "all"
                    ? scoped.length
                    : scoped.filter((p) => queueStatus(p) === id).length}
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_10rem_10rem_auto] lg:items-end">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="pay-search" className={adminLabelClass}>
              Search
            </label>
            <input
              id="pay-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Team ID, name, Team Captain, email or transaction ID"
              className={adminInputClass}
            />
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
              <option value="1">Round 1</option>
              <option value="2">Round 2</option>
            </select>
          </div>
          <div>
            <label htmlFor="pay-email" className={adminLabelClass}>
              Email
            </label>
            <select
              id="pay-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All</option>
              <option value="sent">Email sent</option>
              <option value="due">Email not sent</option>
            </select>
          </div>
          {isAdmin ? (
            <button
              type="button"
              onClick={exportCsv}
              disabled={rows.length === 0}
              className={secondaryButtonClass}
            >
              <Download className="h-4 w-4" aria-hidden="true" /> CSV
            </button>
          ) : null}
        </div>

        {!payments ? (
          <EmptyState>Loading the payments…</EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState>
            {tab === "pending" && !search && round === "all" && email === "all"
              ? "No new payments are waiting."
              : "No payments match."}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Team</th>
                  <th className="px-3 py-2 font-medium">Team Captain</th>
                  <th className="px-3 py-2 font-medium">Expected</th>
                  <th className="px-3 py-2 font-medium">Submitted</th>
                  <th className="px-3 py-2 font-medium">Evidence</th>
                  <th className="px-3 py-2 font-medium">Status and email</th>
                  <th className="sticky right-0 bg-slate-900 px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((p) => (
                  <tr
                    key={p.id}
                    className="border-t border-slate-800 align-top hover:bg-slate-800/30"
                  >
                    <td className="px-3 py-3">
                      <p className="font-medium text-white">
                        {p.team_name ?? "Unknown team"}
                      </p>
                      <p className="text-xs whitespace-nowrap text-slate-400">
                        {p.team_code} · Round {p.round}
                      </p>
                    </td>
                    <td className="max-w-52 px-3 py-3 text-slate-200">
                      {p.leader_name ?? "—"}
                      <p className="truncate text-xs text-slate-400">
                        {p.leader_email}
                      </p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-white tabular-nums">
                      {formatInr(p.expected_amount)}
                      <p className="text-xs text-slate-400">
                        {`₹${p.round === 2 ? ROUND_2_FEE_PER_MEMBER : FEE_PER_MEMBER} × ${p.member_count} Avengers`}
                      </p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <p className="font-semibold text-white tabular-nums">
                        {formatInr(Number(p.amount ?? 0))}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatDateTime(p.submitted_at)}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-mono text-[13px] text-slate-200">
                        {p.transaction_id}
                      </p>
                      <p className="text-xs text-slate-400">
                        {p.has_screenshot ? "Screenshot" : "No screenshot"}
                        {p.received_on
                          ? `, received ${formatDate(p.received_on)}`
                          : ""}
                      </p>
                    </td>
                    <td className="max-w-48 px-3 py-3">
                      <StatusBadge status={queueStatus(p)} />
                      {undecided(p) && p.resubmitted_at ? (
                        <p className="mt-1.5 text-xs font-semibold text-sky-200">
                          Corrected by the team
                        </p>
                      ) : null}
                      {undecided(p) && p.warnings.length > 0 ? (
                        <p
                          className="mt-1.5 flex items-start gap-1 text-xs text-amber-200"
                          title={p.warnings.map((w) => w.detail).join(" ")}
                        >
                          <TriangleAlert
                            className="mt-px h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          {p.warnings.map((w) => w.label).join(", ")}
                        </p>
                      ) : null}
                      {(p.reviewed_by_email ?? p.verification_started_email) ? (
                        <p className="mt-1 truncate text-xs text-slate-400">
                          {p.reviewed_by_email ?? p.verification_started_email}
                        </p>
                      ) : null}
                      {p.email.status === "not_due" ? null : (
                        <p
                          className={`mt-1 text-xs ${emailDue(p) ? "text-amber-200" : "text-slate-300"}`}
                        >
                          {EMAIL_TEXT[p.email.status]}
                          {p.email.sentAt
                            ? ` ${formatDateTime(p.email.sentAt)}`
                            : ""}
                        </p>
                      )}
                    </td>
                    {/* Always in view, however narrow the screen is. */}
                    <td className="sticky right-0 bg-slate-900 px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setOpen(p.id)}
                        aria-label={`${undecided(p) ? "Review" : "Details"}: ${p.team_code}, Round ${p.round}`}
                        className={
                          undecided(p)
                            ? primaryButtonClass
                            : secondaryButtonClass
                        }
                      >
                        {undecided(p) ? "Review" : "Details"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...pager} />
      </AdminCard>

      {open ? (
        <PaymentReview
          paymentId={open}
          isAdmin={isAdmin}
          onClose={() => {
            setOpen(null);
            // Opening a payment marks it "under review".
            onChanged();
          }}
          onChanged={onChanged}
        />
      ) : null}
    </div>
  );
}
