import { siteConfig } from "@/config/site";
import { useNow } from "@/hooks/useNow";

const START = new Date(siteConfig.event.startsAt).getTime();
const END = new Date(siteConfig.event.endsAt).getTime();

const DATE_FORMAT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

const DATE_PARTS = DATE_FORMAT.formatToParts(START);
const START_DAY = DATE_PARTS.find((p) => p.type === "day")?.value ?? "19";
const START_MONTH_YEAR = [
  DATE_PARTS.find((p) => p.type === "month")?.value,
  DATE_PARTS.find((p) => p.type === "year")?.value,
]
  .filter(Boolean)
  .join(" ");

/** Large hero countdown to the event start date. */
export function EventCountdown() {
  const now = useNow();
  const diff = START - now;

  if (diff <= 0) {
    return (
      <p
        role="status"
        className="countdown-panel rounded-3xl px-8 py-6 text-center font-display text-2xl font-bold text-emerald-100 sm:text-4xl"
      >
        {now < END ? "UDBHAV 2K27 is live" : "UDBHAV 2K27 has concluded"}
      </p>
    );
  }

  const units = [
    { label: "Days", value: Math.floor(diff / 86_400_000) },
    { label: "Hours", value: Math.floor((diff % 86_400_000) / 3_600_000) },
    { label: "Minutes", value: Math.floor((diff % 3_600_000) / 60_000) },
    { label: "Seconds", value: Math.floor((diff % 60_000) / 1000) },
  ];

  return (
    <div className="countdown-panel rounded-3xl px-4 py-4 sm:px-7 sm:py-5">
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center">
        <span className="font-mono text-[10px] font-medium tracking-[0.2em] text-emerald-200 uppercase sm:text-xs">
          Begins
        </span>
        <span className="inline-flex items-baseline gap-1 rounded-full border border-amber-300/55 bg-amber-400/12 px-3 py-0.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-amber-100 uppercase shadow-[0_0_18px_-4px_rgba(250,204,21,0.65)] sm:text-xs">
          <span className="font-display text-sm font-bold tracking-[0.04em] text-amber-300 [text-shadow:0_0_12px_rgba(250,204,21,0.85)] sm:text-base">
            {START_DAY}
          </span>
          <span>{START_MONTH_YEAR}</span>
        </span>
      </div>
      <div
        role="timer"
        aria-live="off"
        aria-label={`${units[0]!.value} days until UDBHAV 2K27`}
        className="mt-2 grid grid-cols-4 gap-x-3 min-[380px]:gap-x-5 sm:gap-x-6"
      >
        {units.map((unit) => (
          <div key={unit.label} className="flex flex-col items-center">
            <span className="min-w-[2ch] text-center font-display text-4xl min-[380px]:text-[2.6rem] leading-none font-bold text-white tabular-nums [text-shadow:0_0_26px_rgba(52,211,153,0.6)] sm:text-6xl xl:text-7xl">
              {String(unit.value).padStart(2, "0")}
            </span>
            <span className="mt-1.5 font-mono text-[10px] tracking-[0.08em] text-emerald-200/90 uppercase sm:text-[11px] sm:tracking-[0.16em]">
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
