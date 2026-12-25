import { JOURNEY_STEPS } from '@/data/home';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useReveal } from '@/hooks/useReveal';

export function JourneyPreview() {
  const { ref, isVisible } = useReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      id="journey-preview"
      className="relative overflow-hidden py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/18 to-transparent" aria-hidden="true" />
      <div
        className="pointer-events-none absolute right-0 bottom-0 h-[28rem] w-[28rem] rounded-full bg-emerald-700/8 blur-[120px]"
        aria-hidden="true"
      />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? 'is-visible' : ''
        }`}
      >
        <SectionHeading
          eyebrow="03 // Hackathon Journey"
          title="From spark to stage."
          description="Every breakthrough follows a rhythm. Here is the arc teams experience throughout UDBHAV 2K27."
          align="center"
        />

        <div className="relative mt-16">
          {/* Connecting track line on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-7 right-12 left-12 hidden h-px bg-gradient-to-r from-emerald-500/10 via-emerald-400/45 to-emerald-500/10 lg:block"
          />

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">
            {JOURNEY_STEPS.map((item) => (
              <div key={item.step} className="group relative flex flex-col">
                <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/30 bg-[#04120b] font-mono text-sm font-medium tracking-[0.14em] text-emerald-300 shadow-[0_0_24px_-10px_rgba(16,185,129,0.65)] transition-all duration-300 group-hover:border-emerald-300/70 group-hover:bg-emerald-500/15 group-hover:text-white">
                  {item.step}
                </div>

                <div className="mt-6 border-l border-emerald-400/15 pl-5 lg:border-l-0 lg:pl-0">
                  <h3 className="font-display text-xl font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-emerald-200">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-sage-muted">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
