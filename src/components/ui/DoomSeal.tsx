import type { CSSProperties } from "react";
import "@/styles/doomEffects.css";

/**
 * Five distinct high-contrast accent colours so each domain symbol stands out
 * clearly against the dark #03150b circle and emerald seal/background.
 */
export const DOMAIN_SYMBOL_ACCENTS: Record<
  string,
  { color: string; glow: string; border: string }
> = {
  aiml: {
    color: "#facc15",
    glow: "rgba(250, 204, 21, 0.72)",
    border: "rgba(250, 204, 21, 0.45)",
  },
  iot: {
    color: "#fb923c",
    glow: "rgba(251, 146, 60, 0.72)",
    border: "rgba(251, 146, 60, 0.45)",
  },
  cyber: {
    color: "#38bdf8",
    glow: "rgba(56, 189, 248, 0.72)",
    border: "rgba(56, 189, 248, 0.45)",
  },
  web: {
    color: "#fb7185",
    glow: "rgba(251, 113, 133, 0.72)",
    border: "rgba(251, 113, 133, 0.45)",
  },
  "first-year": {
    color: "#c084fc",
    glow: "rgba(192, 132, 252, 0.72)",
    border: "rgba(192, 132, 252, 0.45)",
  },
};

const DEFAULT_ACCENT = {
  color: "#eafff2",
  glow: "rgba(125, 255, 153, 0.78)",
  border: "rgba(125, 255, 153, 0.45)",
};

/**
 * Bright thick-stroked SVG symbols with tightly trimmed viewBoxes so each
 * symbol fills the 100px dark circle inside .doom-seal__slot clearly without
 * touching the spinning rhombus.
 */
function DomainSymbol({ domainId }: { domainId: string }) {
  const accent = DOMAIN_SYMBOL_ACCENTS[domainId] ?? DEFAULT_ACCENT;
  const sharedProps = {
    fill: "none",
    stroke: accent.color,
    strokeWidth: 2.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (domainId) {
    case "aiml":
      // Brain / neural circuit symbol
      return (
        <svg viewBox="1.2 1.2 21.6 21.6" {...sharedProps} strokeWidth={2.2}>
          <path d="M12 4.8a2.7 2.7 0 0 0-4.8-.9A2.7 2.7 0 0 0 4.2 7.3a2.7 2.7 0 0 0-.8 4.7 2.7 2.7 0 0 0 1.2 4.8 2.7 2.7 0 0 0 2.9 3.1A2.7 2.7 0 0 0 12 19.2V4.8Z" />
          <path d="M12 8h4.2" />
          <path d="M12 12h5.8" />
          <path d="M12 16h4.2" />
          <circle cx="17.6" cy="8" r="1.5" fill={accent.color} stroke="none" />
          <circle cx="19.3" cy="12" r="1.5" fill={accent.color} stroke="none" />
          <circle cx="17.6" cy="16" r="1.5" fill={accent.color} stroke="none" />
        </svg>
      );

    case "iot":
      // Microchip / CPU symbol
      return (
        <svg viewBox="1.2 1.2 21.6 21.6" {...sharedProps}>
          <rect x="6.5" y="6.5" width="11" height="11" rx="2" />
          <rect x="10" y="10" width="4" height="4" rx="0.6" />
          <path d="M9.5 3v3.5M14.5 3v3.5M9.5 17.5V21M14.5 17.5V21M3 9.5h3.5M3 14.5h3.5M17.5 9.5H21M17.5 14.5H21" />
        </svg>
      );

    case "cyber":
      // Shield with checkmark symbol
      return (
        <svg viewBox="2.4 1.0 19.2 21.4" {...sharedProps}>
          <path d="M12 2.8 4.2 6.1v5.8c0 4.8 3.3 8.4 7.8 9.6 4.5-1.2 7.8-4.8 7.8-9.6V6.1L12 2.8Z" />
          <path d="m8.7 12.1 2.3 2.4 4.5-4.8" />
        </svg>
      );

    case "web":
      // Bold code brackets symbol
      return (
        <svg viewBox="0.8 3.6 22.4 16.8" {...sharedProps}>
          <path d="m7.5 7-5 5 5 5" />
          <path d="m16.5 7 5 5-5 5" />
          <path d="M13.6 5.5 10.4 18.5" />
        </svg>
      );

    case "first-year":
    default:
      // Graduation cap symbol
      return (
        <svg viewBox="0.5 3.6 23 16.8" {...sharedProps}>
          <path d="M2.2 10 12 5.4 21.8 10 12 14.6 2.2 10Z" />
          <path d="M6.2 12.1V16c0 1.4 2.6 2.6 5.8 2.6s5.8-1.2 5.8-2.6v-3.9" />
          <path d="M21.8 10v5.2" />
        </svg>
      );
  }
}

/**
 * Ornate spinning Gothic stained-glass seal adapted from
 * src/assets/doom-loader-orb.html. Seal size, rings, and animations are kept
 * exact; the domain symbol sits still in the solid dark 100px .doom-seal__slot.
 */
export function DoomSeal({ domainId }: { domainId: string }) {
  const accent = DOMAIN_SYMBOL_ACCENTS[domainId] ?? DEFAULT_ACCENT;
  const slotStyle = {
    "--symbol-color": accent.color,
    "--symbol-glow": accent.glow,
  } as CSSProperties;

  return (
    <div className="doom-seal-scale" aria-hidden="true">
      <div className="doom-seal-scaler">
        <div className="doom-seal">
          <div className="doom-seal__wrap">
            <div className="doom-seal__c1">
              <div className="doom-seal__c2">
                <div className="doom-seal__c3">
                  <div className="doom-seal__rect1">
                    <div className="doom-seal__c4">
                      <div className="doom-seal__points" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="doom-seal__slot" style={slotStyle}>
              <DomainSymbol domainId={domainId} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
