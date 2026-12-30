import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "@/styles/magicButton.css";

interface MagicButtonProps {
  to: string;
  label: string;
  /** "full" keeps tiles, glint & cast animation; "simple" is calmer for secondary CTAs. */
  variant?: "full" | "simple";
  className?: string;
}

/**
 * Hexagonal emerald CTA button adapted from src/assets/magic-register-button.html.
 */
export function MagicButton({
  to,
  label,
  variant = "full",
  className = "",
}: MagicButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"idle" | "hidden" | "cast">(
    variant === "full" ? "hidden" : "idle",
  );

  useEffect(() => {
    if (variant !== "full") return;
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) {
      setPhase("idle");
      return;
    }

    let timer: number | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        setPhase("cast");
        timer = window.setTimeout(() => setPhase("idle"), 1900);
        observer.disconnect();
      },
      { threshold: 0.45 },
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, [variant]);

  const isSimple = variant === "simple";
  const stateClass =
    phase === "hidden"
      ? "magic-btn--hidden"
      : phase === "cast"
        ? "magic-btn--cast"
        : "";

  return (
    <div
      ref={ref}
      className={`magic-btn ${isSimple ? "magic-btn--simple" : ""} ${stateClass} ${className}`.trim()}
    >
      <Link to={to} className="magic-btn__link">
        <span className="magic-btn__text">{label}</span>
      </Link>
      <svg viewBox="-8 0 356 88" preserveAspectRatio="none" aria-hidden="true">
        {!isSimple && (
          <>
            <path
              className="magic-btn__tile"
              stroke="#0b5c33"
              d="M37 10H303L328.5 44L303 78H37L11.5 44Z"
            />
            <path
              className="magic-btn__tile"
              stroke="#1fbf6a"
              pathLength={120}
              strokeDasharray="4 8"
              d="M37 10H303L328.5 44L303 78H37L11.5 44Z"
            />
            <path
              className="magic-btn__tile"
              stroke="#8ee8b4"
              pathLength={120}
              strokeDasharray="4 8"
              strokeDashoffset={-4}
              d="M37 10H303L328.5 44L303 78H37L11.5 44Z"
            />
            <path
              className="magic-btn__tile"
              stroke="#03140b"
              pathLength={120}
              strokeDasharray=".6 3.4"
              d="M37 10H303L328.5 44L303 78H37L11.5 44Z"
            />
          </>
        )}
        <path
          className="magic-btn__line"
          pathLength={100}
          d="M34 4H306L336 44L306 84H34L4 44Z"
        />
        {isSimple ? (
          <path
            className="magic-btn__line-inner"
            d="M39 11H301L328 44L301 77H39L12 44Z"
          />
        ) : (
          <>
            <path
              className="magic-btn__line"
              pathLength={100}
              d="M40 16H300L321 44L300 72H40L19 44Z"
            />
            <path
              className="magic-btn__glint"
              pathLength={100}
              d="M34 4H306L336 44L306 84H34L4 44Z"
            />
          </>
        )}
        <path
          className="magic-btn__gem"
          d="M4 34L13 44L4 54L-5 44Z M336 34L345 44L336 54L327 44Z"
        />
      </svg>
    </div>
  );
}
