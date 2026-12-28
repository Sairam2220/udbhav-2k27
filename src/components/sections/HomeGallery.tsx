import { useMemo, useState } from "react";
import { Camera, Maximize2 } from "lucide-react";
import { GALLERY_PHOTOS } from "@/data/gallery";
import { GalleryLightbox } from "@/components/ui/GalleryLightbox";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

/**
 * Homepage gallery — the SRKR CSI Club event photographs moved from the old
 * /gallery page. Real photographs open in the existing lightbox with a soft
 * zoom + lift on hover; until real photos are added the archive slots render
 * with the same staggered reveal.
 */
export function HomeGallery() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  // Only genuine SRKR CSI CLUB photographs are rendered — empty slots stay hidden.
  const realPhotos = useMemo(
    () => GALLERY_PHOTOS.filter((photo) => photo.image !== null),
    [],
  );
  const hasAnyRealPhotos = realPhotos.length > 0;

  const handleOpenLightbox = (photoId: string) => {
    const idx = realPhotos.findIndex((item) => item.id === photoId);
    if (idx !== -1) setLightboxIndex(idx);
  };

  return (
    <section
      ref={ref}
      id="home-gallery"
      className="surface-rock relative overflow-hidden py-16 sm:py-24"
    >
      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading
          title="Our Moments"
          description="A curated look at the hackathons, workshops and energy behind the club."
          align="center"
        />

        <div className="mt-12 sm:mt-14">
          {hasAnyRealPhotos ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {realPhotos.map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => handleOpenLightbox(photo.id)}
                  aria-label={`View photograph ${index + 1}`}
                  className="reveal-child gallery-card surface-card group relative aspect-[16/10] w-full overflow-hidden rounded-3xl text-left"
                >
                  <img
                    src={photo.image ?? ""}
                    alt={photo.alt}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#020806]/75 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  <span className="absolute top-3.5 right-3.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-emerald-300/30 bg-[#020806]/75 text-emerald-200 opacity-0 backdrop-blur-md transition-all duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <Maximize2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:gap-6">
              {GALLERY_PHOTOS.slice(0, 6).map((slot) => (
                <div
                  key={slot.id}
                  className="reveal-child gallery-card surface-card group relative flex aspect-[16/10] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-dashed p-4 text-center sm:rounded-3xl sm:p-5"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-12 left-1/2 h-28 w-40 -translate-x-1/2 rounded-full bg-emerald-500/8 blur-2xl"
                  />
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-500/8 text-emerald-300/80 transition-all duration-300 group-hover:scale-105 group-hover:border-emerald-300/50 group-hover:text-emerald-200 sm:h-14 sm:w-14">
                    <Camera
                      className="h-7 w-7 sm:h-8 sm:w-8"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  </span>
                  <p className="mt-3 text-sm text-sage-muted">
                    Photo coming soon
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <GalleryLightbox
        items={realPhotos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={(nextIndex) => setLightboxIndex(nextIndex)}
      />
    </section>
  );
}
