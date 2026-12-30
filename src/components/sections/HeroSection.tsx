import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronDown, Sparkles } from "lucide-react";
import udbhavCharacter from "@/assets/udbhav-character.webp";
import countdownCharacter from "@/assets/udbhav-countdown-character.webp";
import { EventCountdown } from "@/components/sections/EventCountdown";
import { siteConfig } from "@/config/site";
import { REGISTRATION_DEADLINE_LABEL } from "@/lib/registration/data";
import { HeroButtons } from "@/components/sections/HeroButtons";
import { ROUTES } from "@/constants/routes";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { useOneScrollJump } from "@/hooks/useOneScrollJump";
import { domainStyleVars } from "@/lib/domainTheme";

/**
 * 24-HOUR HACKATHON hologram anchor inside the 1030×916 artwork (% of the image
 * box): centred over the extended hand, with its bottom edge just above the
 * glowing orb so the hand and fingers stay visible.
 */
const HAND_X = 79.4;
const HOLOGRAM_Y = 31;

/** Domain artwork filling a round icon. */
function OrbImage({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      width={320}
      height={320}
      decoding="async"
      className="absolute inset-0 h-full w-full rounded-full object-cover"
    />
  );
}

/**
 * Character body centre inside the artwork — the centre of the circular orbit
 * the five domain icons travel around (NOT the hand/orb, which sits in
 * the upper-right of the character).
 */
const BODY_X = 50;
const BODY_Y = 50;

export function HeroSection() {
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [hoveredDomain, setHoveredDomain] = useState<string | null>(null);
  const orbitHoverRef = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);
  useOneScrollJump(sectionRef, "hero-domains");

  /** Move exactly one section forward (same as a single scroll gesture). */
  const goToNextSection = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const nav = (
      window as unknown as { __udbhavGoToSection?: (d: 1 | -1) => void }
    ).__udbhavGoToSection;
    if (nav) {
      nav(1);
      return;
    }
    const next = document.getElementById("home-journey");
    if (next) window.scrollTo({ top: next.offsetTop, behavior: "smooth" });
  };

  const goToDomains = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById("hero-domains")?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
    });
  };

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReduced(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  const orbitActive = !prefersReduced;
  const orbitPaused = hoveredDomain !== null || orbitHoverRef.current;

  return (
    <section
      ref={sectionRef}
      id="hero"
      aria-label="UDBHAV 2K27 Introduction"
      className="relative -mt-[4.5rem] flex min-h-[100svh] w-full flex-col items-center overflow-clip pt-[4.5rem] sm:-mt-20 sm:pt-20"
    >
      {/* Hero atmosphere, fading into the shared page background below */}
      <div className="hero-atmosphere" aria-hidden="true" />

      <div className="relative z-10 mx-auto w-full max-w-[86rem] px-4 pt-6 pb-10 sm:px-8 lg:pt-5">
        {/* First screen: only the title and the countdown */}
        <div className="hero-intro">
          {/* Metallic UDBHAV 2K27 title */}
          <h1 className="animate-hero-title-in relative mx-auto flex flex-wrap items-baseline justify-center gap-x-[0.22em] text-center font-display text-[clamp(2.7rem,9.6vw,7.6rem)] leading-[0.92] font-bold tracking-[-0.03em]">
            <span className="title-metallic animate-title-energy">UDBHAV</span>
            <span className="title-emerald">2K27</span>
          </h1>

          <p className="animate-hero-enter-delay-2 mt-2 text-center font-display text-lg font-semibold tracking-[0.12em] text-white uppercase sm:mt-3 sm:text-2xl">
            {siteConfig.descriptor}
          </p>

          {/* The countdown alone sets the layout, so it stays on the title axis.
            The character is a background element behind it. */}
          <div className="hero-countdown relative flex justify-center">
            <img
              src={countdownCharacter}
              alt=""
              width={1119}
              height={809}
              decoding="async"
              className="hero-countdown-character"
            />
            <EventCountdown />
          </div>
          <a
            href="#hero-domains"
            onClick={goToDomains}
            className="group relative z-10 mt-auto inline-flex items-center gap-1.5 self-center px-3 py-2 text-sm font-medium text-sage-bright transition-colors duration-200 hover:text-emerald-300"
          >
            <span>Explore the domains</span>
            <ChevronDown
              className="h-5 w-5 text-emerald-400 transition-transform duration-300 group-hover:translate-y-0.5"
              aria-hidden="true"
            />
          </a>
        </div>

        {/* Second screen: the character with the five domains around it */}
        <div
          id="hero-domains"
          className="hero-orbit-stage relative mx-auto mt-10 w-full sm:max-w-[60rem] lg:max-w-[72rem] xl:max-w-[78rem]"
        >
          {/* Orbit path rings — centred on the character's body */}
          <div
            aria-hidden="true"
            className="hero-orbit-ring pointer-events-none absolute rounded-full border border-emerald-400/14"
            style={{
              left: "var(--orbit-cx)",
              top: "var(--orbit-cy)",
              width: "var(--orbit-diameter)",
              height: "var(--orbit-diameter)",
              // Centred on the same point as .hero-orbit-layer.
              transform: "translate(-50%, -50%)",
              translate: `calc(var(--char-w) * ${(BODY_X - 50) / 100}) calc(var(--char-w) * ${((BODY_Y - 50) / 100) * 0.889})`,
            }}
          >
            <div className="absolute inset-[6%] rounded-full border border-dashed border-emerald-300/12" />
            <div className="absolute inset-[18%] rounded-full border border-emerald-400/8" />
            <span className="orbit-ring-orb pointer-events-none absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-300 shadow-[0_0_14px_4px_rgba(52,211,153,0.9)]" />
          </div>

          {/* Central character — centred on the orbit centre; subtle float only */}
          <div
            className="hero-character pointer-events-none absolute top-[48%] z-10 w-[var(--char-w)]"
            style={{
              left: "var(--orbit-cx)",
              transform: "translate(-50%, -50%)",
            }}
          >
            <div className="animate-present relative mx-auto aspect-[1030/916] w-full">
              {/* Aura behind the hand/orb */}
              <div
                className="animate-orb-energy absolute top-[37.6%] left-[79.4%] z-0 h-[56%] w-[56%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(134,239,172,0.6),rgba(34,197,94,0.3)_42%,rgba(16,185,129,0.1)_68%,transparent_80%)] blur-[30px] lg:blur-[38px]"
                aria-hidden="true"
              />
              <div className="animate-hero-float relative z-10">
                <img
                  src={udbhavCharacter}
                  alt="UDBHAV 2K27 hooded Doom-style character presenting a glowing emerald hologram in one extended hand"
                  width={1030}
                  height={916}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  className="pointer-events-none relative h-auto w-full object-contain drop-shadow-[0_18px_52px_rgba(2,12,8,0.95)] select-none"
                />
              </div>

              {/* Luminous pulse over the hand's orb */}
              <div
                className="pointer-events-none absolute top-[37.6%] left-[79.4%] z-20 flex h-[30%] w-[30%] -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                aria-hidden="true"
              >
                <div className="animate-orb-energy h-[86%] w-[86%] rounded-full bg-emerald-300/30 blur-xl" />
                <div className="animate-orb-spin absolute h-[78%] w-[78%] rounded-full border border-emerald-200/30 border-t-emerald-100/85" />
                <div className="animate-orb-spin-reverse absolute h-full w-full rounded-full border border-dashed border-emerald-300/25" />
              </div>

              {/* 24-HOUR HACKATHON hologram, floating just above the hand */}
              <div
                className="animate-hero-float-slow pointer-events-none absolute z-30"
                style={{ left: `${HAND_X}%`, top: `${HOLOGRAM_Y}%` }}
              >
                <div className="-translate-x-[36%] -translate-y-full sm:-translate-x-[28%]">
                  <div className="hackathon-core flex items-center gap-1.5 rounded-lg border border-emerald-300/60 bg-[#03150e]/85 px-2 py-1 md:rounded-xl md:px-3 md:py-2 shadow-[0_0_44px_-8px_rgba(52,211,153,1)] backdrop-blur-md lg:gap-2 lg:rounded-2xl lg:px-4 lg:py-2.5">
                    <Sparkles
                      className="hidden h-4 w-4 shrink-0 animate-soft-glow text-emerald-200 md:block lg:h-5 lg:w-5"
                      aria-hidden="true"
                    />
                    <span className="flex flex-col leading-tight whitespace-nowrap">
                      <span className="font-display text-xs font-bold tracking-[0.04em] text-emerald-50 md:text-sm lg:text-lg xl:text-xl">
                        24-HOUR
                      </span>
                      <span className="font-mono text-[8px] font-semibold tracking-[0.22em] text-emerald-300 uppercase lg:text-[10px]">
                        Hackathon
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Five domain icons orbiting the CHARACTER'S body centre */}
          <nav
            aria-label="Domains"
            className={`hero-orbit-layer z-20 ${orbitActive ? "orbit-active" : "orbit-static"} ${orbitPaused ? "orbit-paused" : ""}`}
            onMouseEnter={() => {
              orbitHoverRef.current = true;
            }}
            onMouseLeave={() => {
              orbitHoverRef.current = false;
              setHoveredDomain(null);
            }}
          >
            {EVENT_DOMAINS.map((domain, index) => {
              const Icon = domain.icon;
              const angle = -90 + index * (360 / EVENT_DOMAINS.length);
              return (
                <div
                  key={domain.id}
                  className="orbit-node absolute"
                  style={{
                    left: 0,
                    top: 0,
                    transform: `rotate(${angle}deg) translateY(calc(var(--orbit-radius) * -1))`,
                  }}
                >
                  <div
                    className="orbit-node-upright"
                    style={{ transform: `rotate(${-angle}deg)` }}
                  >
                    <div className="orbit-counter">
                      <div className="orbit-anchor">
                        <Link
                          to={domain.to}
                          style={domainStyleVars(domain.theme)}
                          onMouseEnter={() => setHoveredDomain(domain.id)}
                          onFocus={() => setHoveredDomain(domain.id)}
                          onBlur={() => setHoveredDomain(null)}
                          aria-label={`${domain.name} — view problem statements`}
                          className={`domain-scope hero-domain-link group flex flex-col items-center gap-1 text-center ${
                            hoveredDomain && hoveredDomain !== domain.id
                              ? "opacity-55"
                              : ""
                          }`}
                        >
                          <span className="relative flex h-13 w-13 items-center justify-center rounded-full border border-emerald-300/70 bg-[#03120c]/88 shadow-[0_0_28px_-6px_rgba(52,211,153,0.9)] backdrop-blur-md transition-all duration-300 group-hover:scale-110 group-hover:border-[color:var(--d-primary)] group-hover:shadow-[0_0_38px_-4px_var(--d-primary)] group-focus-visible:scale-110 sm:h-17 sm:w-17 lg:h-[5.25rem] lg:w-[5.25rem]">
                            <OrbImage src={domain.orbImage} />
                            <span
                              className="animate-energy-ring-soft pointer-events-none absolute inset-[-6px] rounded-full border border-emerald-300/35"
                              aria-hidden="true"
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(var(--d-rgb)/0.28),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                            />
                            {/* The other four show their subject themselves */}
                            {domain.id === "first-year" ? (
                              <Icon
                                className="relative h-6 w-6 text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)] sm:h-7 sm:w-7 lg:h-9 lg:w-9"
                                strokeWidth={1.8}
                              />
                            ) : null}
                          </span>
                          <span className="w-max max-w-[6rem] rounded-2xl border border-emerald-400/15 bg-[#052018]/85 px-2.5 py-0.5 text-[11px] leading-tight font-medium text-white backdrop-blur-sm sm:max-w-[8rem] lg:text-xs">
                            {domain.shortName}
                          </span>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Instruction below the countdown character, pointing at the domains */}
          <div className="hero-instruction pointer-events-none absolute top-[13rem] -right-4 z-30 hidden w-[8.75rem] lg:block xl:right-0 xl:w-[13.5rem]">
            <div className="animate-instruction-in flex items-start gap-2.5 rounded-2xl border border-emerald-400/30 bg-[#03120c]/78 p-3.5 shadow-[0_0_34px_-12px_rgba(52,211,153,0.85)] backdrop-blur-md lg:p-4">
              <span
                aria-hidden="true"
                className="animate-arrow-point-left mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-300/45 bg-emerald-500/10 text-emerald-200"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={2} />
              </span>
              <p className="text-[12px] leading-snug font-medium text-emerald-100 lg:text-[13px]">
                Click on a domain to view its problem statements.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-2 text-center text-sm text-sage-bright lg:hidden">
          Click on a domain to view its problem statements.
        </p>

        {/* Supporting CTA row */}
        <div className="animate-hero-enter-delay-3 mt-8 flex flex-col items-center gap-3 sm:mt-10 sm:gap-4">
          <p className="text-center text-sm font-medium text-sage-bright sm:text-base">
            {siteConfig.event.dates} · {siteConfig.event.teamSizeShort} Avengers
            · {siteConfig.event.prizePoolAmount} Prize Pool
          </p>
          <p className="text-center text-sm text-emerald-200 sm:text-base">
            Registrations close {REGISTRATION_DEADLINE_LABEL}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              to={ROUTES.REGISTER}
              className="cta-energy group relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-6 py-3 text-sm font-bold tracking-wide text-emerald-950 uppercase shadow-[0_0_32px_-6px_rgba(16,185,129,0.85)] ring-1 ring-emerald-200/60 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_46px_-4px_rgba(52,211,153,0.95)] active:translate-y-0 active:scale-[0.97]"
            >
              <span className="relative">Register Now</span>
              <ArrowRight
                className="relative h-5 w-5 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <HeroButtons />
            <a
              href="#home-journey"
              onClick={goToNextSection}
              className="group inline-flex items-center gap-1.5 text-sm font-medium text-sage-muted transition-colors duration-200 hover:text-emerald-300"
            >
              <span>Explore the event</span>
              <ChevronDown
                className="h-5 w-5 text-emerald-400/80 transition-transform duration-300 group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
