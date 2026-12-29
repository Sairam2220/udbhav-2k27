import { useEffect, useRef, useState } from "react";
import { KnowYourStatus } from "@/components/sections/KnowYourStatus";
import { Link } from "react-router-dom";
import { ArrowUpRight, FileText, ListChecks } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { publicContentApi } from "@/lib/adminApi";

type FeatureKey = "sample_ppt" | "tasks" | "none";

/**
 * Fixed left-side button group.
 *
 * 1) Register Now — a horizontal emerald edge tab. Page containers keep a
 *    matching gutter (see .public-shell) so the tabs never cover content.
 * 2) Know Your Payment Status — always there; opens a small panel beside it.
 * 3) Dynamic feature button — appears below those two, in the
 *    same column, with the same width/alignment/style. It shows "Sample PPT"
 *    or "Tasks" depending on the admin's Homepage Feature Control selection,
 *    and only when that feature is publicly available. Only ONE feature button
 *    is ever rendered; if neither is available the slot is hidden entirely.
 *
 * Hidden on small screens where the navbar and mobile drawer provide the
 * primary actions.
 */
export function LeftRegisterButton() {
  const [feature, setFeature] = useState<FeatureKey>("none");

  useEffect(() => {
    let active = true;
    let timer: number | undefined;

    const load = async () => {
      const res = await publicContentApi.feature();
      if (!active) return;
      setFeature(res.ok ? res.data.resolved : "none");
    };

    void load();
    // Re-check periodically so a PPT/task window opening or closing is picked
    // up without a reload.
    timer = window.setInterval(() => void load(), 60_000);
    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="fixed top-1/2 left-0 z-40 hidden -translate-y-1/2 flex-col items-start gap-3 lg:flex">
      <Link
        to={ROUTES.REGISTER}
        aria-label="Register Now for UDBHAV 2K27"
        className="group block"
      >
        <span className="cta-energy relative inline-flex h-10 items-center gap-2 rounded-r-full border border-l-0 border-emerald-300/50 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 pr-3.5 pl-2.5 min-[96rem]:pr-4 min-[96rem]:pl-4 text-emerald-950 shadow-[0_0_28px_-4px_rgba(16,185,129,0.95)] transition-all duration-300 group-hover:shadow-[0_0_38px_-2px_rgba(52,211,153,1)] group-active:scale-[0.97]">
          <span className="relative text-[11px] leading-none font-bold tracking-[0.04em] min-[96rem]:text-xs min-[96rem]:tracking-[0.08em] whitespace-nowrap uppercase">
            Register Now
          </span>
          <ArrowUpRight
            className="relative hidden h-4 w-4 shrink-0 min-[96rem]:block transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </span>
      </Link>

      <StatusTab />

      {/* Dynamic feature slot — one button below the two fixed ones. */}
      {feature === "sample_ppt" ? (
        <Link
          to={ROUTES.SAMPLE_PPT}
          aria-label="Open Sample PPT"
          data-testid="home-feature-slot"
          data-feature="sample_ppt"
          className="group block"
        >
          <span className="relative inline-flex h-10 items-center gap-2 rounded-r-full border border-l-0 border-emerald-300/40 bg-[#03120c]/90 pr-3.5 pl-2.5 min-[96rem]:pr-4 min-[96rem]:pl-4 text-emerald-200 shadow-[0_0_22px_-8px_rgba(52,211,153,0.8)] backdrop-blur-md transition-all duration-300 group-hover:border-emerald-200/70 group-hover:text-white group-hover:shadow-[0_0_32px_-4px_rgba(52,211,153,0.95)] group-active:scale-[0.97]">
            <FileText
              className="relative hidden h-4 w-4 shrink-0 text-emerald-300 min-[96rem]:block"
              aria-hidden="true"
            />
            <span className="relative text-[11px] leading-none font-bold tracking-[0.04em] min-[96rem]:text-xs min-[96rem]:tracking-[0.08em] whitespace-nowrap uppercase">
              Sample PPT
            </span>
          </span>
        </Link>
      ) : feature === "tasks" ? (
        <Link
          to={ROUTES.TASKS}
          aria-label="Open Tasks"
          data-testid="home-feature-slot"
          data-feature="tasks"
          className="group block"
        >
          <span className="relative inline-flex h-10 items-center gap-2 rounded-r-full border border-l-0 border-emerald-300/40 bg-[#03120c]/90 pr-3.5 pl-2.5 min-[96rem]:pr-4 min-[96rem]:pl-4 text-emerald-200 shadow-[0_0_22px_-8px_rgba(52,211,153,0.8)] backdrop-blur-md transition-all duration-300 group-hover:border-emerald-200/70 group-hover:text-white group-hover:shadow-[0_0_32px_-4px_rgba(52,211,153,0.95)] group-active:scale-[0.97]">
            <ListChecks
              className="relative hidden h-4 w-4 shrink-0 text-emerald-300 min-[96rem]:block"
              aria-hidden="true"
            />
            <span className="relative text-[11px] leading-none font-bold tracking-[0.04em] min-[96rem]:text-xs min-[96rem]:tracking-[0.08em] whitespace-nowrap uppercase">
              Tasks
            </span>
          </span>
        </Link>
      ) : null}
    </div>
  );
}

function StatusTab() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="status-panel"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-12 items-center rounded-r-full border border-l-0 border-emerald-300/40 bg-[#03120c]/90 py-1.5 pr-2.5 pl-2.5 text-left text-[10px] leading-[1.35] font-bold tracking-[0.03em] whitespace-nowrap text-emerald-200 uppercase shadow-[0_0_22px_-8px_rgba(52,211,153,0.8)] backdrop-blur-md transition-all duration-300 hover:border-emerald-200/70 hover:text-white min-[96rem]:pr-4 min-[96rem]:pl-4 min-[96rem]:text-xs"
      >
        <span>
          Know Your
          <br />
          Payment Status
        </span>
      </button>
      {open ? (
        <div
          id="status-panel"
          className="absolute top-0 left-full ml-3 w-[22rem] rounded-2xl border border-emerald-400/30 bg-[#04160f] p-4 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.8)]"
        >
          <KnowYourStatus id="tab-status" />
        </div>
      ) : null}
    </div>
  );
}
