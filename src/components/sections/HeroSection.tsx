import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import udbhavCharacter from '@/assets/udbhav-character.webp';
import { siteConfig } from '@/config/site';
import { ROUTES } from '@/constants/routes';
import { ActionLink } from '@/components/ui/ActionLink';
import {
  HeroDomainOrbsDesktop,
  HeroDomainOrbsMobile,
} from '@/components/sections/HeroDomainOrbs';

const PARTICLES: readonly {
  left: string;
  top: string;
  size: string;
  duration: string;
  delay: string;
  driftX: string;
  driftY: string;
}[] = [
  { left: '56%', top: '62%', size: '3px', duration: '7.4s', delay: '0s', driftX: '-12px', driftY: '-68px' },
  { left: '64%', top: '42%', size: '2.5px', duration: '6.8s', delay: '1.1s', driftX: '18px', driftY: '-56px' },
  { left: '72%', top: '28%', size: '2.5px', duration: '8.2s', delay: '2.2s', driftX: '-10px', driftY: '-48px' },
  { left: '78%', top: '52%', size: '3px', duration: '6.4s', delay: '0.5s', driftX: '14px', driftY: '-66px' },
  { left: '84%', top: '34%', size: '2px', duration: '7.8s', delay: '1.7s', driftX: '-14px', driftY: '-58px' },
  { left: '90%', top: '24%', size: '2.5px', duration: '8.8s', delay: '2.9s', driftX: '-16px', driftY: '-52px' },
  { left: '86%', top: '64%', size: '2.5px', duration: '7.1s', delay: '0.8s', driftX: '-18px', driftY: '-60px' },
  { left: '68%', top: '18%', size: '2px', duration: '9.2s', delay: '3.4s', driftX: '12px', driftY: '-44px' },
  { left: '94%', top: '46%', size: '2px', duration: '8.5s', delay: '1.4s', driftX: '-12px', driftY: '-54px' },
  { left: '52%', top: '36%', size: '2px', duration: '9.4s', delay: '3.8s', driftX: '10px', driftY: '-46px' },
  { left: '76%', top: '16%', size: '2px', duration: '8.0s', delay: '2.5s', driftX: '-8px', driftY: '-42px' },
  { left: '60%', top: '76%', size: '2px', duration: '9.8s', delay: '1.9s', driftX: '14px', driftY: '-50px' },
];

export function HeroSection() {
  return (
    <section
      id="hero"
      aria-label="UDBHAV 2K27 Introduction"
      className="relative -mt-20 flex min-h-[100svh] w-full items-center overflow-hidden bg-obsidian pt-20"
    >
      {/* Poster-inspired deep forest, emerald & teal atmospheric gradients */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_78%_at_78%_28%,rgba(77,142,100,0.34),rgba(30,86,59,0.28)_38%,rgba(6,36,24,0.24)_64%,transparent_88%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_54%_56%_at_92%_18%,rgba(100,184,125,0.24),rgba(20,118,86,0.16)_46%,transparent_76%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_58%_at_66%_62%,rgba(18,98,64,0.26),rgba(5,32,20,0.18)_48%,transparent_78%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_48%_44%_at_16%_62%,rgba(4,47,34,0.22),transparent_70%)]"
        aria-hidden="true"
      />

      {/* Layered dark volumetric smoke clouds filling the upper-right & behind character */}
      <div
        className="animate-smoke-drift pointer-events-none absolute -top-24 -right-24 h-[38rem] w-[46rem] rounded-full bg-[radial-gradient(circle_at_45%_45%,rgba(54,132,88,0.26),rgba(17,68,46,0.22)_42%,rgba(4,20,14,0)_74%)] blur-[72px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-[12%] right-[14%] h-[28rem] w-[36rem] rounded-full bg-[radial-gradient(circle,rgba(20,120,92,0.22),rgba(9,42,30,0.18)_48%,transparent_74%)] blur-[68px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-[32%] -right-28 h-[32rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgba(88,180,107,0.14),rgba(12,56,36,0.12)_50%,transparent_76%)] blur-[82px]"
        aria-hidden="true"
      />
      {/* Subtle dark smoke shadows for cinematic depth */}
      <div
        className="pointer-events-none absolute top-[-10%] right-[32%] h-[26rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(2,8,6,0.58),transparent_72%)] blur-[48px]"
        aria-hidden="true"
      />

      {/* Subtle architectural grid faded smoothly into the atmosphere */}
      <div
        className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-30"
        aria-hidden="true"
      />

      {/* Subtle poster-inspired green lightning veins extending across the upper-right background */}
      <svg
        viewBox="0 0 1440 860"
        preserveAspectRatio="xMaxYMid slice"
        fill="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <filter id="hero-bolt-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="hero-bolt-soft" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="11" result="blur" />
          </filter>
          <linearGradient id="bolt-grad-main" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#4ade80" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#6ee7b7" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="bolt-grad-soft" x1="0%" y1="80%" x2="100%" y2="10%">
            <stop offset="0%" stopColor="#22c55e" stopOpacity="0.4" />
            <stop offset="65%" stopColor="#34d399" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Ambient energy glow wash behind upper-right lightning */}
        <g filter="url(#hero-bolt-soft)" className="animate-lightning-pulse-slow">
          <path
            d="M1110 470 L1146 392 L1122 330 L1186 244 L1238 190 L1312 108 L1390 42"
            stroke="#34d399"
            strokeWidth="7"
            strokeLinecap="round"
            strokeOpacity="0.32"
          />
          <path
            d="M1080 430 L1030 342 L1052 276 L992 184 L952 112"
            stroke="#22c55e"
            strokeWidth="5"
            strokeLinecap="round"
            strokeOpacity="0.26"
          />
          <path
            d="M1146 392 L1234 344 L1286 296 L1378 242 L1440 206"
            stroke="#10b981"
            strokeWidth="5"
            strokeLinecap="round"
            strokeOpacity="0.24"
          />
        </g>

        {/* Primary delicate branching lightning veins */}
        <g filter="url(#hero-bolt-glow)" className="animate-lightning-pulse">
          <path
            d="M1110 470 L1142 406 L1122 346 L1178 270 L1164 236 L1228 178 L1284 126 L1344 74 L1392 24"
            stroke="url(#bolt-grad-main)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M1178 270 L1248 246 L1292 212 L1360 194 L1412 156"
            stroke="url(#bolt-grad-soft)"
            strokeWidth="1.15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M1228 178 L1210 120 L1234 78 L1216 28"
            stroke="url(#bolt-grad-soft)"
            strokeWidth="1.05"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M1142 406 L1218 364 L1266 322 L1338 292 L1428 228"
            stroke="url(#bolt-grad-soft)"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Secondary fine upper-center-right filaments */}
        <g filter="url(#hero-bolt-glow)" className="animate-lightning-pulse-slow">
          <path
            d="M1066 392 L1018 318 L1044 268 L996 196 L1012 146 L962 72"
            stroke="url(#bolt-grad-soft)"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M1044 268 L1098 224 L1116 172"
            stroke="url(#bolt-grad-soft)"
            strokeWidth="0.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M1266 322 L1312 374 L1376 396 L1440 426"
            stroke="url(#bolt-grad-soft)"
            strokeWidth="0.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>

      {/* Left-side protective obsidian scrim to keep title & CTA crisp and readable */}
      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(2,6,4,0.88)_0%,rgba(2,6,4,0.68)_34%,rgba(2,6,4,0.2)_60%,transparent_80%)]"
        aria-hidden="true"
      />

      {/* Restrained floating ambient green particles */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {PARTICLES.map((particle, index) => (
          <span
            key={index}
            style={
              {
                left: particle.left,
                top: particle.top,
                width: particle.size,
                height: particle.size,
                '--duration': particle.duration,
                '--delay': particle.delay,
                '--drift-x': particle.driftX,
                '--drift-y': particle.driftY,
              } as CSSProperties
            }
            className="animate-ember absolute rounded-full bg-emerald-300/90 shadow-[0_0_9px_rgba(74,222,128,0.8)]"
          />
        ))}
      </div>

      {/* Main split hero layout */}
      <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-5 pt-10 pb-16 sm:px-8 lg:grid-cols-12 lg:gap-4 lg:px-10 lg:pt-8 lg:pb-12">
        {/* Left: Title, tagline, intro, and prominent Register Now CTA */}
        <div className="relative z-20 flex flex-col items-start lg:col-span-5">
          <div className="animate-hero-enter inline-flex items-center gap-2.5 rounded-full border border-emerald-400/25 bg-emerald-950/45 px-4 py-1.5 backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-emerald-200 uppercase">
              {siteConfig.organizer} · {siteConfig.edition}
            </span>
          </div>

          <h1 className="animate-hero-enter-delay-1 mt-7 font-display text-[clamp(3.15rem,9vw,6.1rem)] leading-[0.94] font-bold tracking-[-0.04em] text-sage-bright">
            <span className="block">UDBHAV</span>
            <span className="block bg-gradient-to-r from-emerald-200 via-emerald-400 to-emerald-600 bg-clip-text text-transparent">
              2K27
            </span>
          </h1>

          <p className="animate-hero-enter-delay-2 mt-6 font-display text-lg font-medium tracking-wide text-emerald-300/95 sm:text-xl">
            {siteConfig.tagline}
          </p>

          <p className="animate-hero-enter-delay-2 mt-4 max-w-lg text-base leading-relaxed text-sage-muted sm:text-[1.06rem]">
            A flagship crucible for student builders, designers, and engineers
            to push boundaries, collaborate under pressure, and ship technology
            that lasts.
          </p>

          <div className="animate-hero-enter-delay-3 mt-9 flex flex-wrap items-center gap-5">
            <ActionLink
              to={ROUTES.REGISTER}
              label="Register Now"
              variant="primary"
            />
            <Link
              to={ROUTES.ABOUT}
              className="group inline-flex items-center gap-2 text-sm font-medium text-sage-muted transition-colors duration-200 hover:text-emerald-300"
            >
              <span>About Event</span>
              <ArrowRight
                className="h-4 w-4 text-emerald-400/80 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>

        {/* Right: Original UDBHAV 2K27 poster hooded character + pulsing orb + 6 glowing orbital domain elements */}
        <div className="relative mx-auto flex w-full max-w-[38rem] flex-col items-center justify-center lg:col-span-7 lg:max-w-[46rem]">
          <div className="relative aspect-[1030/916] w-full max-w-[36rem] sm:px-6 lg:max-w-[45rem] lg:px-8">
            {/* Poster-matched emerald & teal backlight radiating behind the character */}
            <div
              className="pointer-events-none absolute top-[12%] left-[12%] h-[78%] w-[78%] rounded-full bg-[radial-gradient(circle,rgba(77,142,100,0.4),rgba(20,96,64,0.22)_46%,transparent_76%)] blur-[64px]"
              aria-hidden="true"
            />

            {/* Subtle pulsing aura behind the poster character's green energy orb */}
            <div
              className="animate-orb-energy pointer-events-none absolute top-[37.6%] left-[79.4%] h-[48%] w-[48%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(134,239,172,0.48),rgba(34,197,94,0.28)_42%,rgba(16,185,129,0.08)_68%,transparent_80%)] blur-[36px]"
              aria-hidden="true"
            />

            {/* Subtle concentric background energy halo giving depth behind character & orbs */}
            <div
              aria-hidden="true"
              className="animate-domain-ring pointer-events-none absolute top-[50%] left-[50%] h-[74%] w-[74%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-400/10"
            />

            {/* Extracted original character artwork from public/images/udbhav-poster.webp.jpeg */}
            <img
              src={udbhavCharacter}
              alt="UDBHAV 2K27 hooded character holding a glowing emerald energy orb"
              width={1030}
              height={916}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="pointer-events-none relative z-10 h-full w-full object-contain object-bottom drop-shadow-[0_18px_48px_rgba(2,12,8,0.85)] select-none"
            />

            {/* Synced luminous core pulse right over the poster's green energy orb */}
            <div
              className="pointer-events-none absolute top-[37.6%] left-[79.4%] z-20 flex h-[28%] w-[28%] -translate-x-1/2 -translate-y-1/2 items-center justify-center"
              aria-hidden="true"
            >
              <div className="animate-orb-energy h-[84%] w-[84%] rounded-full bg-emerald-300/24 blur-xl" />
              <div className="animate-orb-spin absolute h-[74%] w-[74%] rounded-full border border-emerald-200/25 border-t-emerald-100/75" />
            </div>

            {/* Bottom cloak fade seamlessly into page obsidian */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[16%] bg-gradient-to-t from-obsidian via-obsidian/65 to-transparent"
              aria-hidden="true"
            />

            {/* Six glowing floating circular domain elements framing the character (sm+ viewports) */}
            <HeroDomainOrbsDesktop />
          </div>

          {/* Clean responsive domain badge grid below character on mobile (< sm) */}
          <HeroDomainOrbsMobile />
        </div>
      </div>

      {/* Bottom section transition into obsidian canvas */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 bg-gradient-to-t from-obsidian via-obsidian/55 to-transparent"
        aria-hidden="true"
      />
    </section>
  );
}
