import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ChevronDown } from "lucide-react";
import doctorDoomFaded from "@/assets/doctor-doom-faded.png";
import countdownCharacter from "@/assets/udbhav-countdown-character.webp";
import { EventCountdown } from "@/components/sections/EventCountdown";
import { HackathonPedestal } from "@/components/ui/HackathonPedestal";
import { MagicButton } from "@/components/ui/MagicButton";
import { DoomCube } from "@/components/ui/DoomCube";
import {
  DOMAIN_SYMBOL_ACCENTS,
  DoomSeal,
} from "@/components/ui/DoomSeal";
import { siteConfig } from "@/config/site";
import { REGISTRATION_DEADLINE_LABEL } from "@/lib/registration/data";
import { HeroButtons } from "@/components/sections/HeroButtons";
import { ROUTES } from "@/constants/routes";
import { EVENT_DOMAINS } from "@/data/heroDomains";
import { useOneScrollJump } from "@/hooks/useOneScrollJump";
import { domainStyleVars } from "@/lib/domainTheme";

/**
 * Stained-glass cube & green magic glow anchor inside the 1560×1280
 * doctor-doom-faded.png artwork (% of the image box): hovering cleanly above
 * Doom's outstretched glowing left hand.
 */
const HAND_X = 12;
const HAND_Y = 39;
const CUBE_X = 8.8;
const CUBE_Y = 27.5;

/**
 * Character torso/hood anchor inside doctor-doom-faded.png (1560×1280).
 * Because the cape trails to the right, shifting the image box by
 * (-BODY_X%, -BODY_Y%) keeps Doom's figure centred inside the circular orbit.
 */
const BODY_X = 36;
const BODY_Y = 44;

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
      {/* Shared enhanced background from RootLayout shows directly behind the hero */}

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
          <div className="hero-countdown relative flex flex-col items-center">
            <img
              src={countdownCharacter}
              alt=""
              width={1119}
              height={809}
              decoding="async"
              className="hero-countdown-character"
            />
            <EventCountdown />
            <div className="relative z-10 mt-6 sm:mt-8">
              <HackathonPedestal />
            </div>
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
            }}
          >
            <div className="absolute inset-[6%] rounded-full border border-dashed border-emerald-300/12" />
            <div className="absolute inset-[18%] rounded-full border border-emerald-400/8" />
            <span className="orbit-ring-orb pointer-events-none absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-300 shadow-[0_0_14px_4px_rgba(52,211,153,0.9)]" />
          </div>

          {/* Central character — figure anchored on the orbit centre; subtle float only */}
          <div
            className="hero-character pointer-events-none absolute z-10 w-[calc(var(--char-w)*1.28)]"
            style={{
              left: "var(--orbit-cx)",
              top: "var(--orbit-cy)",
              transform: `translate(-${BODY_X}%, -${BODY_Y}%)`,
            }}
          >
            <div className="animate-present relative mx-auto aspect-[1560/1280] w-full">
              {/* Aura behind the glowing left hand */}
              <div
                className="animate-orb-energy absolute z-0 h-[42%] w-[42%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(134,239,172,0.55),rgba(34,197,94,0.28)_42%,rgba(16,185,129,0.08)_68%,transparent_80%)] blur-[28px] lg:blur-[36px]"
                style={{ left: `${HAND_X}%`, top: `${HAND_Y}%` }}
                aria-hidden="true"
              />
              <div className="animate-hero-float relative z-10">
                <img
                  src={doctorDoomFaded}
                  alt="UDBHAV 2K27 hooded Doctor Doom character channeling glowing emerald energy in his hand"
                  width={1560}
                  height={1280}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  className="pointer-events-none relative h-auto w-full object-contain drop-shadow-[0_18px_52px_rgba(2,12,8,0.95)] select-none"
                />
              </div>

              {/* Stained-glass cube hovering cleanly above Doom's outstretched hand */}
              <div
                className="animate-hero-float-slow pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${CUBE_X}%`, top: `${CUBE_Y}%` }}
              >
                <DoomCube />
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
                          className={`domain-scope hero-domain-link group flex flex-col items-center gap-1.5 text-center ${
                            hoveredDomain && hoveredDomain !== domain.id
                              ? "opacity-55"
                              : ""
                          }`}
                        >
                          <DoomSeal domainId={domain.id} />
                          <span
                            className="w-max max-w-[8rem] rounded-full border bg-[#041d14]/92 px-3.5 py-1 text-xs leading-tight font-semibold tracking-[0.02em] text-[#f3fff8] backdrop-blur-md transition-all duration-300 group-hover:scale-105 sm:max-w-[10.5rem] sm:text-[13px] lg:text-[14px]"
                            style={{
                              borderColor:
                                DOMAIN_SYMBOL_ACCENTS[domain.id]?.border ??
                                "rgba(125, 255, 153, 0.4)",
                              boxShadow: `0 4px 16px -6px rgba(0, 0, 0, 0.85), 0 0 14px -6px ${
                                DOMAIN_SYMBOL_ACCENTS[domain.id]?.glow ??
                                "rgba(125, 255, 153, 0.5)"
                              }`,
                            }}
                          >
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
            <MagicButton
              to={ROUTES.REGISTER}
              label="Register Now"
              variant="full"
            />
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
