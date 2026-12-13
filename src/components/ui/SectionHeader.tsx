import type { ReactNode } from 'react';

interface SectionHeaderProps {
  kicker: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
  className?: string;
}

export function SectionHeader({
  kicker,
  title,
  subtitle,
  action,
  className = 'mb-10',
}: SectionHeaderProps) {
  return (
    <div
      className={`flex flex-col md:flex-row md:items-end justify-between gap-6 ${className}`}
    >
      <div className="max-w-2xl">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--akf-accent-text)] mb-2">
          {kicker}
        </p>
        <h2 className="font-display text-[length:var(--akf-type-h2)] font-bold leading-[1.04] tracking-tight text-[var(--akf-text)] text-balance">
          {title}
        </h2>
        <p className="mt-2.5 text-sm sm:text-base text-[var(--akf-text-muted)] leading-relaxed">
          {subtitle}
        </p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
