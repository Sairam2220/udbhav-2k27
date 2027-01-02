import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { GalleryPhoto } from '@/data/gallery';

interface GalleryLightboxProps {
  items: readonly GalleryPhoto[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export function GalleryLightbox({
  items,
  activeIndex,
  onClose,
  onNavigate,
}: GalleryLightboxProps) {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const currentItem = isOpen ? items[activeIndex] : null;
  const canNavigate = items.length > 1;
  const dialog = useRef<HTMLDivElement>(null);

  // The keyboard moves into the photo while it is open, then back to the card.
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    return () => previous?.focus({ preventScroll: true });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'Tab') {
        // Stay on the buttons of the photo, not on the page behind it.
        const buttons = [
          ...(dialog.current?.querySelectorAll<HTMLElement>('button') ?? []),
        ];
        const at = buttons.indexOf(document.activeElement as HTMLElement);
        const next = event.shiftKey
          ? at <= 0 ? buttons.length - 1 : at - 1
          : (at + 1) % buttons.length;
        event.preventDefault();
        buttons[next]?.focus();
      } else if (canNavigate && event.key === 'ArrowRight') {
        onNavigate((activeIndex + 1) % items.length);
      } else if (canNavigate && event.key === 'ArrowLeft') {
        onNavigate((activeIndex - 1 + items.length) % items.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, activeIndex, items.length, canNavigate, onClose, onNavigate]);

  if (!isOpen || !currentItem || !currentItem.image || activeIndex === null) {
    return null;
  }

  const handlePrev = () => onNavigate((activeIndex - 1 + items.length) % items.length);
  const handleNext = () => onNavigate((activeIndex + 1) % items.length);

  // Rendered on <body>: inside the page, a transformed or clipped section would
  // position and cut the overlay, and the navbar would cover it.
  return createPortal(
    <div
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={currentItem.alt}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex outline-none items-center justify-center bg-[#010503]/92 p-4 backdrop-blur-xl sm:p-6"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close lightbox"
        className="absolute top-4 right-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/25 bg-[#04140d]/85 text-sage-bright transition-colors hover:border-emerald-300/70 hover:bg-emerald-500/20 hover:text-white sm:top-6 sm:right-6"
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </button>

      {canNavigate ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            handlePrev();
          }}
          aria-label="Previous image"
          className="absolute top-1/2 left-3 z-20 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-emerald-400/25 bg-[#04140d]/85 text-sage-bright transition-colors hover:border-emerald-300/70 hover:bg-emerald-500/20 hover:text-white sm:left-6"
        >
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
      ) : null}

      {canNavigate ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            handleNext();
          }}
          aria-label="Next image"
          className="absolute top-1/2 right-3 z-20 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-emerald-400/25 bg-[#04140d]/85 text-sage-bright transition-colors hover:border-emerald-300/70 hover:bg-emerald-500/20 hover:text-white sm:right-6"
        >
          <ChevronRight className="h-6 w-6" aria-hidden="true" />
        </button>
      ) : null}

      <div
        onClick={(event) => event.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-emerald-400/20 bg-[#04120b] shadow-[0_24px_80px_-20px_rgba(0,0,0,0.9)]"
      >
        <div className="relative flex max-h-[76vh] min-h-[16rem] items-center justify-center bg-[#020806]">
          <img
            src={currentItem.image}
            alt={currentItem.alt}
            className="max-h-[76vh] w-full object-contain"
          />
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-emerald-400/12 bg-[#04120b] px-5 py-3.5 sm:px-7">
          <p className="text-xs text-sage-muted sm:text-sm">
            {currentItem.caption ?? currentItem.alt}
          </p>
          <p className="shrink-0 font-mono text-xs tracking-[0.16em] text-sage-dim">
            {activeIndex + 1} / {items.length}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
