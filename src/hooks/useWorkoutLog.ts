import { useCallback, useEffect, useMemo, useState } from 'react';

export interface LoggedSetEntry {
  id: string;
  exerciseName: string;
  weight: number;
  unit: 'kg' | 'lb';
  reps: number;
  volumeKg: number;
  est1RmKg: number;
  timestamp: string;
}

export interface ExercisePR {
  exerciseName: string;
  bestEst1RmKg: number;
  bestWeight: number;
  bestReps: number;
  unit: 'kg' | 'lb';
}

export interface DailyVolumePoint {
  dateKey: string;
  dayLabel: string;
  volumeKg: number;
}

const STORAGE_KEY_LOGS = 'akf_workout_logs_v1';

function loadWorkoutLogs(): LoggedSetEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useWorkoutLog() {
  const [entries, setEntries] = useState<LoggedSetEntry[]>(loadWorkoutLogs);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(entries.slice(0, 200)));
    } catch {
      // Ignore storage quota errors
    }
  }, [entries]);

  const logSet = useCallback(
    (exerciseName: string, weight: number, reps: number, unit: 'kg' | 'lb' = 'kg') => {
      const safeWeight = Math.max(0, Number.isFinite(weight) ? weight : 0);
      const safeReps = Math.max(1, Math.min(100, Math.round(reps || 1)));
      const weightKg = unit === 'kg' ? safeWeight : safeWeight * 0.453592;
      const volumeKg = Math.round(weightKg * safeReps);
      const est1RmKg =
        safeReps === 1
          ? Math.round(weightKg)
          : Math.round(weightKg * (1 + safeReps / 30));

      const nextEntry: LoggedSetEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        exerciseName: exerciseName.trim(),
        weight: safeWeight,
        unit,
        reps: safeReps,
        volumeKg,
        est1RmKg,
        timestamp: new Date().toISOString(),
      };

      setEntries((prev) => [nextEntry, ...prev].slice(0, 200));
      return nextEntry;
    },
    []
  );

  const removeEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearLogs = useCallback(() => {
    setEntries([]);
  }, []);

  const weeklyVolume = useMemo<DailyVolumePoint[]>(() => {
    const today = new Date();
    const days: DailyVolumePoint[] = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = d.toISOString().slice(0, 10);
      days.push({
        dateKey: key,
        dayLabel: dayNames[d.getDay()],
        volumeKg: 0,
      });
    }

    const indexByDate = new Map(days.map((d, idx) => [d.dateKey, idx]));
    for (const entry of entries) {
      const key = entry.timestamp.slice(0, 10);
      const idx = indexByDate.get(key);
      if (idx !== undefined) {
        days[idx].volumeKg += entry.volumeKg;
      }
    }

    return days;
  }, [entries]);

  const personalRecords = useMemo<ExercisePR[]>(() => {
    const map = new Map<string, ExercisePR>();
    for (const entry of entries) {
      const key = entry.exerciseName.toLowerCase();
      const existing = map.get(key);
      if (!existing || entry.est1RmKg > existing.bestEst1RmKg) {
        map.set(key, {
          exerciseName: entry.exerciseName,
          bestEst1RmKg: entry.est1RmKg,
          bestWeight: entry.weight,
          bestReps: entry.reps,
          unit: entry.unit,
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.bestEst1RmKg - a.bestEst1RmKg)
      .slice(0, 6);
  }, [entries]);

  const totalWeeklyVolumeKg = useMemo(
    () => weeklyVolume.reduce((acc, d) => acc + d.volumeKg, 0),
    [weeklyVolume]
  );

  return {
    entries,
    weeklyVolume,
    totalWeeklyVolumeKg,
    personalRecords,
    logSet,
    removeEntry,
    clearLogs,
  };
}
