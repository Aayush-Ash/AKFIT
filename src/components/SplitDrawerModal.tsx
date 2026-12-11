import { AnimatePresence, motion } from 'motion/react';
import { Check, Timer, Trash2, X } from 'lucide-react';
import type { SplitExercise } from '../data/fitnessData';
import type { TimerPresetKey } from './KineticTimerModal';

interface SplitDrawerModalProps {
  isOpen: boolean;
  items: SplitExercise[];
  onClose: () => void;
  onToggleDone: (index: number) => void;
  onRemoveItem: (index: number) => void;
  onClearAll: () => void;
  onOpenRestTimer: (preset: TimerPresetKey) => void;
}

export function SplitDrawerModal({
  isOpen,
  items,
  onClose,
  onToggleDone,
  onRemoveItem,
  onClearAll,
  onOpenRestTimer,
}: SplitDrawerModalProps) {
  const completedCount = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((completedCount / items.length) * 100) : 0;

  const restToPreset = (seconds: number): TimerPresetKey => {
    if (seconds <= 65) return 'rest60';
    if (seconds <= 105) return 'rest90';
    return 'rest120';
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="split-drawer-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md h-full bg-white dark:bg-[#11161F] border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between p-6 overflow-y-auto"
          >
            <div>
              {/* Header */}
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3
                    id="split-drawer-heading"
                    className="font-display text-3xl font-bold text-slate-900 dark:text-white"
                  >
                    Today&apos;s Split
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                    {completedCount} of {items.length} completed ({pct}%)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close split drawer"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Session Progress Bar */}
              <div className="my-5">
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full bg-[#65A30D] dark:bg-[#B8F500] transition-all duration-300"
                  />
                </div>
              </div>

              {/* Exercise Checklist */}
              {items.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Your split is empty
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                    Add movements directly from the Anatomical Muscle Lab or load one of the three Signature Splits below.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {items.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className="py-3.5 flex items-start justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleDone(idx)}
                        className="flex items-start gap-3 text-left flex-1 min-w-0 group"
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            item.done
                              ? 'bg-[#B8F500] border-[#B8F500] text-slate-950'
                              : 'border-slate-300 dark:border-slate-600 group-hover:border-[#4D7C0F] dark:group-hover:border-[#B8F500]'
                          }`}
                        >
                          {item.done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-semibold transition-opacity ${
                              item.done
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                            {item.setsReps} · Rest {item.restSeconds}s
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenRestTimer(restToPreset(item.restSeconds))}
                          title={`Start ${item.restSeconds}s rest timer`}
                          aria-label={`Start ${item.restSeconds} second rest timer for ${item.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#4D7C0F] dark:hover:text-[#B8F500] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Timer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(idx)}
                          aria-label={`Remove ${item.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="pt-5 mt-6 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClearAll}
                disabled={items.length === 0}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:border-slate-400 disabled:opacity-40 transition-colors"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => onOpenRestTimer('rest90')}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 text-sm font-semibold transition-colors"
              >
                Open Rest Timer
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
