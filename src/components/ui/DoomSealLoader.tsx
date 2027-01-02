import type { CSSProperties } from "react";
import "@/styles/doomSealLoader.css";

const k = (value: number) => ({ "--k": value }) as CSSProperties;

interface DoomSealLoaderProps {
  /** Rendered width/height in pixels (seal scales cleanly from 202px base). */
  size?: number;
  label?: string;
  className?: string;
}

/**
 * Assembling Gothic stained-glass seal loader adapted from
 * src/assets/doom-seal-loader (1).html (MIT — elijahgummer).
 */
export function DoomSealLoader({
  size = 112,
  label = "Loading",
  className = "",
}: DoomSealLoaderProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={`doom-seal-loader-frame ${className}`.trim()}
      style={{ "--dsl-size": `${size}px` } as CSSProperties}
    >
      <div className="doom-seal-loader-scaler" aria-hidden="true">
        <div className="doom-seal-loader">
          <div className="doom-seal-loader__wrap">
            <div className="doom-seal-loader__c1">
              <i style={k(0)} />
              <i style={k(1)} />
              <i style={k(2)} />
              <i style={k(3)} />
              <div className="doom-seal-loader__c2">
                <div className="doom-seal-loader__c3">
                  <div className="doom-seal-loader__glass">
                    <i style={k(0)} />
                    <i style={k(1)} />
                    <i style={k(2)} />
                    <i style={k(3)} />
                    <i style={k(4)} />
                    <i style={k(5)} />
                  </div>
                  <div className="doom-seal-loader__rect1">
                    <div className="doom-seal-loader__c4">
                      <div className="doom-seal-loader__rect2">
                        <div className="doom-seal-loader__rect3" />
                        <div className="doom-seal-loader__star">
                          <i style={k(0)} />
                          <i style={k(1)} />
                          <i style={k(2)} />
                          <i style={k(3)} />
                          <i style={k(4)} />
                          <i style={k(5)} />
                          <i style={k(6)} />
                          <i style={k(7)} />
                        </div>
                      </div>
                    </div>
                    <div className="doom-seal-loader__c5" />
                    <div className="doom-seal-loader__c6" />
                    <div className="doom-seal-loader__flash" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
