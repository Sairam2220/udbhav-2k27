import { Mail, User } from 'lucide-react';
import type { TeamMember } from '@/data/team';
import { SocialIcon } from '@/components/ui/SocialIcon';

interface TeamMemberCardProps {
  member: TeamMember;
}

export function TeamMemberCard({ member }: TeamMemberCardProps) {
  return (
    <article className="surface-card group relative flex h-full flex-col overflow-hidden rounded-3xl p-5 hover:-translate-y-1 sm:p-6">
      {/* Subtle top hover glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      {/* Portrait frame */}
      <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-2xl border border-emerald-400/18 bg-[radial-gradient(circle_at_50%_32%,rgba(16,185,129,0.16),rgba(3,14,10,0.95)_75%)]">
        {member.photo ? (
          <img
            src={member.photo}
            alt={member.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full border border-emerald-400/25 bg-[#04140d]/85 text-emerald-300/75 shadow-[0_0_24px_-8px_rgba(34,197,94,0.45)] transition-colors duration-300 group-hover:border-emerald-300/50 group-hover:text-emerald-200">
              <User className="h-9 w-9" strokeWidth={1.4} aria-hidden="true" />
            </span>
            <span className="font-mono text-[10px] tracking-[0.18em] text-sage-dim uppercase">
              Photo Placeholder
            </span>
          </div>
        )}
      </div>

      {/* Member details */}
      <div className="mt-5 flex flex-1 flex-col">
        <p className="font-mono text-[10px] font-medium tracking-[0.18em] text-emerald-400/90 uppercase">
          {member.designation}
        </p>

        <h3 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-sage-bright transition-colors group-hover:text-emerald-200">
          {member.name}
        </h3>

        <p className="mt-1.5 text-sm text-sage-muted">
          {member.departmentYear}
        </p>

        {member.email || member.linkedin ? (
          <div className="mt-4 flex items-center gap-2 border-t border-emerald-400/12 pt-4">
            {member.email ? (
              <a
                href={`mailto:${member.email}`}
                aria-label={`Email ${member.name}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/18 bg-emerald-950/40 text-sage-muted transition-colors hover:border-emerald-300/55 hover:text-emerald-200"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}
            {member.linkedin ? (
              <a
                href={member.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${member.name} on LinkedIn`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/18 bg-emerald-950/40 text-sage-muted transition-colors hover:border-emerald-300/55 hover:text-emerald-200"
              >
                <SocialIcon id="linkedin" className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
