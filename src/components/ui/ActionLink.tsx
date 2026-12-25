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
        className={`group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full bg-emerald-500 px-7 py-3.5 text-sm font-semibold tracking-wide text-emerald-950 shadow-[0_0_32px_-6px_rgba(16,185,129,0.65)] transition-all duration-300 hover:bg-emerald-400 hover:shadow-[0_0_42px_-4px_rgba(52,211,153,0.8)] active:scale-[0.98] ${className}`}
      >
        <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
        <span className="relative">{label}</span>
        <ArrowRight
          className="relative h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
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
          className="h-4 w-4 text-emerald-400 transition-transform duration-300 group-hover:translate-x-1"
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
        className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
        aria-hidden="true"
      />
    </Link>
  );
}
