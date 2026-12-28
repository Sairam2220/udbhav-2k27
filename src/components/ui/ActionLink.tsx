import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface ActionLinkProps {
  to: string;
  label: string;
  variant?: 'inline' | 'primary' | 'outline';
  className?: string;
}

export function ActionLink({
  to,
  label,
  variant = 'inline',
  className = '',
}: ActionLinkProps) {
  if (variant === 'primary') {
    return (
      <Link
        to={to}
        className={`cta-energy group relative inline-flex items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-7 py-3.5 text-sm font-bold tracking-wide text-emerald-950 uppercase shadow-[0_0_32px_-6px_rgba(16,185,129,0.75)] ring-1 ring-emerald-200/60 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_46px_-4px_rgba(52,211,153,0.95)] active:translate-y-0 active:scale-[0.97] ${className}`}
      >
        <span className="relative">{label}</span>
        <ArrowRight
          className="relative h-6 w-6 transition-transform duration-300 group-hover:translate-x-1"
          aria-hidden="true"
        />
      </Link>
    );
  }

  if (variant === 'outline') {
    return (
      <Link
        to={to}
        className={`group inline-flex items-center justify-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/35 px-6 py-3 text-sm font-medium text-emerald-200 backdrop-blur-sm transition-all duration-300 hover:border-emerald-400/65 hover:bg-emerald-900/45 hover:text-white ${className}`}
      >
        <span>{label}</span>
        <ArrowRight
          className="h-6 w-6 text-emerald-400 transition-transform duration-300 group-hover:translate-x-1"
          aria-hidden="true"
        />
      </Link>
    );
  }

  return (
    <Link
      to={to}
      className={`group inline-flex items-center gap-2 text-sm font-medium text-emerald-300 transition-colors duration-200 hover:text-emerald-200 ${className}`}
    >
      <span className="relative after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-emerald-300 after:transition-transform after:duration-300 group-hover:after:scale-x-100">
        {label}
      </span>
      <ArrowRight
        className="h-6 w-6 transition-transform duration-300 group-hover:translate-x-1"
        aria-hidden="true"
      />
    </Link>
  );
}
