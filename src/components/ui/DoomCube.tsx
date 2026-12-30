import type { CSSProperties } from "react";
import "@/styles/doomEffects.css";

const idx = (i: number) => ({ "--i": i }) as CSSProperties;

/**
 * Tumbling Gothic stained-glass cube adapted from src/assets/doom-loader.html.
 * Designed to hover over Doctor Doom's outstretched glowing left hand.
 */
export function DoomCube() {
  return (
    <div className="doom-cube-stage" aria-hidden="true">
      <div className="doom-cube-scaler">
        <div className="doom-loader">
          <div className="doom-loader__shell">
            <div className="doom-loader__glass">
              <span style={idx(0)} />
              <span style={idx(1)} />
              <span style={idx(2)} />
              <span style={idx(3)} />
              <span className="doom-loader__cap" style={idx(1)} />
              <span className="doom-loader__cap" style={idx(-1)} />
            </div>
            <div className="doom-loader__orbit">
              <div className="doom-loader__core">
                <span className="doom-loader__lid" />
                <span style={idx(0)} />
                <span style={idx(1)} />
                <span style={idx(2)} />
                <span style={idx(3)} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
