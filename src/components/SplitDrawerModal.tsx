import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Check,
  Cloud,
  Dumbbell,
  ListChecks,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { SplitExercise } from '../data/fitnessData';
import type { TimerPresetKey } from './KineticTimerModal';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useWorkoutLog } from '../hooks/useWorkoutLog';
import { WorkoutLogPanel } from './WorkoutLogPanel';
import { Button, Tabs } from './ui';

interface SplitDrawerModalProps {
  isOpen: boolean;
  items: SplitExercise[];
  isSignedIn: boolean;
  onClose: () => void;
  onToggleDone: (index: number) => void;
  onRemoveItem: (index: number) => void;
  onClearAll: () => void;
  onOpenRestTimer: (preset: TimerPresetKey, autoStartSeconds?: number) => void;
  onRequestSignIn: (reason: string) => void;
  onNotify?: (msg: string) => void;
}

export function SplitDrawerModal({
  isOpen,
  items,
  isSignedIn,
  onClose,
  onToggleDone,
  onRemoveItem,
  onClearAll,
  onOpenRestTimer,
  onRequestSignIn,
  onNotify,
}: SplitDrawerModalProps) {
  const [activeTab, setActiveTab] = useState<'checklist' | 'log'>('checklist');
  const [autoStartRest, setAutoStartRest] = useState(true);
  const asideRef = useRef<HTMLElement>(null);

  useFocusTrap(isOpen, asideRef, onClose);

  const {
    entries,
    weeklyVolume,
    totalWeeklyVolumeKg,
    personalRecords,
    logSet,
    removeEntry,
  } = useWorkoutLog();

  const completedCount = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((completedCount / items.length) * 100) : 0;

  const restToPreset = (seconds: number): TimerPresetKey => {
    if (seconds <= 65) return 'rest60';
    if (seconds <= 105) return 'rest90';
    return 'rest120';
  };

  const handleToggleItemDone = (idx: number) => {
    const target = items[idx];
    const willBeDone = target && !target.done;
    onToggleDone(idx);
    if (willBeDone && autoStartRest && target) {
      onOpenRestTimer(restToPreset(target.restSeconds), target.restSeconds);
    }
  };

  const jumpToSection = (hash: string) => {
    onClose();
    window.setTimeout(() => {
      const target = document.querySelector(hash);
      target?.scrollIntoView({ behavior: 'smooth' });
    }, 120);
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
            ref={asideRef}
            tabIndex={-1}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md h-full bg-[var(--akf-surface)] border-l border-[var(--akf-border)] flex flex-col justify-between p-6 overflow-y-auto"
          >
            <div>
              {/* Header */}
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--akf-border)]">
                <div>
                  <h3
                    id="split-drawer-heading"
                    className="font-display text-3xl font-bold text-[var(--akf-text)]"
                  >
                    Today&apos;s Split
                  </h3>
                  <p className="text-xs text-[var(--akf-text-muted)] mt-1 font-mono tabular-nums">
                    {completedCount} of {items.length} completed ({pct}%)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close split drawer"
                  className="w-11 h-11 inline-flex items-center justify-center rounded-[var(--akf-radius-md)] border border-[var(--akf-border)] text-[var(--akf-text-muted)] hover:text-[var(--akf-text)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Mode Tabs: Checklist vs Workout Log */}
              <div className="mt-4">
                <Tabs
                  options={[
                    { key: 'checklist', label: `Checklist (${items.length})` },
                    { key: 'log', label: `Workout Log (${entries.length})` },
                  ]}
                  value={activeTab}
                  onChange={setActiveTab}
                  ariaLabel="Split drawer views"
                  layoutId="split-drawer-tabs"
                  className="w-full grid-cols-2"
                />
              </div>

              {/* Auto-start Rest Timer Preference */}
              <label className="mt-4 mb-4 flex items-center justify-between gap-3 px-3 py-2.5 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border)] bg-[var(--akf-surface-muted)] cursor-pointer">
                <span className="text-xs text-[var(--akf-text-secondary)]">
                  Auto-start rest timer when marking done
                </span>
                <input
                  type="checkbox"
                  checked={autoStartRest}
                  onChange={(e) => setAutoStartRest(e.target.checked)}
                  className="w-4 h-4 accent-[#3F6212] dark:accent-[#B8F500]"
                />
              </label>

              {activeTab === 'log' ? (
                <WorkoutLogPanel
                  splitItems={items}
                  entries={entries}
                  weeklyVolume={weeklyVolume}
                  totalWeeklyVolumeKg={totalWeeklyVolumeKg}
                  personalRecords={personalRecords}
                  autoStartRest={autoStartRest}
                  onLogSet={(name, w, r, u) => {
                    logSet(name, w, r, u);
                    onNotify?.(`Logged ${name}: ${w}${u} × ${r}`);
                  }}
                  onRemoveEntry={removeEntry}
                  onTriggerRestSeconds={(sec) =>
                    onOpenRestTimer(restToPreset(sec), sec)
                  }
                />
              ) : (
                <>
                  {/* Session Progress Bar */}
                  <div className="mb-5">
                    <div className="h-2 rounded-full bg-[var(--akf-surface-muted)] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[#3F6212] dark:bg-[#B8F500] transition-all duration-300"
                      />
                    </div>
                  </div>

                  {/* Contextual non-blocking sync prompt for guests */}
                  {!isSignedIn && items.length > 0 && (
                    <div className="mb-5 rounded-[var(--akf-radius-md)] border border-[var(--akf-border)] bg-[var(--akf-surface-muted)] p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Cloud className="w-4 h-4 text-[var(--akf-accent-text)] shrink-0 mt-0.5" />
                        <p className="text-xs text-[var(--akf-text-secondary)] leading-relaxed">
                          Saved locally on this device. Sign in to sync across devices.
                        </p>
                      </div>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onRequestSignIn(
                            "Sign in to back up Today's Split and sync across your devices."
                          );
                        }}
                      >
                        Sign in
                      </Button>
                    </div>
                  )}

                  {/* Exercise Checklist or Actionable Empty State */}
                  {items.length === 0 ? (
                    <div className="py-10 px-4 text-center rounded-[var(--akf-radius-lg)] border border-dashed border-[var(--akf-border-strong)] bg-[var(--akf-surface-muted)] space-y-4">
                      <div className="w-12 h-12 rounded-xl mx-auto bg-[var(--akf-surface)] border border-[var(--akf-border)] flex items-center justify-center text-[var(--akf-accent-text)]">
                        <ListChecks className="w-5 h-5" />
                      </div>
                      <div className="space-y-1.5">
                        <p className="font-display text-xl font-bold text-[var(--akf-text)]">
                          No split saved yet
                        </p>
                        <p className="text-xs text-[var(--akf-text-muted)] max-w-xs mx-auto leading-relaxed">
                          Pick individual movements from the Muscle Lab or load a complete ready-to-train Signature Split.
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 pt-1">
                        <Button
                          variant="primary"
                          size="md"
                          fullWidth
                          onClick={() => jumpToSection('#splits')}
                        >
                          <Dumbbell className="w-4 h-4" />
                          <span>Load a Signature Split</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="md"
                          fullWidth
                          onClick={() => jumpToSection('#muscle-lab')}
                        >
                          <Activity className="w-4 h-4 text-[var(--akf-accent-text)]" />
                          <span>Explore Muscle Lab</span>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--akf-border)]">
                      {items.map((item, idx) => (
                        <div
                          key={`${item.id}-${idx}`}
                          className="py-3 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleItemDone(idx)}
                            className="flex items-start gap-3 text-left flex-1 min-w-0 min-h-[44px] py-1 group cursor-pointer"
                          >
                            <span
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                item.done
                                  ? 'bg-[var(--akf-accent)] border-[var(--akf-accent-border)] text-[var(--akf-accent-ink)]'
                                  : 'border-[var(--akf-border-strong)] group-hover:border-[var(--akf-accent-border)]'
                              }`}
                            >
                              {item.done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                            </span>
                            <div className="min-w-0">
                              <div
                                className={`text-sm font-semibold transition-opacity ${
                                  item.done
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-[var(--akf-text)]'
                                }`}
                              >
                                {item.name}
                              </div>
                              <div className="text-xs text-[var(--akf-text-muted)] mt-0.5 font-mono tabular-nums">
                                {item.setsReps} · Rest {item.restSeconds}s
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenRestTimer(
                                  restToPreset(item.restSeconds),
                                  item.restSeconds
                                )
                              }
                              title={`Start ${item.restSeconds}s rest timer`}
                              aria-label={`Start ${item.restSeconds} second rest timer for ${item.name}`}
                              className="w-11 h-11 inline-flex items-center justify-center rounded-[var(--akf-radius-sm)] text-[var(--akf-text-muted)] hover:text-[var(--akf-accent-text)] hover:bg-[var(--akf-surface-muted)] transition-colors cursor-pointer"
                            >
                              <Timer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(idx)}
                              aria-label={`Remove ${item.name}`}
                              className="w-11 h-11 inline-flex items-center justify-center rounded-[var(--akf-radius-sm)] text-[var(--akf-text-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[var(--akf-surface-muted)] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer Actions */}
            <div className="pt-5 mt-6 border-t border-[var(--akf-border)] flex items-center gap-2.5">
              <Button
                variant="secondary"
                size="md"
                fullWidth
                disabled={items.length === 0}
                onClick={onClearAll}
              >
                Clear Split
              </Button>
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => onOpenRestTimer('rest90')}
              >
                Open Rest Timer
              </Button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
