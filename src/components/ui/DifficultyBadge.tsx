import type { DifficultyLevel } from '@/types';

const BADGE_STYLES: Record<DifficultyLevel, string> = {
  Beginner:
    'border-emerald-400/30 bg-emerald-500/12 text-emerald-300',
  Intermediate:
    'border-teal-400/30 bg-teal-500/12 text-teal-200',
  Advanced:
    'border-amber-400/30 bg-amber-500/12 text-amber-200',
};

interface DifficultyBadgeProps {
  level: DifficultyLevel;
  className?: string;
}

export function DifficultyBadge({ level, className = '' }: DifficultyBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.14em] uppercase ${BADGE_STYLES[level]} ${className}`}
    >
      {level}
    </span>
  );
}
