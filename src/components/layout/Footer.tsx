import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { NAV_ITEMS, siteConfig } from '@/config/site';
import { ROUTES } from '@/constants/routes';
import { SocialIcon } from '@/components/ui/SocialIcon';

export function Footer() {
  return (
    <footer className="relative mt-auto border-t border-emerald-400/15 bg-[#020806]">
      {/* Subtle emerald horizon light */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/55 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-0 left-1/2 h-40 w-[42rem] max-w-full -translate-x-1/2 rounded-full bg-emerald-500/6 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          {/* Column 1: Branding & Description */}
          <div className="sm:col-span-2 lg:col-span-4">
            <Link
              to={ROUTES.HOME}
              className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-[0.06em]"
            >
              <span className="text-sage-bright">{siteConfig.brandPrefix}</span>
              <span className="text-emerald-400">{siteConfig.brandHighlight}</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-sage-muted">
              {siteConfig.description}
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-950/35 px-3.5 py-1.5 font-mono text-[11px] tracking-wide text-emerald-300/90">
              {siteConfig.affiliation}
            </p>

            {/* Social Links (placeholders) */}
            <div className="mt-6 flex items-center gap-2.5">
              {siteConfig.socials.map((social) => (
                <a
                  key={social.id}
                  href={social.href}
                  aria-label={social.label}
                  title={social.label}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/15 bg-emerald-950/30 text-sage-muted transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-emerald-300"
                >
                  <SocialIcon id={social.id} className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Column 2: Explore */}
          <div className="lg:col-span-2">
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
                      className="h-3.5 w-3.5 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact Information (placeholders) */}
          <div className="lg:col-span-3">
            <h3 className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
              Contact
            </h3>
            <ul className="mt-5 space-y-4 text-sm">
              <li>
                <a
                  href={`mailto:${siteConfig.contact.email}`}
                  className="group flex items-start gap-3 text-sage-muted transition-colors duration-200 hover:text-emerald-300"
                >
                  <Mail
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400/80 transition-colors group-hover:text-emerald-300"
                    aria-hidden="true"
                  />
                  <span className="break-all">
                    {siteConfig.contact.email}
                    <span className="block font-mono text-[10px] tracking-wider text-sage-dim uppercase">
                      Placeholder email
                    </span>
                  </span>
                </a>
              </li>
              {siteConfig.contact.phones.map((phone) => (
                <li key={phone.label}>
                  <a
                    href={`tel:${phone.value.replace(/\s+/g, '')}`}
                    className="group flex items-start gap-3 text-sage-muted transition-colors duration-200 hover:text-emerald-300"
                  >
                    <Phone
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400/80 transition-colors group-hover:text-emerald-300"
                      aria-hidden="true"
                    />
                    <span>
                      {phone.value}
                      <span className="block font-mono text-[10px] tracking-wider text-sage-dim uppercase">
                        {phone.label} (Placeholder)
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Venue & Event */}
          <div className="sm:col-span-2 lg:col-span-3">
            <h3 className="font-mono text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
              {siteConfig.name}
            </h3>
            <div className="mt-5 space-y-4 text-sm text-sage-muted">
              <p className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400/80"
                  aria-hidden="true"
                />
                <span>{siteConfig.contact.location}</span>
              </p>
              <Link
                to={ROUTES.REGISTER}
                className="group inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-all duration-300 hover:border-emerald-400/60 hover:bg-emerald-500/20 hover:text-white"
              >
                <span>Register for {siteConfig.name}</span>
                <ArrowUpRight
                  className="h-4 w-4 text-emerald-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="mt-14 flex flex-col gap-3 border-t border-emerald-400/10 pt-8 text-xs text-sage-dim sm:flex-row sm:items-center sm:justify-between">
          <p>
            Copyright &copy; {siteConfig.copyrightYear} {siteConfig.organizer}.
            All rights reserved.
          </p>
          <p className="text-sage-dim/90">{siteConfig.affiliation}</p>
        </div>
      </div>
    </footer>
  );
}
