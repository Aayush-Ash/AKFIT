import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  mono?: boolean;
}

export function Input({
  id,
  label,
  hint,
  mono = false,
  className = '',
  ...rest
}: InputProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[var(--akf-text-secondary)]"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full min-h-[44px] px-3.5 py-2 rounded-[var(--akf-radius-md)] border border-[var(--akf-border-strong)] bg-[var(--akf-bg)] text-sm text-[var(--akf-text)] placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:border-[var(--akf-accent-border)] focus:outline-none ${
          mono ? 'font-mono tabular-nums' : ''
        } ${className}`}
        {...rest}
      />
      {hint && (
        <p className="text-[11px] text-[var(--akf-text-muted)]">{hint}</p>
      )}
    </div>
  );
}
