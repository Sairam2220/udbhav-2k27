import { useEffect, type RefObject } from "react";

/**
 * One scroll or swipe on the first screen of a section moves to its second
 * screen, and one back up returns. Below that point the page scrolls normally.
 * Off for people who ask for less motion, and when the first screen is taller
 * than the window (a phone on its side), because part of it would be skipped.
 */
export function useOneScrollJump(
  section: RefObject<HTMLElement | null>,
  secondScreenId: string,
) {
  useEffect(() => {
    const root = section.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    /** Scroll position of the second screen, or null when jumping is off. */
    const secondTop = () => {
      const target = document.getElementById(secondScreenId);
      if (!target || reduced.matches) return null;
      const offset =
        parseFloat(
          getComputedStyle(document.documentElement).scrollPaddingTop,
        ) || 0;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      return top <= window.innerHeight ? top : null;
    };
    /** Where a scroll in this direction jumps to; null for a normal scroll. */
    const destination = (down: boolean) => {
      const top = secondTop();
      if (top === null) return null;
      const y = window.scrollY;
      if (down) return y < top - 2 ? top : null;
      return y > 0 && y <= top + 2 ? 0 : null;
    };
    const jump = (top: number) => window.scrollTo({ top, behavior: "smooth" });

    let startedAt = 0;
    let lastWheel = 0;
    let lastDelta = 0;
    let jumping = false;
    let targetY: number | null = null;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || !event.deltaY) return; // zoom or sideways
      const now = performance.now();
      const paused = now - lastWheel > 150;
      lastWheel = now;
      const before = lastDelta;
      lastDelta = event.deltaY;
      if (jumping) {
        // Release immediately once the browser has reached the target or
        // the user pauses / reverses / pushes harder, so scrolling never feels stuck.
        const running = now - startedAt;
        const size = Math.abs(event.deltaY);
        const arrived = targetY !== null && Math.abs(window.scrollY - targetY) < 4;
        const reversed = before * event.deltaY < 0;
        const fresh =
          arrived ||
          paused ||
          reversed ||
          size > Math.abs(before) + 15 ||
          running > 650;
        if (!fresh) {
          event.preventDefault();
          return;
        }
        jumping = false;
        targetY = null;
        if (arrived && !reversed && !paused) return;
      }
      const to = destination(event.deltaY > 0);
      if (to === null) return;
      event.preventDefault();
      jumping = true;
      targetY = to;
      startedAt = now;
      jump(to);
    };

    let touchY: number | null = null;
    let swiped = false;
    const onTouchStart = (event: TouchEvent) => {
      touchY = event.touches.length === 1 ? event.touches[0]!.clientY : null;
      swiped = false;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (touchY === null || event.touches.length !== 1) return;
      const moved = touchY - event.touches[0]!.clientY;
      if (!swiped) {
        const to = moved === 0 ? null : destination(moved > 0);
        if (to === null) {
          touchY = null; // This swipe is a normal scroll until it ends.
          return;
        }
        if (Math.abs(moved) > 20) {
          swiped = true;
          jump(to);
        }
      }
      if (event.cancelable) event.preventDefault();
    };

    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
    };
  }, [section, secondScreenId]);
}
