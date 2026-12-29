import { useState } from "react";
import { Download } from "lucide-react";
import {
  AdminCard,
  Alert,
  adminInputClass,
  adminLabelClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { adminApi, downloadCsv } from "@/lib/adminApi";
import { LEAD_ROLE, VERIFIER_ROLE } from "@/lib/adminLabels";

const GROUPS: { title: string; reports: [string, string, string][] }[] = [
  {
    title: "Registrations",
    reports: [
      [
        "confirmed_registrations",
        "Confirmed registrations",
        "Complete teams with a verified Round 1 payment",
      ],
      [
        "incomplete_registrations",
        "Incomplete registrations",
        "Drafts, expired drafts and teams with missing Avengers",
      ],
      [
        "domain_teams",
        "Teams by domain",
        "Every submitted team with its status",
      ],
    ],
  },
  {
    title: "Payments",
    reports: [
      [
        "round_revenue",
        "Revenue by round",
        "Verified revenue, with unverified amounts in their own columns",
      ],
      ["verified_payments", "Verified payments", "Counted as revenue"],
      [
        "pending_payments",
        "Pending payments",
        "Waiting for verification or correction. Not revenue.",
      ],
      ["rejected_payments", "Rejected payments", "With reasons. Not revenue."],
    ],
  },
  {
    title: "Emails",
    reports: [
      [
        "emails_sent",
        "Emails sent",
        "Recipient, sender, time and the mail server's answer",
      ],
      ["email_failures", "Email failures", "Not delivered, with the error"],
    ],
  },
  {
    title: "Evaluation and activity",
    reports: [
      [
        "ppt_submissions",
        "PPT submissions",
        "Received and pending PPTs, scores and shortlist",
      ],
      [
        "evaluation_progress",
        "Evaluation progress",
        "PPT and evaluation totals per domain",
      ],
      [
        "lead_activity",
        `${LEAD_ROLE} activity`,
        "Recorded actions of every lead",
      ],
      [
        "verifier_activity",
        `${VERIFIER_ROLE} activity`,
        "Decisions, notes, emails and sign-ins of every verifier",
      ],
      ["audit_activity", "Audit activity", "The complete audit log"],
    ],
  },
];

export function ReportsSection() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const download = async (type: string, title: string) => {
    setBusy(type);
    setMessage(null);
    const res = await adminApi.report(type, {
      from: from || undefined,
      to: to || undefined,
    });
    setBusy(null);
    if (!res.ok)
      return setMessage({
        tone: "error",
        text: res.errors[0] ?? "Could not build the report.",
      });
    if (res.data.rows.length === 0)
      return setMessage({
        tone: "info",
        text: `${title}: there is nothing to export for these dates.`,
      });
    const range = [from, to].filter(Boolean).join("-to-");
    downloadCsv(
      `udbhav-${type.replace(/_/g, "-")}-${range || new Date().toISOString().slice(0, 10)}.csv`,
      [res.data.columns, ...res.data.rows],
    );
    setMessage({
      tone: "success",
      text: `${title}: ${res.data.rows.length} rows downloaded.`,
    });
  };

  return (
    <div className="space-y-5">
      <AdminCard>
        <div className="grid gap-3 sm:max-w-lg sm:grid-cols-2">
          <div>
            <label htmlFor="report-from" className={adminLabelClass}>
              From (optional)
            </label>
            <input
              id="report-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="report-to" className={adminLabelClass}>
              To (optional)
            </label>
            <input
              id="report-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={adminInputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-400">
          Dates use the day a team registered, a payment was submitted or an
          action happened. Every download is recorded in the audit log.
        </p>
      </AdminCard>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      {GROUPS.map((group) => (
        <AdminCard key={group.title} title={group.title}>
          <ul className="divide-y divide-slate-800">
            {group.reports.map(([type, title, text]) => (
              <li
                key={type}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-medium text-white">{title}</p>
                  <p className="text-sm text-slate-400">{text}</p>
                </div>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void download(type, title)}
                  aria-label={`Download ${title} as CSV`}
                  className={secondaryButtonClass}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {busy === type ? "Preparing…" : "CSV"}
                </button>
              </li>
            ))}
          </ul>
        </AdminCard>
      ))}
    </div>
  );
}
