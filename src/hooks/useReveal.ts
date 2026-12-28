import { useEffect, useRef, useState } from "react";

/**
 * Progressive-enhancement reveal: the element is visible by default and the
 * observer only marks it `is-visible` once it scrolls into view. A missed
 * callback can therefore never hide content — it only skips the transition.
 */
export function useReveal<T extends HTMLElement>(threshold = 0.08) {
  const ref = useRef<T | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      setIsVisible(true);
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }

    // If the element is already in or above the viewport on mount, show it.
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" },
    );

    observer.observe(node);

    // Safety net: never leave content hidden for long if the observer does not
    // fire. Deep sections still reveal naturally when scrolled to.
    const fallback = window.setTimeout(() => setIsVisible(true), 1600);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, [threshold]);

  return { ref, isVisible };
}
