import { ROUTES } from '@/constants/routes';
import { ABOUT_PILLARS } from '@/data/home';
import { ActionLink } from '@/components/ui/ActionLink';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useReveal } from '@/hooks/useReveal';

export function AboutPreview() {
  const { ref, isVisible } = useReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      id="about-preview"
      className="relative overflow-hidden py-24 sm:py-32"
    >
      {/* Subtle forest glow behind section */}
      <div
        className="pointer-events-none absolute top-1/2 -left-40 h-[30rem] w-[30rem] -translate-y-1/2 rounded-full bg-emerald-600/8 blur-[120px]"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/18 to-transparent" aria-hidden="true" />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? 'is-visible' : ''
        }`}
      >
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:items-center lg:gap-16">
          {/* Editorial lead */}
          <div className="lg:col-span-6">
            <SectionHeading
              eyebrow="01 // About UDBHAV"
              title="Where ambitious builders forge what comes next."
              description="Hosted by SRKR CSI CLUB, UDBHAV 2K27 is designed as a focused arena for technical depth, inventive thinking, and real-world execution — uniting student innovators to ideate, build, and pitch high-impact solutions."
            />
            <div className="mt-8">
              <ActionLink
                to={ROUTES.ABOUT}
                label="Learn More About UDBHAV"
                variant="outline"
              />
            </div>
          </div>

          {/* Minimalist numbered pillars */}
          <div className="lg:col-span-6">
            <div className="space-y-4">
              {ABOUT_PILLARS.map((pillar) => (
                <div
                  key={pillar.code}
                  className="surface-card group flex gap-5 rounded-2xl p-6 sm:p-7"
                >
                  <span className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400/80 pt-1 shrink-0">
                    {pillar.code}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-sage-bright transition-colors group-hover:text-emerald-200 sm:text-xl">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-sage-muted">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
