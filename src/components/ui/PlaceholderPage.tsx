import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

interface PlaceholderPageProps {
  eyebrow: string;
  title: string;
  description: string;
}

export function PlaceholderPage({
  eyebrow,
  title,
  description,
}: PlaceholderPageProps) {
  return (
    <section className="relative flex flex-1 items-center overflow-hidden py-28 sm:py-36">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_35%,rgba(16,185,129,0.12),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="relative mx-auto w-full max-w-4xl px-5 sm:px-8">
        <div className="surface-card rounded-3xl p-8 sm:p-12">
          <p className="font-mono text-xs font-medium tracking-[0.22em] text-emerald-400 uppercase">
            {eyebrow}
          </p>
          <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-sage-bright sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-sage-muted">
            {description}
          </p>
          <div className="mt-8">
            <Link
              to={ROUTES.HOME}
              className="group inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/40 px-5 py-2.5 text-sm font-medium text-emerald-200 transition-all duration-300 hover:border-emerald-400/65 hover:bg-emerald-900/45 hover:text-white"
            >
              <ArrowLeft
                className="h-5 w-5 transition-transform duration-300 group-hover:-translate-x-1"
                aria-hidden="true"
              />
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
