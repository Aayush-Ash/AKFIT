import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { motion } from 'motion/react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--akf-accent)] hover:bg-[var(--akf-accent-hover)] text-[var(--akf-accent-ink)] border border-[#4D7C0F]/30 dark:border-transparent font-semibold shadow-xs',
  secondary:
    'bg-[var(--akf-surface)] hover:border-[var(--akf-accent-border)] text-[var(--akf-text)] border border-[var(--akf-border-strong)] font-medium',
  ghost:
    'bg-transparent hover:bg-slate-200/60 dark:hover:bg-slate-800/70 text-[var(--akf-text-secondary)] border border-transparent font-medium',
  danger:
    'bg-transparent hover:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/35 font-medium',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] px-3.5 py-2 text-xs rounded-[var(--akf-radius-sm)]',
  md: 'min-h-[44px] px-4 py-2.5 text-sm rounded-[var(--akf-radius-md)]',
  lg: 'min-h-[48px] px-5 py-3 text-sm rounded-[var(--akf-radius-md)]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.12 }}
      className={`inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-45 disabled:pointer-events-none cursor-pointer ${
        VARIANT_CLASSES[variant]
      } ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}
