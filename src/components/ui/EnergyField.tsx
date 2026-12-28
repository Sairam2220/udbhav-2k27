import { useId, type CSSProperties } from "react";

/**
 * Reusable emerald energy primitives inspired by the original UDBHAV
 * character artwork — fine glowing wires, travelling light trails and
 * small emerald sparks. Purely decorative (aria-hidden, pointer-events-none).
 */

interface EnergyWiresProps {
  className?: string;
  /** Stroke opacity multiplier, 0–1. */
  intensity?: number;
  variant?: "wide" | "corner-left" | "corner-right" | "band";
}

export function EnergyWires({
  className = "",
  intensity = 0.55,
  variant = "wide",
}: EnergyWiresProps) {
  const uid = useId().replace(/:/g, "");
  const base = 0.16 * intensity;
  const bright = 0.5 * intensity;

  if (variant === "corner-left") {
    const g = `ew-cl-${uid}`;
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 520 420"
        fill="none"
        preserveAspectRatio="xMinYMin meet"
        className={`pointer-events-none absolute select-none ${className}`}
      >
        <defs>
          <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6ee7b7" stopOpacity={base} />
            <stop offset="55%" stopColor="#34d399" stopOpacity={bright} />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-20 60 C 110 70, 190 130, 250 210 S 360 330, 470 372"
          stroke={`url(#${g})`}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M-20 92 C 90 100, 160 150, 214 226 S 300 330, 420 380"
          stroke={`url(#${g})`}
          strokeWidth="0.8"
          strokeLinecap="round"
          className="energy-wire-flow-slow"
          strokeDasharray="4 18"
        />
        <path
          d="M40 -20 C 60 80, 130 130, 150 220"
          stroke={`url(#${g})`}
          strokeWidth="0.9"
          strokeLinecap="round"
          className="energy-wire-flow"
          strokeDasharray="2 14"
        />
        <circle cx="250" cy="210" r="2.4" fill="#6ee7b7" opacity={bright} />
        <circle cx="150" cy="220" r="1.8" fill="#a7f3d0" opacity={bright} />
      </svg>
    );
  }

  if (variant === "corner-right") {
    const g = `ew-cr-${uid}`;
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 520 420"
        fill="none"
        preserveAspectRatio="xMaxYMin meet"
        className={`pointer-events-none absolute select-none ${className}`}
      >
        <defs>
          <linearGradient id={g} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6ee7b7" stopOpacity={base} />
            <stop offset="55%" stopColor="#34d399" stopOpacity={bright} />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M540 70 C 420 80, 330 140, 270 220 S 160 340, 40 380"
          stroke={`url(#${g})`}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M540 104 C 440 110, 360 160, 306 234 S 220 336, 100 386"
          stroke={`url(#${g})`}
          strokeWidth="0.8"
          strokeLinecap="round"
          className="energy-wire-flow-slow"
          strokeDasharray="4 18"
        />
        <circle cx="270" cy="220" r="2.4" fill="#6ee7b7" opacity={bright} />
        <circle cx="306" cy="234" r="1.6" fill="#a7f3d0" opacity={bright} />
      </svg>
    );
  }

  if (variant === "band") {
    const g = `ew-band-${uid}`;
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 120"
        fill="none"
        preserveAspectRatio="none"
        className={`pointer-events-none absolute select-none ${className}`}
      >
        <defs>
          <linearGradient id={g} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0" />
            <stop offset="35%" stopColor="#6ee7b7" stopOpacity={bright} />
            <stop offset="65%" stopColor="#34d399" stopOpacity={bright} />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 80 C 160 80, 220 20, 380 20 S 620 100, 800 100 S 1040 30, 1200 30"
          stroke={`url(#${g})`}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <path
          d="M0 96 C 180 96, 260 44, 420 44 S 660 116, 820 116 S 1060 54, 1200 54"
          stroke={`url(#${g})`}
          strokeWidth="0.8"
          strokeLinecap="round"
          strokeDasharray="3 16"
          className="energy-wire-flow-slow"
        />
        <circle cx="380" cy="20" r="2.2" fill="#a7f3d0" opacity={bright} />
        <circle cx="800" cy="100" r="2" fill="#6ee7b7" opacity={bright} />
      </svg>
    );
  }

  const ga = `ew-wide-a-${uid}`;
  const gb = `ew-wide-b-${uid}`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 600"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none absolute inset-0 h-full w-full select-none ${className}`}
    >
      <defs>
        <linearGradient id={ga} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0" />
          <stop offset="30%" stopColor="#6ee7b7" stopOpacity={base} />
          <stop offset="60%" stopColor="#34d399" stopOpacity={bright} />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={gb} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0" />
          <stop offset="45%" stopColor="#6ee7b7" stopOpacity={base} />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M-40 420 C 220 380, 330 190, 600 170 S 990 300, 1240 120"
        stroke={`url(#${ga})`}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M-40 470 C 240 430, 360 240, 640 220 S 1010 340, 1240 170"
        stroke={`url(#${ga})`}
        strokeWidth="0.8"
        strokeLinecap="round"
        strokeDasharray="4 20"
        className="energy-wire-flow-slow"
      />
      <path
        d="M1240 520 C 980 500, 860 360, 620 380 S 240 500, -40 360"
        stroke={`url(#${gb})`}
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <circle cx="600" cy="170" r="2.4" fill="#a7f3d0" opacity={bright} />
      <circle cx="640" cy="220" r="1.8" fill="#6ee7b7" opacity={bright} />
      <circle cx="620" cy="380" r="2" fill="#6ee7b7" opacity={base} />
    </svg>
  );
}

interface SparkSpec {
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
  color?: string;
}

const DEFAULT_SPARKS: readonly SparkSpec[] = [
  { left: "8%", top: "24%", size: 3, delay: "0s", duration: "4.6s" },
  { left: "16%", top: "68%", size: 2, delay: "1.2s", duration: "5.2s" },
  { left: "27%", top: "14%", size: 2.5, delay: "2.4s", duration: "4.1s" },
  { left: "39%", top: "80%", size: 2, delay: "0.6s", duration: "5.8s" },
  { left: "52%", top: "10%", size: 2, delay: "3.1s", duration: "4.9s" },
  { left: "63%", top: "74%", size: 3, delay: "1.8s", duration: "5.4s" },
  { left: "74%", top: "20%", size: 2, delay: "0.3s", duration: "4.4s" },
  { left: "83%", top: "58%", size: 2.5, delay: "2.7s", duration: "5.1s" },
  { left: "91%", top: "30%", size: 2, delay: "1.5s", duration: "4.7s" },
  { left: "96%", top: "72%", size: 2, delay: "3.6s", duration: "5.6s" },
];

interface EnergySparksProps {
  className?: string;
  sparks?: readonly SparkSpec[];
  /** Optional accent rgb (e.g. "251 191 36") — defaults to emerald. */
  rgb?: string;
}

export function EnergySparks({
  className = "",
  sparks = DEFAULT_SPARKS,
  rgb,
}: EnergySparksProps) {
  const glow = rgb ? `rgb(${rgb})` : "#4ade80";
  const core = rgb ? `rgb(${rgb})` : "#a7f3d0";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
    >
      {sparks.map((spark, index) => (
        <span
          key={index}
          style={
            {
              left: spark.left,
              top: spark.top,
              width: spark.size,
              height: spark.size,
              "--sd": spark.duration,
              "--sdelay": spark.delay,
              backgroundColor: core,
              boxShadow: `0 0 ${spark.size * 3.5}px ${glow}`,
            } as CSSProperties
          }
          className="animate-spark absolute rounded-full"
        />
      ))}
    </div>
  );
}

/**
 * Thin energy boundary that visually links one section to the next:
 * a hairline with a travelling emerald light trail and a soft bloom.
 */
export function EnergyBoundary({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-px overflow-visible select-none ${className}`}
    >
      <div className="section-hairline absolute inset-0 opacity-45" />
      <span
        className="animate-energy-travel absolute top-0 h-px w-56 bg-gradient-to-r from-transparent via-emerald-200/90 to-transparent shadow-[0_0_14px_2px_rgba(52,211,153,0.55)]"
        style={{ "--ld": "8.5s" } as CSSProperties}
      />
    </div>
  );
}
