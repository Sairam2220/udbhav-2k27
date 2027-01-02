import { useId } from "react";
import "@/styles/hackathonPedestal.css";

/**
 * Isometric golden holographic pedestal adapted from
 * Uiverse.io by Juanes200122 (great-starfish-26), displaying the
 * "24-HOUR HACKATHON" badge inside its glowing beam.
 */
export function HackathonPedestal() {
  const uid = useId().replace(/:/g, "");
  const gradBase = `${uid}-grad-base`;
  const gradBeamLeft = `${uid}-grad-beam-l`;
  const gradBeamRight = `${uid}-grad-beam-r`;

  return (
    <div className="relative mx-auto flex h-[126px] w-[166px] items-center justify-center sm:h-[140px] sm:w-[186px]">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 200 200"
        aria-hidden="true"
        className="h-full w-full overflow-visible drop-shadow-[0_10px_30px_rgba(52,211,153,0.4)]"
      >
        <defs>
          <linearGradient id={gradBase} x1="0%" y1="0%" x2="10%" y2="100%">
            <stop offset="20%" stopColor="#0f231b" stopOpacity={1} />
            <stop offset="60%" stopColor="#26473a" stopOpacity={1} />
          </linearGradient>
          <linearGradient id={gradBeamLeft} x1="10%" y1="-17%" x2="0%" y2="100%">
            <stop offset="20%" stopColor="#10b98100" stopOpacity={1} />
            <stop
              offset="100%"
              stopColor="#34d39954"
              stopOpacity={1}
              className="holo-pedestal__stop"
            />
          </linearGradient>
          <linearGradient id={gradBeamRight} x1="0%" y1="0%" x2="10%" y2="100%">
            <stop offset="20%" stopColor="#10b98100" stopOpacity={1} />
            <stop
              offset="100%"
              stopColor="#34d39954"
              stopOpacity={1}
              className="holo-pedestal__stop"
            />
          </linearGradient>
        </defs>

        <g>
          <polygon
            transform="rotate(45 100 100)"
            strokeWidth={1.2}
            stroke="#34d399"
            fill="none"
            points="70,70 148,50 130,130 50,150"
            className="holo-pedestal__bounce"
          />
          <polygon
            transform="rotate(45 100 100)"
            strokeWidth={1.2}
            stroke="#7dff99"
            fill="none"
            points="70,70 148,50 130,130 50,150"
            className="holo-pedestal__bounce2"
          />
          <polygon
            transform="rotate(45 100 100)"
            strokeWidth={2}
            fill="#284237"
            points="70,70 150,50 130,130 50,150"
          />
          <polygon
            strokeWidth={2}
            fill={`url(#${gradBase})`}
            points="100,70 150,100 100,130 50,100"
          />
          <polygon
            transform="translate(20, 31)"
            strokeWidth={2}
            fill="#0d9658"
            points="80,50 80,75 80,99 40,75"
          />
          <polygon
            transform="translate(20, 31)"
            strokeWidth={2}
            fill={`url(#${gradBeamLeft})`}
            points="40,-40 80,-40 80,99 40,75"
          />
          <polygon
            transform="rotate(180 100 100) translate(20, 20)"
            strokeWidth={2}
            fill="#34d399"
            points="80,50 80,75 80,99 40,75"
          />
          <polygon
            transform="rotate(0 100 100) translate(60, 20)"
            strokeWidth={2}
            fill={`url(#${gradBeamRight})`}
            points="40,-40 80,-40 80,85 40,110.2"
          />
          <polygon
            transform="rotate(45 100 100) translate(80, 95)"
            strokeWidth={2}
            fill="#b9ffd2"
            points="5,0 5,5 0,5 0,0"
            className="holo-pedestal__particles"
          />
          <polygon
            transform="rotate(45 100 100) translate(80, 55)"
            strokeWidth={2}
            fill="#6ee7b7"
            points="6,0 6,6 0,6 0,0"
            className="holo-pedestal__particles"
          />
          <polygon
            transform="rotate(45 100 100) translate(70, 80)"
            strokeWidth={2}
            fill="#f0fff6"
            points="2,0 2,2 0,2 0,0"
            className="holo-pedestal__particles"
          />
          <polygon
            strokeWidth={2}
            fill="#192e25"
            points="29.5,99.8 100,142 100,172 29.5,130"
          />
          <polygon
            transform="translate(50, 92)"
            strokeWidth={2}
            fill="#101f19"
            points="50,50 120.5,8 120.5,35 50,80"
          />
        </g>
      </svg>

      {/* Hologram label centered exactly on the top beam axis (x = 100 -> 50%) */}
      <div className="holo-pedestal__label pointer-events-none absolute top-[6%] left-1/2 z-10 flex -translate-x-1/2 flex-col items-center rounded-xl border border-emerald-300/60 bg-[#03150e]/88 px-3.5 py-1 text-center leading-tight whitespace-nowrap shadow-[0_0_26px_-4px_rgba(52,211,153,0.75)] backdrop-blur-sm sm:top-[7%] sm:px-4 sm:py-1.5">
        <span className="font-display text-sm font-bold tracking-[0.08em] text-[#ecfff4] [text-shadow:0_0_14px_rgba(52,211,153,0.85)] sm:text-base">
          24-HOUR
        </span>
        <span className="font-mono text-[9px] font-semibold tracking-[0.24em] text-emerald-300 uppercase sm:text-[10px]">
          Hackathon
        </span>
      </div>
    </div>
  );
}
