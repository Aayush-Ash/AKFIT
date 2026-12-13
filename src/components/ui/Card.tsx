import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  accent?: boolean;
  muted?: boolean;
  children: ReactNode;
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-5 sm:p-7',
};

export function Card({
  padding = 'md',
  accent = false,
  muted = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-[var(--akf-radius-lg)] border transition-colors ${
        muted ? 'bg-[var(--akf-surface-muted)]' : 'bg-[var(--akf-surface)]'
      } ${
        accent
          ? 'border-[var(--akf-accent-border)]'
          : 'border-[var(--akf-border)]'
      } ${PADDING_CLASSES[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
