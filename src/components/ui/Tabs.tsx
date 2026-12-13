import { motion } from 'motion/react';

export interface TabOption<T extends string> {
  key: T;
  label: string;
}

interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  layoutId: string;
  className?: string;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  layoutId,
  className = '',
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-grid gap-1 p-1 rounded-[var(--akf-radius-md)] bg-[var(--akf-surface-muted)] border border-[var(--akf-border)] ${className}`}
    >
      {options.map((tab) => {
        const isSelected = tab.key === value;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(tab.key)}
            className={`relative min-h-[40px] px-3 py-2 text-xs rounded-[var(--akf-radius-sm)] transition-colors whitespace-nowrap cursor-pointer ${
              isSelected
                ? 'text-[var(--akf-accent-ink)] font-semibold'
                : 'text-[var(--akf-text-muted)] hover:text-[var(--akf-text)] font-medium'
            }`}
          >
            {isSelected && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-0 rounded-[var(--akf-radius-sm)] bg-[var(--akf-accent)] shadow-xs"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
