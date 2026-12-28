import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  Download,
  FileText,
  Info,
  LoaderCircle,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EnergyBoundary, EnergySparks } from "@/components/ui/EnergyField";
import {
  publicContentApi,
  formatBytes,
  formatDate,
  type PublicPpt,
} from "@/lib/adminApi";

/**
 * Public Sample PPT page. Shows only the approved, published PPT that is
 * currently within its publishing date range. Download goes through the
 * public-content Edge Function (short-lived signed URL) — no storage paths are
 * ever exposed.
 */
export function SamplePptPage() {
  const [ppt, setPpt] = useState<PublicPpt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await publicContentApi.ppt();
    setLoading(false);
    if (!res.ok) {
      setError(res.errors[0] ?? "Could not load the Sample PPT.");
      return;
    }
    setPpt(res.data.ppt);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDownload = async () => {
    if (!ppt) return;
    setDownloading(true);
    setDownloadError(null);
    const res = await publicContentApi.pptDownload(ppt.id);
    setDownloading(false);
    if (!res.ok) {
      setDownloadError(
        res.errors[0] ?? "The Sample PPT is no longer available.",
      );
      return;
    }
    window.location.href = res.data.url;
  };

  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      <section className="relative overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-28">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_78%_12%,rgba(36,110,76,0.38),rgba(8,44,28,0.2)_50%,transparent_80%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-30"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-tech-dots opacity-40"
          aria-hidden="true"
        />
        <EnergyBoundary />
        <EnergySparks
          sparks={[
            { left: "10%", top: "24%", size: 2, delay: "0s", duration: "5.4s" },
            {
              left: "82%",
              top: "30%",
              size: 2.5,
              delay: "1.6s",
              duration: "6.2s",
            },
            {
              left: "70%",
              top: "78%",
              size: 2,
              delay: "2.8s",
              duration: "5.8s",
            },
          ]}
        />

        <div className="relative mx-auto w-full max-w-3xl px-5 sm:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", to: ROUTES.HOME },
              { label: "Sample PPT" },
            ]}
          />

          {loading ? (
            <div className="mt-16 flex items-center justify-center gap-2 text-sm text-sage-muted">
              <LoaderCircle
                className="h-5 w-5 animate-spin text-emerald-300"
                aria-hidden="true"
              />
              Loading…
            </div>
          ) : error ? (
            <div className="surface-card mt-10 rounded-3xl p-8 text-center">
              <Info
                className="mx-auto h-10 w-10 text-emerald-400"
                aria-hidden="true"
              />
              <p className="mt-4 text-sm text-sage-muted">{error}</p>
            </div>
          ) : !ppt ? (
            <div className="surface-card mt-10 rounded-3xl p-8 text-center sm:p-12">
              <Info
                className="mx-auto h-12 w-12 text-emerald-400"
                aria-hidden="true"
              />
              <h1 className="mt-5 font-display text-2xl font-semibold text-sage-bright sm:text-3xl">
                Sample PPT is not available right now
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-sage-muted">
                The official Sample PPT will appear here once it is published by
                the organisers and while it is within its publishing window.
              </p>
              <div className="mt-7 flex justify-center">
                <Link
                  to={ROUTES.HOME}
                  className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  Back to Home
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-8">
              <div className="animate-hero-enter inline-flex items-center gap-2.5 rounded-full border border-emerald-400/25 bg-emerald-950/45 px-4 py-1.5 backdrop-blur-md">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-200 uppercase">
                  UDBHAV 2K27 · Official Template
                </span>
              </div>

              <div className="relative mt-6 overflow-hidden rounded-3xl border border-emerald-400/20 bg-[linear-gradient(160deg,rgba(9,24,17,0.85)_0%,rgba(4,12,8,0.92)_100%)] p-7 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] sm:p-10">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent"
                />
                <div className="flex items-start gap-4">
                  <span
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 shadow-[0_0_24px_-8px_rgba(52,211,153,0.8)]"
                    aria-hidden="true"
                  >
                    <FileText className="h-8 w-8" />
                  </span>
                  <div className="min-w-0">
                    <h1 className="font-display text-2xl font-bold tracking-tight text-sage-bright sm:text-3xl">
                      {ppt.title}
                    </h1>
                    <p className="mt-1 font-mono text-[11px] tracking-wide text-emerald-300/80">
                      {ppt.fileName} · {formatBytes(ppt.fileSize)}
                    </p>
                  </div>
                </div>

                {ppt.description ? (
                  <p className="mt-6 text-base leading-relaxed text-sage-muted whitespace-pre-line">
                    {ppt.description}
                  </p>
                ) : null}

                {ppt.publishStart || ppt.publishEnd ? (
                  <p className="mt-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-950/40 px-4 py-2 text-xs text-emerald-200">
                    <CalendarClock className="h-4 w-4" aria-hidden="true" />
                    Available{" "}
                    {ppt.publishStart
                      ? `from ${formatDate(ppt.publishStart)}`
                      : "now"}
                    {ppt.publishEnd
                      ? ` until ${formatDate(ppt.publishEnd)}`
                      : ""}
                  </p>
                ) : null}

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleDownload()}
                    disabled={downloading}
                    data-testid="sample-ppt-download"
                    className="cta-energy inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-7 py-3.5 text-sm font-bold tracking-[0.04em] text-emerald-950 uppercase shadow-[0_0_28px_-6px_rgba(16,185,129,0.9)] transition-all duration-200 hover:shadow-[0_0_36px_-4px_rgba(52,211,153,1)] active:scale-[0.98] disabled:opacity-50"
                  >
                    {downloading ? (
                      <LoaderCircle
                        className="h-5 w-5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Download className="h-5 w-5" aria-hidden="true" />
                    )}
                    {downloading
                      ? "Preparing download…"
                      : "Download Sample PPT"}
                  </button>
                  <Link
                    to={ROUTES.HOME}
                    className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/40 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-colors hover:border-emerald-300/70 hover:text-white"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back to Home
                  </Link>
                </div>
                {downloadError ? (
                  <p role="alert" className="mt-3 text-sm text-rose-300">
                    {downloadError}
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
