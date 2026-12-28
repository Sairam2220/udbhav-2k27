import { Link } from "react-router-dom";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { NAV_ITEMS, siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { EnergySparks, EnergyWires } from "@/components/ui/EnergyField";

const FOOTER_SPARKS = [
  { left: "6%", top: "30%", size: 2, delay: "0s", duration: "5.4s" },
  { left: "28%", top: "72%", size: 2.5, delay: "1.8s", duration: "6.2s" },
  { left: "64%", top: "20%", size: 2, delay: "2.9s", duration: "5.8s" },
  { left: "88%", top: "66%", size: 2.5, delay: "1.1s", duration: "6s" },
] as const;

export function Footer() {
  // Only real, configured values are rendered — placeholders stay hidden.
  const email = siteConfig.contact.email;
  const phones = siteConfig.contact.phones;
  const socials = siteConfig.socials.filter((social) =>
    social.href.startsWith("http"),
  );

  return (
    <footer className="relative mt-auto overflow-hidden border-t border-emerald-400/15 bg-[#020806]">
      {/* Subtle emerald horizon light */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/55 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-0 left-1/2 h-40 w-[42rem] max-w-full -translate-x-1/2 rounded-full bg-emerald-500/8 blur-3xl"
        aria-hidden="true"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,32,22,0.65)_0%,rgba(2,8,6,0.2)_45%,transparent_100%)]"
      />
      <EnergyWires
        variant="band"
        intensity={0.55}
        className="inset-x-0 top-0 h-28 w-full opacity-50"
      />
      <EnergySparks sparks={FOOTER_SPARKS} />

      <div className="relative mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20 lg:pr-10 lg:pl-48">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          {/* Column 1: Club branding & description */}
          <div className="sm:col-span-2 lg:col-span-4">
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to={ROUTES.HOME}
                className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-[0.06em]"
              >
                <span className="text-sage-bright">{siteConfig.brandPrimary}</span>
                <span className="csi-shine">
                  {siteConfig.brandAccent}
                </span>
              </Link>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-sage-muted">
              {siteConfig.description}
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-950/35 px-3.5 py-1.5 font-mono text-[11px] tracking-wide text-emerald-300/90">
              {siteConfig.affiliation}
            </p>

            {/* Social Links — rendered only when real URLs are configured */}
            {socials.length > 0 ? (
              <div className="mt-6 flex items-center gap-2.5">
                {socials.map((social) => (
                  <a
                    key={social.id}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/15 bg-emerald-950/30 text-sage-muted transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-emerald-300"
                  >
                    <SocialIcon id={social.id} className="h-5 w-5" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          {/* Column 2: Explore — mirrors the primary navbar links */}
          <div className="lg:col-span-3">
            <h3 className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
              Explore
            </h3>
            <ul className="mt-5 space-y-3">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group inline-flex items-center gap-1.5 text-sm text-sage-muted transition-colors duration-200 hover:text-emerald-300"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight
                      className="h-4 w-4 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: College name + official contact details */}
          <div className="sm:col-span-2 lg:col-span-5">
            <h3 className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
              {siteConfig.collegeName}
            </h3>
            <div className="mt-5 space-y-4 text-sm text-sage-muted">
              <p className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400/80"
                  aria-hidden="true"
                />
                <span>{siteConfig.contact.location}</span>
              </p>
            </div>

            {/* Official contact details — directly below the college name */}
            <div className="mt-6 space-y-3.5">
              {phones.map((phone) => (
                <a
                  key={phone.label}
                  href={`tel:${phone.value.replace(/\s+/g, "")}`}
                  aria-label={`Call ${phone.value}`}
                  className="group flex items-center gap-4 text-[15px] font-medium text-sage-bright transition-colors hover:text-emerald-300"
                >
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 shadow-[0_0_20px_-6px_rgba(52,211,153,0.7)] transition-colors group-hover:border-emerald-300/60 group-hover:bg-emerald-500/20 group-hover:text-white">
                    <Phone className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className="tabular-nums">{phone.value}</span>
                </a>
              ))}
              {email ? (
                <a
                  href={`mailto:${email}`}
                  aria-label={`Email ${email}`}
                  className="group flex items-center gap-4 text-[15px] font-medium text-sage-bright transition-colors hover:text-emerald-300"
                >
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 shadow-[0_0_20px_-6px_rgba(52,211,153,0.7)] transition-colors group-hover:border-emerald-300/60 group-hover:bg-emerald-500/20 group-hover:text-white">
                    <Mail className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className="break-all">{email}</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="mt-14 flex flex-col gap-3 border-t border-emerald-400/10 bg-[linear-gradient(to_right,transparent,rgba(52,211,153,0.25),transparent)] bg-[length:100%_1px] bg-top bg-no-repeat pt-8 text-xs text-sage-dim sm:flex-row sm:items-center sm:justify-between">
          <p>
            Copyright &copy; {siteConfig.copyrightYear} {siteConfig.organizer}.
            All rights reserved.
          </p>
          <p className="text-sage-dim/90">
            {siteConfig.clubName} · {siteConfig.affiliation}
          </p>
        </div>
      </div>

      {/* Subtle SRKR CSI watermark — reduced, wide, low-opacity, final element */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative select-none overflow-hidden px-2"
      >
        <p className="mx-auto w-full whitespace-nowrap text-center font-display text-[11vw] leading-[0.8] font-bold tracking-[-0.03em] text-emerald-300/[0.06] uppercase sm:text-[9.5vw] lg:text-[8vw]">
          SRKR CSI Club
        </p>
      </div>
    </footer>
  );
}
