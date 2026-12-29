import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { GALLERY_PHOTOS, GROUP_PHOTO, type GalleryPhoto } from "@/data/gallery";
import { GalleryLightbox } from "@/components/ui/GalleryLightbox";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

const ALL_PHOTOS: readonly GalleryPhoto[] = [...GALLERY_PHOTOS, GROUP_PHOTO];

/**
 * Homepage gallery: six equal photographs in a grid, then the group photograph
 * full width below them. All seven open in the same lightbox.
 */
export function HomeGallery() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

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

        <div className="mt-12 grid grid-cols-1 gap-5 sm:mt-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {GALLERY_PHOTOS.map((photo, index) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              className="aspect-[16/10]"
              sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
              onOpen={() => setLightboxIndex(index)}
            />
          ))}
        </div>

        <PhotoCard
          photo={GROUP_PHOTO}
          className="mt-5 aspect-[16/9] lg:mt-6 lg:aspect-[16/7]"
          sizes="(min-width: 1280px) 1200px, 100vw"
          onOpen={() => setLightboxIndex(GALLERY_PHOTOS.length)}
        />
      </div>

      <GalleryLightbox
        items={ALL_PHOTOS}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </section>
  );
}

function PhotoCard({
  photo,
  className,
  sizes,
  onOpen,
}: {
  photo: GalleryPhoto;
  className: string;
  sizes: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`View photograph: ${photo.alt}`}
      className={`reveal-child gallery-card surface-card group relative block w-full overflow-hidden rounded-3xl text-left ${className}`}
    >
      <img
        src={photo.image}
        srcSet={`${photo.small} 800w, ${photo.image} ${photo.width}w`}
        sizes={sizes}
        alt={photo.alt}
        loading="lazy"
        decoding="async"
        style={{ objectPosition: photo.focus }}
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
  );
}
