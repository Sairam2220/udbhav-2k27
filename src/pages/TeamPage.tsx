import { Users } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { EBM_MEMBERS } from '@/data/team';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { TeamMemberCard } from '@/components/ui/TeamMemberCard';

export function TeamPage() {
  return (
    <div className="relative flex flex-1 flex-col bg-obsidian">
      {/* Header Banner */}
      <section className="relative overflow-hidden pt-14 pb-16 sm:pt-20 sm:pb-20">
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
            items={[{ label: 'Home', to: ROUTES.HOME }, { label: 'Our Team' }]}
          />

          <div className="animate-hero-enter inline-flex items-center gap-2.5 rounded-full border border-emerald-400/25 bg-emerald-950/45 px-4 py-1.5 backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-200 uppercase">
              SRKR CSI CLUB · Executive Board
            </span>
          </div>

          <h1 className="animate-hero-enter-delay-1 mt-6 max-w-3xl font-display text-4xl leading-[1.06] font-bold tracking-[-0.03em] text-sage-bright sm:text-5xl lg:text-6xl">
            Meet{' '}
            <span className="bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Our Team
            </span>
          </h1>

          <p className="animate-hero-enter-delay-2 mt-5 max-w-2xl text-base leading-relaxed text-sage-muted sm:text-lg">
            The Executive Board Members of SRKR CSI CLUB leading UDBHAV 2K27.
          </p>

          <div className="animate-hero-enter-delay-3 mt-8 flex flex-wrap items-center gap-3 text-xs text-sage-dim">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-950/40 px-4 py-2 font-mono tracking-wide text-emerald-200">
              <Users className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              {EBM_MEMBERS.length} Executive Board Members
            </span>
            <span className="font-mono text-[11px] tracking-wide text-sage-dim">
              Placeholder profiles — update details in{' '}
              <code className="text-emerald-300/90">src/data/team.ts</code>
            </span>
          </div>
        </div>
      </section>

      {/* One Unified Executive Board Members Grid (26 profiles) */}
      <section
        id="executive-board"
        aria-label="Executive Board Members"
        className="relative flex-1 overflow-hidden border-t border-emerald-400/12 bg-[#030b07]/60 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-6">
            {EBM_MEMBERS.map((member) => (
              <TeamMemberCard key={member.id} member={member} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
