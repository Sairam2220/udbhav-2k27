import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import type { GalleryPhoto } from "@/data/gallery";
import "@/styles/momentsFan.css";

const AUTO_ADVANCE_MS = 3400;

type Slot =
  "center" | "left" | "right" | "hidden-left" | "hidden-right" | "hidden-back";

function slotFor(index: number, active: number, total: number): Slot {
  const diff = (index - active + total) % total;
  if (diff === 0) return "center";
  if (diff === 1) return "right";
  if (diff === total - 1) return "left";
  if (diff === 2) return "hidden-right";
  if (diff === total - 2) return "hidden-left";
  return "hidden-back";
}

interface MomentsFanProps {
  photos: readonly GalleryPhoto[];
  onOpen: (index: number) => void;
}

/**
 * Single 3-card rotating fan carousel (adapted from udbhav-moments.html)
 * smoothly cycling through all 6 gallery photos using GPU transform/opacity.
 */
export function MomentsFan({ photos, onOpen }: MomentsFanProps) {
  const count = photos.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || count <= 1) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [paused, count]);

  const goPrev = () => setActive((prev) => (prev - 1 + count) % count);
  const goNext = () => setActive((prev) => (prev + 1) % count);

  const handleCardClick = (index: number, slot: Slot) => {
    if (slot === "center") {
      onOpen(index);
    } else if (slot === "left" || slot === "right") {
      setActive(index);
    }
  };

  return (
    <div
      className="mg-stage"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        className="mg-viewport"
        role="region"
        aria-label="Our Moments gallery"
      >
        {photos.map((photo, index) => {
          const slot = slotFor(index, active, count);
          const isInteractive =
            slot === "center" || slot === "left" || slot === "right";
          const label = photo.caption ?? photo.alt;

          return (
            <button
              key={photo.id}
              type="button"
              data-slot={slot}
              tabIndex={isInteractive ? 0 : -1}
              aria-hidden={!isInteractive}
              aria-label={
                slot === "center"
                  ? `Open full photo: ${photo.alt}`
                  : `Show photo: ${label}`
              }
              onClick={() => handleCardClick(index, slot)}
              className="mg-card"
            >
              <div className="mg-content">
                <img
                  src={photo.image}
                  srcSet={`${photo.small} 800w, ${photo.image} ${photo.width}w`}
                  sizes="(min-width: 1024px) 400px, (min-width: 640px) 310px, 64vw"
                  alt={photo.alt}
                  loading={index < 3 ? "eager" : "lazy"}
                  decoding="async"
                  style={
                    photo.focus ? { objectPosition: photo.focus } : undefined
                  }
                  className="mg-img"
                />
                <div className="mg-scrim" aria-hidden="true" />
                <span className="mg-caption">{label}</span>
                <span className="mg-zoom-cue" aria-hidden="true">
                  <Maximize2 className="h-4 w-4" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Clean mobile & desktop controls */}
      <div className="mt-5 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous moment"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-emerald-400/25 bg-[#04140d]/80 text-emerald-200 transition-colors hover:border-emerald-300/65 hover:bg-emerald-500/15 hover:text-white"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div
          className="flex items-center gap-4"
          role="tablist"
          aria-label="Choose a moment"
        >
          {photos.map((photo, index) => {
            const selected = index === active;
            return (
              <button
                key={photo.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`View moment ${index + 1}: ${photo.caption ?? photo.alt}`}
                onClick={() => setActive(index)}
                className="group -mx-2 inline-flex h-6 min-w-6 items-center justify-center"
              >
                <span
                  className={`h-2 rounded-full transition-all duration-300 ${
                    selected
                      ? "w-7 bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.75)]"
                      : "w-2 bg-emerald-200/30 group-hover:bg-emerald-200/60"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next moment"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-emerald-400/25 bg-[#04140d]/80 text-emerald-200 transition-colors hover:border-emerald-300/65 hover:bg-emerald-500/15 hover:text-white"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
