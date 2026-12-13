import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ListChecks } from 'lucide-react';
import type { SplitExercise } from '../data/fitnessData';

interface FloatingSplitButtonProps {
  items: SplitExercise[];
  visible: boolean;
  onOpen: () => void;
}

export function FloatingSplitButton({
  items,
  visible,
  onOpen,
}: FloatingSplitButtonProps) {
  const total = items.length;
  const completed = items.filter((item) => item.done).length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const allDone = total > 0 && completed === total;

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={onOpen}
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          aria-label={
            total > 0
              ? `Open Today's Split (${completed} of ${total} exercises done)`
              : "Open Today's Split"
          }
          className="fixed bottom-[74px] right-4 md:bottom-6 md:right-6 z-40 group flex items-center gap-3 min-h-[48px] pl-3.5 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#11161F]/95 backdrop-blur-md text-slate-900 dark:text-white shadow-lg shadow-slate-950/15 dark:shadow-black/50 hover:border-[#4D7C0F] dark:hover:border-[#B8F500] transition-colors"
        >
          {/* Compact progress ring / icon */}
          <span className="relative w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 inline-flex items-center justify-center shrink-0">
            {allDone ? (
              <CheckCircle2 className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8F500]" />
            ) : (
              <ListChecks className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8F500]" />
            )}
          </span>

          <div className="text-left leading-tight">
            <div className="text-xs font-semibold text-slate-950 dark:text-white whitespace-nowrap">
              Today&apos;s Split
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                {total > 0 ? `${completed}/${total} done` : 'No exercises'}
              </span>
              {total > 0 && (
                <span className="w-12 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden inline-block">
                  <span
                    style={{ width: `${pct}%` }}
                    className="block h-full bg-[#4D7C0F] dark:bg-[#B8F500] transition-all duration-300"
                  />
                </span>
              )}
            </div>
          </div>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
