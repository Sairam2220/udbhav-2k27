import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import codingFloorImg from '@/assets/gallery-coding-floor.jpg';
import mentoringImg from '@/assets/gallery-mentoring.jpg';
import finaleImg from '@/assets/gallery-finale.jpg';
import { ROUTES } from '@/constants/routes';
import type { GalleryPreviewItem } from '@/types';
import { ActionLink } from '@/components/ui/ActionLink';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useReveal } from '@/hooks/useReveal';

// Editorial preview imagery — replace with official SRKR CSI CLUB archive photos when ready.
const GALLERY_PREVIEW_ITEMS: readonly GalleryPreviewItem[] = [
  {
    id: 'finale',
    title: 'Grand Finale Stage',
    caption: 'Live demos, judging panels, and defining moments under the lights.',
    image: finaleImg,
    alt: 'Hackathon finalists presenting under volumetric emerald stage lighting',
    featured: true,
  },
  {
    id: 'coding-floor',
    title: 'Midnight Build Sprint',
    caption: 'Focused teams engineering solutions late into the night.',
    image: codingFloorImg,
    alt: 'Students collaborating with laptops inside a dimly lit auditorium',
  },
  {
    id: 'mentoring',
    title: 'Ideation & Architecture',
    caption: 'Rapid whiteboarding and iterative mentor feedback.',
    image: mentoringImg,
    alt: 'Small student team sketching system architecture on a dark glass board',
  },
] as const;

export function GalleryPreview() {
  const { ref, isVisible } = useReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      id="gallery-preview"
      className="relative overflow-hidden bg-[#030a07]/70 py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/18 to-transparent" aria-hidden="true" />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? 'is-visible' : ''
        }`}
      >
        <SectionHeading
          eyebrow="05 // Gallery Preview"
          title="Atmosphere from past arenas."
          description="Glimpses of the energy, late-night focus, and stage presentations that define the SRKR CSI hackathon spirit."
          action={
            <ActionLink
              to={ROUTES.GALLERY}
              label="View Gallery"
              variant="inline"
            />
          }
        />

        <div className="mt-12 grid grid-cols-1 gap-5 lg:mt-14 lg:grid-cols-12">
          {GALLERY_PREVIEW_ITEMS.map((item) => (
            <Link
              key={item.id}
              to={ROUTES.GALLERY}
              className={`group relative overflow-hidden rounded-3xl border border-emerald-400/15 bg-forest-deep transition-all duration-300 hover:border-emerald-400/45 ${
                item.featured
                  ? 'aspect-[16/10] lg:col-span-7 lg:row-span-2 lg:aspect-auto lg:min-h-[26rem]'
                  : 'aspect-[16/10] lg:col-span-5 lg:min-h-[12.5rem]'
              }`}
            >
              <img
                src={item.image}
                alt={item.alt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              {/* Atmospheric emerald-dark gradient vignette */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#020705] via-[#020705]/35 to-emerald-950/15 transition-opacity duration-300 group-hover:opacity-90"
              />

              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-7">
                <div>
                  <h3
                    className={`font-display font-semibold tracking-tight text-sage-bright ${
                      item.featured ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
                    }`}
                  >
                    {item.title}
                  </h3>
                  <p className="mt-1.5 max-w-md text-xs leading-relaxed text-sage-muted sm:text-sm">
                    {item.caption}
                  </p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-300/25 bg-[#020806]/70 text-emerald-300 backdrop-blur-sm transition-all duration-300 group-hover:border-emerald-300/70 group-hover:bg-emerald-500 group-hover:text-emerald-950">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
