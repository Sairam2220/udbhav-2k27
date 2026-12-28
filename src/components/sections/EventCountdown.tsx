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
      <p className="text-center font-mono text-[10px] font-medium tracking-[0.2em] text-emerald-200 uppercase sm:text-xs">
        Begins {DATE_FORMAT.format(START)}
      </p>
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
