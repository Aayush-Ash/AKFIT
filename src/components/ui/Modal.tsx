import { useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface ModalProps {
  isOpen: boolean;
  onClose?: () => void;
  titleId: string;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  dismissible?: boolean;
  children: ReactNode;
}

export function Modal({
  isOpen,
  onClose,
  titleId,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  dismissible = true,
  children,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useFocusTrap(isOpen, panelRef, dismissible ? onClose : undefined);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={(e) => {
            if (dismissible && onClose && e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`w-full ${maxWidthClass} rounded-[var(--akf-radius-lg)] bg-[var(--akf-surface)] border border-[var(--akf-border)] p-6 shadow-2xl my-auto`}
          >
            {title && (
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--akf-border)]">
                <div>
                  <h2
                    id={titleId}
                    className="font-display text-2xl sm:text-3xl font-bold text-[var(--akf-text)]"
                  >
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="text-xs sm:text-sm text-[var(--akf-text-muted)] mt-1 leading-relaxed">
                      {subtitle}
                    </p>
                  )}
                </div>
                {dismissible && onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close modal"
                    className="w-10 h-10 inline-flex items-center justify-center rounded-[var(--akf-radius-sm)] border border-[var(--akf-border)] text-[var(--akf-text-muted)] hover:text-[var(--akf-text)] transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
