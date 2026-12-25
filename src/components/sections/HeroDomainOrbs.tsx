import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { HACKATHON_DOMAINS } from '@/data/domains';

interface OrbPlacement {
  id: string;
  positionClass: string;
  floatClass: string;
  ringClass: string;
  depthClass: string;
  circleSizeClass: string;
}

/**
 * Balanced orbital positions framing the extracted poster character on md+ viewports.
 * Leaves the character's face, torso, raised hand, and glowing green energy orb unobstructed.
 */
const ORB_PLACEMENTS: readonly OrbPlacement[] = [
  {
    id: 'ai-ml',
    positionClass: 'top-[8%] left-[4%] lg:top-[7%] lg:left-[5%]',
    floatClass: 'animate-domain-float-a',
    ringClass: 'animate-domain-ring',
    depthClass: 'z-30 opacity-95',
    circleSizeClass: 'h-14 w-14 lg:h-16 lg:w-16',
  },
  {
    id: 'iot-automation',
    positionClass: 'top-[37%] left-[0%] lg:top-[36%] lg:left-[0%]',
    floatClass: 'animate-domain-float-b',
    ringClass: 'animate-domain-ring-reverse',
    depthClass: 'z-20 opacity-90 scale-95',
    circleSizeClass: 'h-13 w-13 lg:h-15 lg:w-15',
  },
  {
    id: 'cybersecurity',
    positionClass: 'top-[69%] left-[2%] lg:top-[69%] lg:left-[2%]',
    floatClass: 'animate-domain-float-c',
    ringClass: 'animate-domain-ring',
    depthClass: 'z-30 opacity-95',
    circleSizeClass: 'h-14 w-14 lg:h-16 lg:w-16',
  },
  {
    id: 'web-app',
    positionClass: 'top-[7%] right-[3%] lg:top-[6%] lg:right-[3%]',
    floatClass: 'animate-domain-float-b',
    ringClass: 'animate-domain-ring-reverse',
    depthClass: 'z-20 opacity-90 scale-95',
    circleSizeClass: 'h-13 w-13 lg:h-15 lg:w-15',
  },
  {
    id: 'healthcare',
    positionClass: 'top-[54%] right-[0%] lg:top-[55%] lg:right-[0%]',
    floatClass: 'animate-domain-float-a',
    ringClass: 'animate-domain-ring',
    depthClass: 'z-30 opacity-95',
    circleSizeClass: 'h-14 w-14 lg:h-16 lg:w-16',
  },
  {
    id: 'agriculture',
    positionClass: 'top-[78%] right-[9%] lg:top-[79%] lg:right-[8%]',
    floatClass: 'animate-domain-float-c',
    ringClass: 'animate-domain-ring-reverse',
    depthClass: 'z-20 opacity-90 scale-95',
    circleSizeClass: 'h-13 w-13 lg:h-15 lg:w-15',
  },
];

export function HeroDomainOrbsDesktop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 hidden sm:block"
      aria-label="Hackathon domains"
    >
      {ORB_PLACEMENTS.map((placement) => {
        const domain = HACKATHON_DOMAINS.find((d) => d.id === placement.id);
        if (!domain) return null;
        const Icon = domain.icon;

        return (
          <div
            key={domain.id}
            className={`absolute ${placement.positionClass} ${placement.depthClass}`}
          >
            <div className={placement.floatClass}>
              <Link
                to={ROUTES.DOMAINS}
                aria-label={`Explore ${domain.name} domain`}
                className="group pointer-events-auto flex flex-col items-center gap-2 focus:outline-none"
              >
                {/* Glowing circular domain node */}
                <div
                  className={`relative flex items-center justify-center rounded-full border border-emerald-400/40 bg-[radial-gradient(circle_at_35%_28%,rgba(110,231,183,0.22),rgba(6,38,24,0.82)_58%,rgba(2,10,7,0.92)_100%)] shadow-[0_0_24px_-6px_rgba(34,197,94,0.55),inset_0_0_16px_rgba(52,211,153,0.16)] backdrop-blur-md transition-all duration-300 group-hover:scale-110 group-hover:border-emerald-300/85 group-hover:shadow-[0_0_32px_-2px_rgba(74,222,128,0.8),inset_0_0_20px_rgba(110,231,183,0.3)] group-focus-visible:border-emerald-200 ${placement.circleSizeClass}`}
                >
                  {/* Delicate rotating orbital hairline ring */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -inset-1.5 rounded-full border border-emerald-300/20 border-t-emerald-300/65 transition-colors duration-300 group-hover:border-emerald-200/40 group-hover:border-t-emerald-200 ${placement.ringClass}`}
                  />
                  {/* Soft subtle inner aura */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-1 rounded-full bg-emerald-400/10 blur-sm transition-opacity duration-300 group-hover:bg-emerald-300/20"
                  />
                  <Icon
                    className="relative h-5 w-5 text-emerald-200 transition-colors duration-300 group-hover:text-white lg:h-6 lg:w-6"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </div>

                {/* High-contrast readable pill label */}
                <span className="max-w-[8.8rem] rounded-full border border-emerald-400/25 bg-[#020a07]/82 px-2.5 py-1 text-center text-[10px] leading-tight font-medium tracking-wide text-emerald-100/95 shadow-[0_4px_14px_rgba(0,0,0,0.65)] backdrop-blur-md transition-all duration-300 group-hover:border-emerald-300/60 group-hover:bg-[#051a11]/95 group-hover:text-white lg:text-[11px]">
                  {domain.name}
                </span>
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Clean, lightweight, zero-overlap responsive grid shown below the character on mobile (< sm).
 */
export function HeroDomainOrbsMobile() {
  return (
    <div
      className="relative z-20 mt-6 grid w-full grid-cols-2 gap-3 sm:hidden"
      aria-label="Hackathon domains"
    >
      {HACKATHON_DOMAINS.map((domain) => {
        const Icon = domain.icon;
        return (
          <Link
            key={domain.id}
            to={ROUTES.DOMAINS}
            className="group flex items-center gap-2.5 rounded-2xl border border-emerald-400/22 bg-[#04140d]/78 px-3 py-2.5 backdrop-blur-md transition-colors active:border-emerald-300/60"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-500/12 text-emerald-200 shadow-[0_0_16px_-4px_rgba(34,197,94,0.55)]">
              <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <span className="text-[11px] leading-tight font-medium text-emerald-100/95">
              {domain.name}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
