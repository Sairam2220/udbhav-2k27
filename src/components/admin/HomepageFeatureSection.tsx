import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Home,
  RefreshCw,
  XCircle,
} from "lucide-react";
import {
  AdminCard,
  Alert,
  adminInputClass,
} from "@/components/admin/AdminShell";
import {
  adminApi,
  formatDateTime,
  publicContentApi,
  type FeatureConfig,
} from "@/lib/adminApi";
import { ROUTES } from "@/constants/routes";
import { Link } from "react-router-dom";
import { HomeButtonVisibility } from "@/components/admin/HomeButtonVisibility";
import { useLoad } from "@/hooks/useLoad";

type FeatureChoice = "sample_ppt" | "tasks" | "none";

const OPTIONS: {
  id: FeatureChoice;
  label: string;
  description: string;
  icon: typeof Home;
}[] = [
  {
    id: "sample_ppt",
    label: "Sample PPT",
    description:
      "Show the Sample PPT button below Know Your Payment Status whenever an approved PPT is published and within its date range.",
    icon: FileText,
  },
  {
    id: "tasks",
    label: "Tasks",
    description:
      "Show the Tasks button below Know Your Payment Status whenever approved tasks are active within their date range.",
    icon: CheckCircle2,
  },
  {
    id: "none",
    label: "Disable Feature Slot",
    description: "Hide this additional homepage button.",
    icon: XCircle,
  },
];

export function HomepageFeatureSection() {
  const buttons = useLoad(publicContentApi.homeButtons);
  const [config, setConfig] = useState<FeatureConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [choice, setChoice] = useState<FeatureChoice>("none");
  const [fallback, setFallback] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.featureGet();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load homepage feature config.");
      return;
    }
    setConfig(res.data);
    setChoice(res.data.selected_feature);
    setFallback(res.data.fallback_to_other);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    const res = await adminApi.featureSet(choice, fallback);
    setSaving(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not save feature selection.");
      return;
    }
    setConfig(res.data);
    setChoice(res.data.selected_feature);
    setFallback(res.data.fallback_to_other);
    setSuccess(
      "Homepage feature selection saved. The public homepage picks it up immediately.",
    );
  };

  const resolvedLabel =
    !config || config.resolved === "none"
      ? "No button"
      : config.resolved === "sample_ppt"
        ? "Sample PPT"
        : "Tasks";

  return (
    <div className="space-y-5">
      {buttons.error ? <Alert tone="error">{buttons.error}</Alert> : null}
      {buttons.data ? (
        <>
          <HomeButtonVisibility
            button="samplePpt"
            visible={buttons.data.samplePpt}
            note={
              config && !config.available.sample_ppt
                ? "No Sample PPT is published right now. Publish one in the Sample PPT tab, or visitors find an empty page."
                : undefined
            }
            onChanged={() => {
              void buttons.reload();
              void load();
            }}
          />
          <HomeButtonVisibility
            button="taskBoard"
            visible={buttons.data.taskBoard}
            onChanged={() => void buttons.reload()}
          />
        </>
      ) : null}
      {success ? <Alert tone="success">{success}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <AdminCard
        title="Additional Button"
        subtitle="One more button, below the others: on the left edge of large screens, in the menu of smaller ones. Sample PPT also needs its switch above to be on."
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
        {loading && !config ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading…</p>
        ) : (
          <div className="space-y-5">
            {/* Current state */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                <p className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
                  Selected Preference
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {config?.selected_feature === "none" || !config
                    ? "Feature Slot Disabled"
                    : config.selected_feature === "sample_ppt"
                      ? "Sample PPT"
                      : "Tasks"}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                <p className="font-mono text-[10px] tracking-[0.12em] text-emerald-300/80 uppercase">
                  Currently Shown Publicly
                </p>
                <p className="mt-1 text-sm font-semibold text-emerald-200">
                  {resolvedLabel}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                <p className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
                  Last Updated
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {formatDateTime(config?.updated_at ?? null)}
                </p>
              </div>
            </div>

            {/* Availability */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/50 px-4 py-3">
                <span className="text-sm text-slate-300">
                  Sample PPT available
                </span>
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${config?.available.sample_ppt ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" : "border-slate-600 bg-slate-800 text-slate-400"}`}
                >
                  {config?.available.sample_ppt ? "Yes" : "No"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/50 px-4 py-3">
                <span className="text-sm text-slate-300">Tasks available</span>
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${config?.available.tasks ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" : "border-slate-600 bg-slate-800 text-slate-400"}`}
                >
                  {config?.available.tasks ? "Yes" : "No"}
                </span>
              </div>
            </div>

            {/* Selection */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = choice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setChoice(opt.id)}
                    aria-pressed={active}
                    className={`flex flex-col rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? "border-emerald-500/60 bg-emerald-500/10 ring-1 ring-emerald-500/40"
                        : "border-slate-800 bg-slate-950/40 hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`h-5 w-5 ${active ? "text-emerald-300" : "text-slate-400"}`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-white">
                        {opt.label}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4">
              <input
                type="checkbox"
                checked={fallback}
                onChange={(e) => setFallback(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald-500"
              />
              <span>
                <span className="block text-sm font-medium text-slate-200">
                  Automatic fallback to the other feature
                </span>
                <span className="mt-0.5 block text-xs text-slate-400">
                  If the selected feature is unavailable (e.g. the PPT is not
                  published or has expired), show the other feature if it is
                  eligible. Otherwise hide the button. Only one feature is ever
                  displayed.
                </span>
              </span>
            </label>

            {/* Preview of the homepage slot */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
              <p className="font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
                Preview
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Appearance on the homepage left-side vertical button group:
              </p>
              <div className="mt-4 flex flex-col items-start gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-r-full border border-l-0 border-emerald-300/50 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 py-2.5 pr-5 pl-4 text-[12px] font-bold tracking-[0.1em] text-emerald-950 uppercase">
                  Register Now
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="inline-flex items-center rounded-r-full border border-l-0 border-emerald-300/40 bg-slate-900 py-2.5 pr-5 pl-4 text-[12px] font-bold tracking-[0.1em] text-emerald-200 uppercase">
                  Know Your Payment Status
                </span>
                {choice !== "none" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-r-full border border-l-0 border-emerald-300/40 bg-slate-900 py-2.5 pr-5 pl-4 text-[12px] font-bold tracking-[0.1em] text-emerald-200 uppercase">
                    {choice === "sample_ppt" ? "Sample PPT" : "Tasks"}
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-xs text-slate-500">
                The button appears only when the chosen feature is publicly
                available. The final availability is recalculated on save.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void save()}
                disabled={
                  saving ||
                  (config !== null &&
                    choice === config.selected_feature &&
                    fallback === config.fallback_to_other)
                }
                className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-emerald-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save Feature Selection"}
              </button>
              <Link
                to={ROUTES.HOME}
                target="_blank"
                rel="noreferrer noopener"
                className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 ${adminInputClass.includes("x") ? "" : ""}`}
              >
                Open public homepage
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
