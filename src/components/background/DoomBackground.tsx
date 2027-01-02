import { useEffect, useRef } from "react";
import { mountDoomBackground, type DoomBackgroundOptions } from "./doom-backgrounds";

type Props = DoomBackgroundOptions & { className?: string };

/** Sits behind the page. Use variant="sanctum" for the hero, "aether" elsewhere. */
export function DoomBackground({ variant = "sanctum", intensity = 1, lightX = 0.5, className = "fixed inset-0 -z-10" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => mountDoomBackground(ref.current!, { variant, intensity, lightX }), [variant, intensity, lightX]);
  return <div ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
