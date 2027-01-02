import { useMemo, useState } from "react";
import { Download, ExternalLink, RefreshCw } from "lucide-react";
import {
  AdminCard,
  Alert,
  Drawer,
  EmptyState,
  StatCard,
  StatusBadge,
  adminInputClass,
  adminLabelClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { HomeButtonVisibility } from "@/components/admin/HomeButtonVisibility";
import { Pager, usePager } from "@/components/admin/Pager";
import { useLoad } from "@/hooks/useLoad";
import {
  adminApi,
  downloadCsv,
  formatBytes,
  saveBlob,
  type ApiResult,
  type PptSubmissionRow,
  type PptSubmissionSettings,
  type PptSubmissionStatus,
} from "@/lib/adminApi";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { domainName } from "@/lib/adminLabels";
import { PAYMENT_STATE_LABELS, formatIst } from "@/lib/pptSubmission";

const STATUS: Record<PptSubmissionStatus, string> = {
  submitted: "Submitted",
  resubmitted: "Resubmitted",
  not_submitted: "Not submitted",
  payment_not_approved: "Payment not approved",
};
const rowActionClass =
  "inline-flex items-center gap-1 py-0.5 font-medium text-emerald-300 underline underline-offset-4 hover:text-white";
const IST = "+05:30";
/** The value of a date-time field, in India's time. */
const toField = (iso: string | null) =>
  iso
    ? new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(0, 16)
    : "";

type Message = { tone: "success" | "error"; text: string } | null;

export function PptSubmissionsSection({
  changes,
  onOpenTeam,
}: {
  /** Goes up when a team was changed elsewhere, so the list loads again. */
  changes: number;
  onOpenTeam: (teamId: string) => void;
}) {
  const { data, error, loading, reload } = useLoad(
    adminApi.pptSubmissions,
    String(changes),
  );
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("all");
  const [status, setStatus] = useState("received");
  const [message, setMessage] = useState<Message>(null);
  const [history, setHistory] = useState<PptSubmissionRow | null>(null);

  const all = useMemo(() => data?.rows ?? [], [data]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter(
        (r) =>
          (!q ||
            r.teamId.toLowerCase().includes(q) ||
            r.teamName.toLowerCase().includes(q)) &&
          (domain === "all" || r.domainId === domain) &&
          (status === "all" ||
            (status === "received" ? r.submission : r.status === status)),
      )
      .sort((a, b) =>
        (b.submission?.submittedAt ?? "").localeCompare(
          a.submission?.submittedAt ?? "",
        ),
      );
  }, [all, search, domain, status]);
  const { pageRows, pager } = usePager(rows);

  const download = async (
    request: () => Promise<ApiResult<Blob>>,
    name: string,
  ) => {
    setMessage(null);
    const res = await request();
    if (res.ok) saveBlob(res.data, name);
    else
      setMessage({
        tone: "error",
        text: res.errors[0] ?? "Could not open the PPT.",
      });
  };
  const open = (row: PptSubmissionRow) => {
    const s = row.submission!;
    if (s.isLink) window.open(s.fileName!, "_blank", "noopener,noreferrer");
    else
      void download(
        () => adminApi.submissionFile(row.id),
        `${row.teamId} - ${s.fileName ?? "presentation"}`,
      );
  };

  const exportCsv = () => {
    downloadCsv(
      `udbhav-ppt-submissions-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        [
          "Team ID",
          "Team Name",
          "Domain",
          "Round 1 Payment",
          "Submission Status",
          "File or Link",
          "File Size (bytes)",
          "Submitted (IST)",
          "Earlier Versions",
          "Evaluation",
        ],
        ...rows.map((r) => [
          r.teamId,
          r.teamName,
          domainName(r.domainId),
          PAYMENT_STATE_LABELS[r.paymentStatus],
          STATUS[r.status],
          r.submission?.fileName,
          r.submission?.fileSize,
          toField(r.submission?.submittedAt ?? null).replace("T", " "),
          r.submission?.earlierVersions,
          r.submission?.evaluationStatus.replace(/_/g, " "),
        ]),
      ],
    );
    void adminApi.exportLogged("ppt_submission_management", rows.length);
  };

  if (!data)
    return error ? (
      <Alert tone="error">{error}</Alert>
    ) : (
      <EmptyState>Loading PPT submissions…</EmptyState>
    );
  const { summary, settings } = data;
  const latest = all
    .filter((r) => r.submission)
    .sort((a, b) =>
      b.submission!.submittedAt.localeCompare(a.submission!.submittedAt),
    )
    .slice(0, 5);

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          type="button"
          disabled={loading}
          onClick={() => void reload()}
          className={secondaryButtonClass}
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      <HomeButtonVisibility
        button="pptSubmission"
        visible={settings.visible}
        onChanged={() => void reload()}
      />
      <SettingsCard settings={settings} onChanged={() => void reload()} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Eligible teams"
          value={String(summary.eligible)}
          hint="Round 1 payment approved"
        />
        <StatCard label="PPTs submitted" value={String(summary.submitted)} />
        <StatCard
          label="Pending submissions"
          value={String(summary.pending)}
          hint="Received, not evaluated yet"
        />
        <StatCard
          label="Not submitted yet"
          value={String(summary.notSubmitted)}
          hint="Eligible teams without a PPT"
          tone={summary.notSubmitted ? "waiting" : "default"}
        />
        <StatCard
          label="Completion"
          value={summary.completion === null ? "—" : `${summary.completion}%`}
          hint={`${summary.eligibleSubmitted} of ${summary.eligible} eligible teams`}
        />
        <StatCard
          label="Blocked teams"
          value={String(summary.blocked)}
          hint="Payment not approved"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <AdminCard title="Submissions by domain">
          {summary.domains.length === 0 ? (
            <EmptyState>No teams yet.</EmptyState>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="py-1.5 pr-3 font-medium">Domain</th>
                  <th className="px-3 py-1.5 text-right font-medium">
                    Submitted
                  </th>
                  <th className="py-1.5 pl-3 text-right font-medium">
                    Eligible
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {summary.domains.map((d) => (
                  <tr key={d.domainId} className="border-t border-slate-800">
                    <td className="py-2 pr-3 text-slate-200">
                      {domainName(d.domainId)}
                    </td>
                    <td className="px-3 py-2 text-right text-white">
                      {d.submitted}
                    </td>
                    <td className="py-2 pl-3 text-right text-slate-300">
                      {d.eligible}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </AdminCard>
        <AdminCard title="Latest submissions">
          {latest.length === 0 ? (
            <EmptyState>No PPT has been submitted yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-800 text-sm">
              {latest.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 first:pt-0 last:pb-0"
                >
                  <span className="min-w-0 break-words text-white">
                    {r.teamName}{" "}
                    <span className="text-xs text-slate-400">{r.teamId}</span>
                  </span>
                  <span className="text-xs text-slate-300">
                    {formatIst(r.submission!.submittedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>

      <AdminCard title="Submissions">
        <div className="mb-5 grid items-end gap-3 sm:grid-cols-3 lg:grid-cols-[1fr_14rem_14rem_auto]">
          <div>
            <label htmlFor="sub-search" className={adminLabelClass}>
              Search
            </label>
            <input
              id="sub-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Team ID or name"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="sub-domain" className={adminLabelClass}>
              Domain
            </label>
            <select
              id="sub-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className={adminInputClass}
            >
              <option value="all">All domains</option>
              {EVENT_DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sub-status" className={adminLabelClass}>
              Submission status
            </label>
            <select
              id="sub-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={adminInputClass}
            >
              <option value="received">All received PPTs</option>
              {Object.entries(STATUS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
              <option value="all">All teams</option>
            </select>
          </div>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={exportCsv}
            className={secondaryButtonClass}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>
        {rows.length === 0 ? (
          <EmptyState>
            {status === "received" && !search && domain === "all"
              ? "No PPT has been submitted yet."
              : "No teams match."}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Team ID</th>
                  <th className="px-3 py-2 font-medium">Team Name</th>
                  <th className="px-3 py-2 font-medium">Domain</th>
                  <th className="px-3 py-2 font-medium">PPT file</th>
                  <th className="px-3 py-2 font-medium">Submitted</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => {
                  const s = r.submission;
                  return (
                    <tr
                      key={r.id}
                      className="border-t border-slate-800 align-top hover:bg-slate-800/30"
                    >
                      <td className="px-3 py-3 whitespace-nowrap text-slate-200">
                        {r.teamId}
                      </td>
                      <td className="px-3 py-3 font-medium break-words text-white">
                        {r.teamName}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {domainName(r.domainId)}
                      </td>
                      <td className="max-w-64 px-3 py-3 break-words text-slate-200">
                        {s?.fileName ?? "—"}
                        {s ? (
                          <span className="block text-xs text-slate-400">
                            {[
                              s.fileSize ? formatBytes(s.fileSize) : null,
                              s.source === "organiser"
                                ? "Added by an organiser"
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {s ? formatIst(s.submittedAt) : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={STATUS[r.status]} />
                        {s && r.paymentStatus !== "approved" ? (
                          <p className="mt-1 text-xs text-amber-200">
                            Payment is no longer approved
                          </p>
                        ) : null}
                        {s?.earlierVersions ? (
                          <button
                            type="button"
                            onClick={() => setHistory(r)}
                            className="mt-1 block text-xs text-slate-300 underline underline-offset-4"
                          >
                            {s.earlierVersions} earlier{" "}
                            {s.earlierVersions === 1 ? "version" : "versions"}
                          </button>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        {s ? (
                          <div className="flex justify-end gap-3 whitespace-nowrap">
                            {s.driveUrl ? (
                              <a
                                href={s.driveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Preview in Google Drive. Needs the organisers' Google account."
                                className={rowActionClass}
                              >
                                <ExternalLink
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                                View
                              </a>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => open(r)}
                              className={rowActionClass}
                            >
                              {s.isLink ? "Open link" : "Download"}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenTeam(r.id)}
                              className={rowActionClass}
                            >
                              Review
                            </button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...pager} />
      </AdminCard>

      {history ? (
        <Versions
          row={history}
          onClose={() => setHistory(null)}
          onDownload={download}
        />
      ) : null}
    </div>
  );
}

function SettingsCard({
  settings,
  onChanged,
}: {
  settings: PptSubmissionSettings;
  onChanged: () => void;
}) {
  const [deadline, setDeadline] = useState(toField(settings.deadline));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const run = async (
    request: () => Promise<ApiResult<unknown>>,
    done: string,
  ) => {
    setBusy(true);
    setMessage(null);
    const res = await request();
    setBusy(false);
    setMessage(
      res.ok
        ? { tone: "success", text: done }
        : { tone: "error", text: res.errors[0] ?? "Could not save." },
    );
    if (res.ok) onChanged();
  };
  const { drive } = settings;

  return (
    <AdminCard title="Submission settings">
      {message ? (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      ) : null}
      <p className="mb-5 text-sm text-slate-300" data-testid="ppt-accepting">
        {settings.accepting ? (
          <strong className="font-semibold text-emerald-200">
            Eligible teams can submit now.
          </strong>
        ) : (
          <>
            <strong className="font-semibold text-amber-200">
              Teams cannot submit now.
            </strong>{" "}
            {settings.closedReason ?? "The page is hidden from the Home Page."}
          </>
        )}
      </p>
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        <Choice
          label="Submission window"
          value={settings.open}
          options={["Open", "Closed"]}
          disabled={busy}
          onChange={(open) =>
            void run(
              () => adminApi.pptSubmissionSettings({ open }),
              open
                ? "The submission window is open."
                : "The submission window is closed.",
            )
          }
        />
        <Choice
          label="Allow resubmission"
          value={settings.resubmission}
          options={["On", "Off"]}
          hint="Teams can replace a PPT until its evaluation starts. Earlier versions are kept."
          disabled={busy}
          onChange={(resubmission) =>
            void run(
              () => adminApi.pptSubmissionSettings({ resubmission }),
              resubmission
                ? "Teams can replace their PPT."
                : "Each team can submit once.",
            )
          }
        />
        <div>
          <label htmlFor="ppt-deadline" className={adminLabelClass}>
            Deadline (IST)
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="ppt-deadline"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={`${adminInputClass} max-w-60`}
            />
            <button
              type="button"
              disabled={
                busy || !deadline || deadline === toField(settings.deadline)
              }
              onClick={() =>
                void run(
                  () =>
                    adminApi.pptSubmissionSettings({
                      deadline: `${deadline}:00${IST}`,
                    }),
                  "The deadline is saved.",
                )
              }
              className={secondaryButtonClass}
            >
              Save
            </button>
            {settings.deadline ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDeadline("");
                  void run(
                    () => adminApi.pptSubmissionSettings({ deadline: null }),
                    "The deadline is removed.",
                  );
                }}
                className={secondaryButtonClass}
              >
                Remove
              </button>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            {settings.deadline
              ? `Closes by itself on ${formatIst(settings.deadline)}.`
              : "No deadline is set. The window stays open until you close it."}
          </p>
        </div>
        <div>
          <p className={adminLabelClass}>Google Drive</p>
          <p className="text-sm text-slate-300">
            {!drive.configured
              ? "Not set up. Add the three Google Drive secrets to the Edge Functions first. Teams cannot submit until then."
              : !drive.connected
                ? "The secrets are set. Create the folder to finish."
                : "Connected. Files are stored in the organisers' Drive."}
          </p>
          {drive.configured ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(adminApi.pptDriveConnect, "Google Drive works.")
                }
                className={secondaryButtonClass}
              >
                {drive.connected ? "Check connection" : "Create Drive folder"}
              </button>
              {drive.folderUrl ? (
                <a
                  href={drive.folderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-emerald-300 underline underline-offset-4"
                >
                  Open folder
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </AdminCard>
  );
}

function Choice({
  label,
  value,
  options,
  hint,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean;
  options: [string, string];
  hint?: string;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div>
      <p className={adminLabelClass}>{label}</p>
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-grid grid-cols-2 gap-1 rounded-lg bg-slate-950 p-1"
      >
        {options.map((text, i) => {
          const own = i === 0;
          return (
            <button
              key={text}
              type="button"
              role="radio"
              aria-checked={value === own}
              disabled={disabled}
              onClick={() => value !== own && onChange(own)}
              className={`rounded-md px-5 py-2 text-sm font-medium disabled:opacity-60 ${
                value === own
                  ? own
                    ? "bg-emerald-500 text-emerald-950"
                    : "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              {text}
            </button>
          );
        })}
      </div>
      {hint ? <p className="mt-1.5 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

function Versions({
  row,
  onClose,
  onDownload,
}: {
  row: PptSubmissionRow;
  onClose: () => void;
  onDownload: (
    request: () => Promise<ApiResult<Blob>>,
    name: string,
  ) => Promise<void>;
}) {
  const { data, error } = useLoad(
    () => adminApi.pptSubmissionVersions(row.id),
    row.id,
  );
  return (
    <Drawer title={`${row.teamName}: PPT versions`} onClose={onClose}>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <ul className="divide-y divide-slate-800">
        {(data?.versions ?? []).map((v) => (
          <li
            key={v.id}
            className="flex flex-wrap items-start justify-between gap-3 py-3"
          >
            <div className="min-w-0 text-sm">
              <p className="font-medium break-words text-white">
                Version {v.version}: {v.file_name ?? v.external_url}
              </p>
              <p className="text-xs text-slate-400">
                Submitted {formatIst(v.submitted_at)}
                {v.replaced_at ? `, replaced ${formatIst(v.replaced_at)}` : ""}
              </p>
            </div>
            {v.external_url ? null : (
              <button
                type="button"
                onClick={() =>
                  void onDownload(
                    () => adminApi.pptVersionFile(v.id),
                    `${row.teamId} v${v.version} - ${v.file_name}`,
                  )
                }
                className={secondaryButtonClass}
              >
                Download
              </button>
            )}
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
