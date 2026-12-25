import { useMemo, useState } from 'react';
import { Camera, Maximize2 } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { GALLERY_PHOTOS } from '@/data/gallery';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { GalleryLightbox } from '@/components/ui/GalleryLightbox';
import { useReveal } from '@/hooks/useReveal';

export function GalleryPage() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  const lightboxItems = useMemo(
    () => GALLERY_PHOTOS.filter((photo) => photo.image !== null),
    []
  );

  const hasAnyRealPhotos = lightboxItems.length > 0;

  const handleOpenLightbox = (photoId: string) => {
    const idx = lightboxItems.findIndex((item) => item.id === photoId);
    if (idx !== -1) {
      setLightboxIndex(idx);
    }
  };

  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      {/* Header Banner */}
      <section className="relative overflow-hidden pt-14 pb-14 sm:pt-20 sm:pb-16">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_66%_56%_at_78%_16%,rgba(30,86,59,0.34),rgba(6,36,24,0.18)_52%,transparent_80%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_48%_42%_at_18%_64%,rgba(14,74,48,0.2),transparent_72%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-35"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            items={[{ label: 'Home', to: ROUTES.HOME }, { label: 'Gallery' }]}
          />

          <div className="animate-hero-enter inline-flex items-center gap-2.5 rounded-full border border-emerald-400/25 bg-emerald-950/45 px-4 py-1.5 backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-200 uppercase">
              SRKR CSI CLUB
            </span>
          </div>

          <h1 className="animate-hero-enter-delay-1 mt-6 max-w-3xl font-display text-4xl leading-[1.06] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl lg:text-6xl">
            Event{' '}
            <span className="bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Gallery
            </span>
          </h1>

          <p className="animate-hero-enter-delay-2 mt-5 max-w-2xl text-base leading-relaxed text-sage-muted sm:text-lg">
            Moments captured from SRKR CSI CLUB hackathons and events.
          </p>

          {!hasAnyRealPhotos ? (
            <p className="animate-hero-enter-delay-3 mt-6 inline-flex rounded-full border border-emerald-400/20 bg-emerald-950/40 px-4 py-2 font-mono text-[11px] tracking-wide text-sage-dim">
              Replaceable photo slots ready — add actual event photos in{' '}
              <code className="ml-1 text-emerald-300/90">src/data/gallery.ts</code>
            </p>
          ) : null}
        </div>
      </section>

      {/* One Unified Responsive Photo Grid */}
      <section
        ref={ref}
        className="relative flex-1 overflow-hidden border-t border-emerald-400/12 bg-[#030b07]/60 py-14 sm:py-20"
      >
        <div
          className={`reveal mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
            isVisible ? 'is-visible' : ''
          }`}
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {GALLERY_PHOTOS.map((photo, index) =>
              photo.image ? (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => handleOpenLightbox(photo.id)}
                  aria-label={`View photograph ${index + 1}`}
                  className="surface-card group relative aspect-[16/10] w-full overflow-hidden rounded-3xl text-left hover:-translate-y-1"
                >
                  <img
                    src={photo.image}
                    alt={photo.alt}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#020806]/65 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  <span className="absolute top-3.5 right-3.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-emerald-300/30 bg-[#020806]/75 text-emerald-200 opacity-0 backdrop-blur-md transition-all duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
              ) : (
                <div
                  key={photo.id}
                  className="group relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl border border-dashed border-emerald-400/22 bg-[radial-gradient(circle_at_50%_40%,rgba(16,185,129,0.11),rgba(3,12,8,0.92)_75%)] p-6 text-center transition-colors duration-300 hover:border-emerald-400/45"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300/80 transition-transform duration-300 group-hover:scale-105">
                    <Camera className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-emerald-300/85 uppercase">
                      Photo Slot {String(index + 1).padStart(2, '0')}
                    </p>
                    <p className="mt-1 text-xs text-sage-dim">
                      Replace with SRKR CSI CLUB event photo
                    </p>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </section>

      <GalleryLightbox
        items={lightboxItems}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={(nextIndex) => setLightboxIndex(nextIndex)}
      />
    </div>
  );
}
