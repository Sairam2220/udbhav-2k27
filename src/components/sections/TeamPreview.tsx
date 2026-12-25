import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { TEAM_PREVIEW_ROLES } from '@/data/home';
import { ActionLink } from '@/components/ui/ActionLink';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useReveal } from '@/hooks/useReveal';

export function TeamPreview() {
  const { ref, isVisible } = useReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      id="team-preview"
      className="relative overflow-hidden py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/18 to-transparent" aria-hidden="true" />
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 h-[26rem] w-[42rem] max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-600/7 blur-[130px]"
        aria-hidden="true"
      />

      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? 'is-visible' : ''
        }`}
      >
        <SectionHeading
          eyebrow="06 // Our Team"
          title="Built by passionate minds at SRKR CSI."
          description="Behind every seamless sprint is a dedicated collective of faculty mentors, student leaders, engineers, and designers."
          action={
            <ActionLink
              to={ROUTES.TEAM}
              label="Meet the Team"
              variant="inline"
            />
          }
        />

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
          {TEAM_PREVIEW_ROLES.map((member) => {
            const Icon = member.icon;
            return (
              <Link
                key={member.id}
                to={ROUTES.TEAM}
                className="surface-card group flex flex-col rounded-2xl p-6 hover:-translate-y-1 sm:p-7"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/25 bg-emerald-950/60 text-emerald-300 transition-all duration-300 group-hover:border-emerald-400/55 group-hover:bg-emerald-500/15">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-5 font-mono text-[11px] tracking-[0.16em] text-emerald-400/80 uppercase">
                  {member.department}
                </p>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-sage-bright transition-colors group-hover:text-emerald-200">
                  {member.role}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-sage-muted">
                  {member.description}
                </p>
              </Link>
            );
          })}
        </div>

        {/* Final restrained call-to-action strip */}
        <div className="mt-20 flex flex-col items-center justify-between gap-6 rounded-3xl border border-emerald-400/18 bg-gradient-to-r from-[#04140d] via-[#061d13] to-[#04140d] px-7 py-10 text-center sm:px-12 lg:flex-row lg:text-left">
          <div>
            <p className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
              Ready to build?
            </p>
            <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight text-sage-bright sm:text-3xl">
              Step into UDBHAV 2K27.
            </h3>
          </div>
          <ActionLink
            to={ROUTES.REGISTER}
            label="Register Now"
            variant="primary"
          />
        </div>
      </div>
    </section>
  );
}
