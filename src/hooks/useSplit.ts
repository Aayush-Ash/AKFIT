import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ExerciseItem,
  SignatureSplit,
  SplitExercise,
} from '../data/fitnessData';

export const STORAGE_KEY_SPLIT = 'akf_saved_split_v1';

export function loadLocalSplit(): SplitExercise[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SPLIT);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function mergeSplitsUnique(
  primary: SplitExercise[],
  secondary: SplitExercise[]
): SplitExercise[] {
  const seen = new Set<string>();
  const combined: SplitExercise[] = [];
  for (const item of [...primary, ...secondary]) {
    const key = item.name.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
    // Enforce Firestore schema cap of 25 items per saved split
    if (combined.length >= 25) break;
  }
  return combined;
}

export function useSplit(onNotify: (msg: string) => void) {
  const [savedSplit, setSavedSplit] = useState<SplitExercise[]>(loadLocalSplit);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SPLIT, JSON.stringify(savedSplit));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedSplit]);

  const toggleExercise = useCallback(
    (exercise: ExerciseItem) => {
      setSavedSplit((prev) => {
        const exists = prev.some((item) => item.name === exercise.name);
        if (exists) {
          onNotify(`Removed ${exercise.name} from split`);
          return prev.filter((item) => item.name !== exercise.name);
        }
        if (prev.length >= 25) {
          onNotify('Split limit reached (25 exercises max)');
          return prev;
        }
        onNotify(`Added ${exercise.name} to Today's Split`);
        return [
          ...prev,
          {
            id: exercise.id,
            name: exercise.name,
            setsReps: exercise.setsReps,
            cue: exercise.cue,
            restSeconds: exercise.restSeconds,
            done: false,
          },
        ];
      });
    },
    [onNotify]
  );

  const loadPresetSplit = useCallback(
    (split: SignatureSplit) => {
      setSavedSplit(split.exercises.map((ex) => ({ ...ex, done: false })));
      onNotify(`Loaded ${split.title} into Today's Split`);
    },
    [onNotify]
  );

  const toggleSplitDone = useCallback((index: number) => {
    setSavedSplit((prev) =>
      prev.map((item, i) => (i === index ? { ...item, done: !item.done } : item))
    );
  }, []);

  const removeSplitItem = useCallback((index: number) => {
    setSavedSplit((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearSplit = useCallback(() => {
    setSavedSplit([]);
    onNotify("Cleared Today's Split");
  }, [onNotify]);

  const completedCount = useMemo(
    () => savedSplit.filter((item) => item.done).length,
    [savedSplit]
  );

  return {
    savedSplit,
    setSavedSplit,
    completedCount,
    toggleExercise,
    loadPresetSplit,
    toggleSplitDone,
    removeSplitItem,
    clearSplit,
  };
}
