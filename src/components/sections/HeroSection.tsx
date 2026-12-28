import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronDown, Sparkles } from "lucide-react";
import udbhavCharacter from "@/assets/udbhav-character.webp";
import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { HERO_DOMAINS } from "@/data/heroDomains";
import { domainStyleVars } from "@/lib/domainTheme";

/** Orb centre inside the 1030×916 character artwork (% of the image box). */
const ORB_X = 79.4;
const ORB_Y = 37.6;

/**
 * Character body centre inside the artwork — the centre of the circular orbit
 * the six domain icons travel around (NOT the hand/orb, which sits at
 * ORB_X / ORB_Y in the upper-right of the character).
 */
const BODY_X = 50;
const BODY_Y = 50;

export function HeroSection() {
  const [isWide, setIsWide] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [hoveredDomain, setHoveredDomain] = useState<string | null>(null);
  const orbitHoverRef = useRef(false);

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
    const next = document.getElementById("event-highlights");
    if (next) window.scrollTo({ top: next.offsetTop, behavior: "smooth" });
  };

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const update = () => setIsWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReduced(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  const orbitActive = isWide && !prefersReduced;
  const orbitPaused = hoveredDomain !== null || orbitHoverRef.current;

  return (
    <section
      id="hero"
      aria-label="UDBHAV 2K27 Introduction"
      className="relative -mt-[4.5rem] flex min-h-[100svh] w-full flex-col items-center overflow-hidden bg-[#020806] pt-[4.5rem] sm:-mt-20 sm:pt-20 lg:-ml-48 lg:w-[calc(100%+12rem)]"
    >
      {/* ── Atmospheric layers ── */}
      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(170deg,#020906_0%,#04140d_34%,#062117_60%,#020a07_100%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[38rem] w-[64rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(16,185,129,0.2),rgba(5,70,48,0.12)_46%,transparent_74%)] blur-[90px]"
        aria-hidden="true"
      />
      {/* Emerald bloom centred on the character */}
      <div
        className="animate-orb-energy pointer-events-none absolute top-[56%] left-1/2 h-[40rem] w-[60rem] max-w-[150vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(52,211,153,0.2),rgba(16,185,129,0.09)_42%,transparent_70%)] blur-[80px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-emerald-grid opacity-30"
        aria-hidden="true"
      />
      <div
        className="animate-beam pointer-events-none absolute top-0 left-[22%] h-full w-28 bg-gradient-to-b from-emerald-300/10 via-emerald-400/4 to-transparent blur-2xl"
        aria-hidden="true"
      />
      <div
        className="animate-beam pointer-events-none absolute top-0 right-[22%] h-full w-24 bg-gradient-to-b from-teal-300/8 via-emerald-400/4 to-transparent blur-2xl"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto w-full max-w-[86rem] px-4 pt-6 pb-10 sm:px-8 sm:pt-8 lg:pt-4">
        {/* Organiser pill */}
        <div className="animate-hero-enter flex justify-center">
          <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-emerald-400/30 bg-emerald-950/55 px-4 py-1.5 backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
              aria-hidden="true"
            />
            <span className="truncate font-mono text-[10px] font-medium tracking-[0.18em] text-emerald-200 uppercase sm:text-[11px]">
              {siteConfig.organizer} · {siteConfig.edition}
            </span>
          </div>
        </div>

        {/* Metallic UDBHAV 2K27 title */}
        <h1 className="relative mx-auto mt-5 text-center sm:mt-7">
          <span className="animate-hero-title-in title-metallic animate-title-energy block font-display text-[clamp(3.2rem,11vw,8.2rem)] leading-[0.86] font-bold tracking-[-0.04em]">
            UDBHAV
          </span>
          <span className="animate-hero-title-in-delay title-emerald block font-display text-[clamp(1.9rem,6vw,4.4rem)] leading-[0.9] font-bold tracking-[0.02em] sm:mt-1">
            2K27
          </span>
        </h1>

        <p className="animate-hero-enter-delay-2 mt-3 text-center font-mono text-[10px] font-medium tracking-[0.24em] text-emerald-200/80 uppercase sm:mt-4 sm:text-xs">
          {siteConfig.tagline}
        </p>

        {isWide ? (
          /* ══ Desktop / tablet: centred character + six-icon circular orbit ══ */
          <div className="hero-orbit-stage relative mx-auto mt-4 w-full sm:mt-5 sm:max-w-[60rem] lg:max-w-[72rem] xl:max-w-[78rem]">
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
              className="hero-character pointer-events-none absolute top-[48%] z-10 w-[17.5rem] lg:w-[21rem] xl:w-[23.5rem]"
              style={{ left: "var(--orbit-cx)", transform: "translate(-50%, -50%)" }}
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

                {/* 24-HOUR HACKATHON hologram — centred exactly ON the extended
                    hand / glowing orb. */}
                <div
                  className="animate-hero-float-slow pointer-events-none absolute z-30"
                  style={{ left: `${ORB_X}%`, top: `${ORB_Y}%` }}
                >
                  <div style={{ transform: "translate(-50%, -50%)" }}>
                    <div className="hackathon-core flex items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-[#03150e]/85 px-3 py-2 shadow-[0_0_44px_-8px_rgba(52,211,153,1)] backdrop-blur-md lg:gap-2 lg:rounded-2xl lg:px-4 lg:py-2.5">
                      <Sparkles
                        className="h-4 w-4 shrink-0 animate-soft-glow text-emerald-200 lg:h-5 lg:w-5"
                        aria-hidden="true"
                      />
                      <span className="flex flex-col leading-tight whitespace-nowrap">
                        <span className="font-display text-sm font-bold tracking-[0.04em] text-emerald-50 lg:text-lg xl:text-xl">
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

            {/* Six domain icons orbiting the CHARACTER'S body centre */}
            <nav
              aria-label="Official domains"
              className={`hero-orbit-layer z-20 ${orbitActive ? "orbit-active" : "orbit-static"} ${orbitPaused ? "orbit-paused" : ""}`}
              onMouseEnter={() => {
                orbitHoverRef.current = true;
              }}
              onMouseLeave={() => {
                orbitHoverRef.current = false;
                setHoveredDomain(null);
              }}
            >
              {HERO_DOMAINS.map((domain, index) => {
                const Icon = domain.icon;
                const angle = -90 + index * 60;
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
                    <div className="orbit-node-upright" style={{ transform: `rotate(${-angle}deg)` }}>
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
                            hoveredDomain && hoveredDomain !== domain.id ? "opacity-55" : ""
                          }`}
                        >
                          <span className="relative flex h-16 w-16 items-center justify-center rounded-full border border-emerald-300/55 bg-[#03120c]/88 shadow-[0_0_28px_-6px_rgba(52,211,153,0.9)] backdrop-blur-md transition-all duration-300 group-hover:scale-110 group-hover:border-[color:var(--d-primary)] group-hover:shadow-[0_0_38px_-4px_var(--d-primary)] group-focus-visible:scale-110 lg:h-20 lg:w-20">
                            <span
                              className="animate-energy-ring-soft pointer-events-none absolute inset-[-6px] rounded-full border border-emerald-300/35"
                              aria-hidden="true"
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(var(--d-rgb)/0.28),transparent_70%)] opacity-70 transition-opacity duration-300 group-hover:opacity-100"
                            />
                            <Icon
                              className="relative h-8 w-8 transition-colors duration-300 group-hover:text-white lg:h-10 lg:w-10"
                              style={{ color: "var(--d-primary)" }}
                              strokeWidth={1.6}
                            />
                          </span>
                          <span className="max-w-[7.5rem] rounded-full border border-emerald-400/15 bg-[#020906]/70 px-2 py-0.5 text-[10px] leading-tight font-medium text-sage-bright/95 backdrop-blur-sm lg:text-[11px]">
                            {domain.label}
                          </span>
                        </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </nav>

            {/* Right-side instruction pointing at the orbiting domains */}
            <div className="hero-instruction pointer-events-none absolute top-[8%] right-0 z-30 hidden w-[11rem] sm:block lg:w-[13.5rem]">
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
        ) : (
          /* ══ Mobile: character centred + hologram + compact domain grid ══ */
          <div className="mt-6 flex flex-col items-center">
            <div className="relative w-full max-w-[22rem]">
              <div
                className="animate-orb-energy absolute top-[37.6%] left-[79.4%] h-[54%] w-[54%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(134,239,172,0.5),rgba(34,197,94,0.27)_42%,rgba(16,185,129,0.08)_68%,transparent_80%)] blur-[26px]"
                aria-hidden="true"
              />
              <div className="animate-present relative">
                <div className="animate-hero-float relative">
                  <img
                    src={udbhavCharacter}
                    alt="UDBHAV 2K27 hooded Doom-style character presenting a glowing emerald hologram in one extended hand"
                    width={1030}
                    height={916}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    className="pointer-events-none relative z-10 h-auto w-full object-contain drop-shadow-[0_18px_52px_rgba(2,12,8,0.95)] select-none"
                  />
                </div>
                <div
                  className="pointer-events-none absolute top-[37.6%] left-[79.4%] z-20 flex h-[24%] w-[24%] -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                  aria-hidden="true"
                >
                  <div className="animate-orb-energy h-[86%] w-[86%] rounded-full bg-emerald-300/30 blur-lg" />
                  <div className="animate-orb-spin absolute h-[78%] w-[78%] rounded-full border border-emerald-200/30 border-t-emerald-100/85" />
                </div>
                {/* 24-HOUR HACKATHON hologram right at the extended hand */}
                <div
                  className="pointer-events-none absolute z-30"
                  style={{ left: `${ORB_X}%`, top: `${ORB_Y}%` }}
                >
                  <div style={{ transform: "translate(-50%, -50%)" }}>
                    <div className="animate-hero-float-slow hackathon-core flex items-center gap-1.5 rounded-xl border border-emerald-300/55 bg-[#03150e]/88 px-2.5 py-1.5 shadow-[0_0_26px_-6px_rgba(52,211,153,0.95)] backdrop-blur-md">
                      <Sparkles
                        className="h-4 w-4 shrink-0 animate-soft-glow text-emerald-200"
                        aria-hidden="true"
                      />
                      <span className="flex flex-col leading-tight whitespace-nowrap">
                        <span className="font-display text-sm font-bold tracking-[0.04em] text-emerald-50">
                          24-HOUR
                        </span>
                        <span className="font-mono text-[8px] font-semibold tracking-[0.2em] text-emerald-300 uppercase">
                          Hackathon
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Instruction (moved below the character on mobile) */}
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/50 px-4 py-1.5 backdrop-blur-md">
              <ArrowRight
                className="animate-arrow-point-down h-4 w-4 -rotate-90 text-emerald-300"
                aria-hidden="true"
              />
              <p className="text-center text-[12px] font-medium text-emerald-100">
                Click on a domain to view its problem statements.
              </p>
            </div>

            <nav
              aria-label="Official domains"
              className="mt-5 grid w-full max-w-[30rem] grid-cols-2 gap-2.5 sm:max-w-[36rem] sm:grid-cols-3"
            >
              {HERO_DOMAINS.map((domain, index) => {
                const Icon = domain.icon;
                return (
                  <Link
                    key={domain.id}
                    to={domain.to}
                    style={{
                      ...domainStyleVars(domain.theme),
                      animationDelay: `${0.25 + index * 0.06}s`,
                    }}
                    className="domain-scope animate-node-in group flex items-center gap-2.5 rounded-2xl border border-emerald-300/30 bg-[#03120c]/80 px-2.5 py-2 shadow-[0_0_20px_-8px_rgba(52,211,153,0.8)] backdrop-blur-md transition-all duration-300 hover:border-[color:var(--d-primary)] active:scale-[0.98]"
                    aria-label={`${domain.name} — view problem statements`}
                  >
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-300/45 bg-emerald-500/10">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(var(--d-rgb)/0.3),transparent_70%)]"
                      />
                      <Icon
                        className="relative h-6 w-6"
                        style={{ color: "var(--d-primary)" }}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span className="font-mono text-[9px] font-semibold tracking-[0.14em] text-emerald-300/85 uppercase">
                        {domain.code}
                      </span>
                      <span className="truncate text-[11px] font-medium text-sage-bright/95">
                        {domain.label}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        {/* Supporting CTA row */}
        <div className="animate-hero-enter-delay-3 mt-8 flex flex-col items-center gap-3 sm:mt-10 sm:gap-4">
          <p className="font-mono text-[10px] tracking-[0.18em] text-sage-dim uppercase sm:text-[11px]">
            {siteConfig.event.dates} · {siteConfig.event.teamSizeShort} Members ·{" "}
            {siteConfig.event.prizePoolAmount} Prize Pool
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
            <a
              href="#event-highlights"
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

      {/* Bottom blend into the next section */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-[#030b07] via-[#030b07]/55 to-transparent"
        aria-hidden="true"
      />

      {/* Scroll cue */}
      <a
        href="#event-highlights"
        onClick={goToNextSection}
        aria-label="Scroll to explore UDBHAV 2K27"
        className="animate-scroll-cue absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 text-emerald-300/70 transition-colors hover:text-emerald-200 sm:block"
      >
        <ChevronDown className="h-7 w-7" aria-hidden="true" />
      </a>
    </section>
  );
}
