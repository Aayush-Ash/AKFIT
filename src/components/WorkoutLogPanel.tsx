import { useEffect, useState, type FormEvent } from 'react';
import { Award, Plus, Trash2 } from 'lucide-react';
import type { SplitExercise } from '../data/fitnessData';
import type {
  DailyVolumePoint,
  ExercisePR,
  LoggedSetEntry,
} from '../hooks/useWorkoutLog';
import { Button } from './ui';

interface WorkoutLogPanelProps {
  splitItems: SplitExercise[];
  entries: LoggedSetEntry[];
  weeklyVolume: DailyVolumePoint[];
  totalWeeklyVolumeKg: number;
  personalRecords: ExercisePR[];
  autoStartRest: boolean;
  onLogSet: (exerciseName: string, weight: number, reps: number, unit: 'kg' | 'lb') => void;
  onRemoveEntry: (id: string) => void;
  onTriggerRestSeconds: (seconds: number) => void;
}

export function WorkoutLogPanel({
  splitItems,
  entries,
  weeklyVolume,
  totalWeeklyVolumeKg,
  personalRecords,
  autoStartRest,
  onLogSet,
  onRemoveEntry,
  onTriggerRestSeconds,
}: WorkoutLogPanelProps) {
  const [selectedExercise, setSelectedExercise] = useState(
    splitItems[0]?.name ?? 'Barbell Bench Press'
  );
  const [weight, setWeight] = useState('60');
  const [reps, setReps] = useState('8');
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');

  useEffect(() => {
    if (
      splitItems.length > 0 &&
      !splitItems.some((item) => item.name === selectedExercise)
    ) {
      setSelectedExercise(splitItems[0].name);
    }
  }, [splitItems, selectedExercise]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = selectedExercise.trim();
    if (!trimmed) return;
    onLogSet(trimmed, parseFloat(weight) || 0, parseInt(reps, 10) || 1, unit);

    if (autoStartRest) {
      const matched = splitItems.find((item) => item.name === trimmed);
      onTriggerRestSeconds(matched?.restSeconds ?? 90);
    }
  };

  const maxDayVolume = Math.max(...weeklyVolume.map((d) => d.volumeKg), 100);

  return (
    <div className="space-y-5">
      {/* Quick Set Logger Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[var(--akf-radius-md)] border border-[var(--akf-border)] bg-[var(--akf-surface-muted)] p-3.5 space-y-3"
      >
        <div>
          <label
            htmlFor="log-exercise"
            className="block text-[11px] font-mono uppercase text-[var(--akf-text-muted)] mb-1"
          >
            Exercise
          </label>
          {splitItems.length > 0 ? (
            <select
              id="log-exercise"
              value={selectedExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] text-xs font-medium text-[var(--akf-text)]"
            >
              {splitItems.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name} ({item.setsReps})
                </option>
              ))}
            </select>
          ) : (
            <input
              id="log-exercise"
              type="text"
              value={selectedExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              placeholder="e.g. Back Squat"
              className="w-full min-h-[42px] px-3 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] text-xs text-[var(--akf-text)]"
            />
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label
              htmlFor="log-weight"
              className="block text-[11px] text-[var(--akf-text-muted)] mb-1"
            >
              Load ({unit})
            </label>
            <input
              id="log-weight"
              type="number"
              min={0}
              max={600}
              step={2.5}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-full min-h-[42px] px-2.5 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] font-mono text-xs text-[var(--akf-text)]"
            />
          </div>
          <div>
            <label
              htmlFor="log-reps"
              className="block text-[11px] text-[var(--akf-text-muted)] mb-1"
            >
              Reps
            </label>
            <input
              id="log-reps"
              type="number"
              min={1}
              max={100}
              value={reps}
              onChange={(e) => setReps(e.target.value)}
              className="w-full min-h-[42px] px-2.5 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] font-mono text-xs text-[var(--akf-text)]"
            />
          </div>
          <div>
            <label
              htmlFor="log-unit"
              className="block text-[11px] text-[var(--akf-text-muted)] mb-1"
            >
              Unit
            </label>
            <select
              id="log-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'kg' | 'lb')}
              className="w-full min-h-[42px] px-2.5 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] font-mono text-xs text-[var(--akf-text)]"
            >
              <option value="kg">kg</option>
              <option value="lb">lb</option>
            </select>
          </div>
        </div>

        <Button type="submit" variant="primary" size="sm" fullWidth>
          <Plus className="w-3.5 h-3.5" />
          <span>
            {autoStartRest ? 'Log Set & Start Rest Timer' : 'Log Completed Set'}
          </span>
        </Button>
      </form>

      {/* 7-Day Weekly Volume Mini Chart */}
      <div className="rounded-[var(--akf-radius-md)] border border-[var(--akf-border)] p-3.5 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--akf-text)]">
            7-Day Volume
          </span>
          <span className="font-mono text-xs font-semibold tabular-nums text-[var(--akf-accent-text)]">
            {totalWeeklyVolumeKg.toLocaleString()} kg
          </span>
        </div>

        <svg
          viewBox="0 0 280 76"
          className="w-full h-auto"
          role="img"
          aria-label={`Weekly training volume chart totaling ${totalWeeklyVolumeKg} kg over 7 days`}
        >
          {weeklyVolume.map((day, idx) => {
            const barH = Math.max(
              day.volumeKg > 0 ? 8 : 3,
              Math.round((day.volumeKg / maxDayVolume) * 48)
            );
            const x = 10 + idx * 38;
            const y = 54 - barH;
            return (
              <g key={day.dateKey}>
                <rect
                  x={x}
                  y={y}
                  width="24"
                  height={barH}
                  rx="4"
                  className={
                    day.volumeKg > 0
                      ? 'fill-[#3F6212] dark:fill-[#B8F500]'
                      : 'fill-slate-200 dark:fill-slate-800'
                  }
                />
                <text
                  x={x + 12}
                  y="70"
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[9.5px]"
                >
                  {day.dayLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Personal Records */}
      {personalRecords.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase text-[var(--akf-accent-text)]">
            <Award className="w-3.5 h-3.5" />
            <span>Personal Records (Est. 1RM)</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {personalRecords.slice(0, 4).map((pr) => (
              <div
                key={pr.exerciseName}
                className="flex items-center justify-between px-3 py-2 rounded-[var(--akf-radius-sm)] bg-[var(--akf-surface-muted)] border border-[var(--akf-border)] text-xs"
              >
                <span className="font-medium text-[var(--akf-text)] truncate pr-2">
                  {pr.exerciseName}
                </span>
                <span className="font-mono tabular-nums text-[var(--akf-text-secondary)] shrink-0">
                  {pr.bestWeight}
                  {pr.unit} × {pr.bestReps} ·{' '}
                  <strong className="text-[var(--akf-accent-text)]">
                    {pr.bestEst1RmKg} kg
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Logged Sets */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-mono uppercase text-[var(--akf-text-muted)]">
          Recent Sets ({entries.length})
        </div>
        {entries.length === 0 ? (
          <p className="text-xs text-[var(--akf-text-muted)] py-3">
            No sets logged yet. Record your first working set above to track weekly volume and PRs locally.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--akf-border)] max-h-48 overflow-y-auto">
            {entries.slice(0, 12).map((entry) => (
              <li
                key={entry.id}
                className="py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[var(--akf-text)] truncate">
                    {entry.exerciseName}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--akf-text-muted)] tabular-nums">
                    {entry.weight}
                    {entry.unit} × {entry.reps} reps · Vol {entry.volumeKg} kg
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveEntry(entry.id)}
                  aria-label={`Delete logged set for ${entry.exerciseName}`}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[var(--akf-text-muted)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
