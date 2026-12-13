import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ANSWERS,
  estimateOneRepMax,
  evaluateAssessment,
  type AssessmentAnswers,
} from '../assessmentScoring';

describe('assessmentScoring', () => {
  it('calculates Epley estimated 1RM accurately', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(100, 10)).toBeCloseTo(133.33, 1);
    expect(estimateOneRepMax(0, 8)).toBe(0);
    expect(estimateOneRepMax(80, 0)).toBe(0);
  });

  it('places a brand-new trainee in Foundation Phase with full-body split', () => {
    const neverAnswers: AssessmentAnswers = {
      ...DEFAULT_ANSWERS,
      experience: 'never',
      pushups: 8,
      bodyweightSquats: 20,
      plankSeconds: 45,
      pullups: 0,
      daysPerWeek: 3,
      goal: 'hypertrophy',
    };

    const profile = evaluateAssessment(neverAnswers);
    expect(profile.tierTitle).toBe('Foundation Phase');
    expect(profile.startingRpe).toBe(6.5);
    expect(profile.recommendedSplitId).toBe('athletic-conditioning');
    expect(profile.liftSummaries).toHaveLength(0);
    expect(profile.matrixValues).toHaveLength(6);
    for (const val of profile.matrixValues) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(100);
    }
  });

  it('scores an experienced 6-day hypertrophy lifter into Advanced Performance with PPL split', () => {
    const advancedAnswers: AssessmentAnswers = {
      ...DEFAULT_ANSWERS,
      experience: 'advanced',
      sex: 'male',
      unit: 'metric',
      weight: 80,
      daysPerWeek: 6,
      goal: 'hypertrophy',
      pullups: 16,
      bench: { weight: 105, reps: 5, skipped: false },
      squat: { weight: 140, reps: 5, skipped: false },
      deadlift: { weight: 175, reps: 5, skipped: false },
      overheadPress: { weight: 65, reps: 5, skipped: false },
      cardioLevel: 3,
      mobilityLevel: 3,
      powerLevel: 4,
      sleepHours: 'optimal',
    };

    const profile = evaluateAssessment(advancedAnswers);
    expect(profile.tierTitle).toBe('Advanced Performance');
    expect(profile.recommendedSplitId).toBe('ppl-push');
    expect(profile.liftSummaries).toHaveLength(4);
    expect(profile.overallScore).toBeGreaterThanOrEqual(75);
    expect(profile.strongestAxis.score).toBeGreaterThanOrEqual(profile.weakestAxis.score);
  });

  it('handles skipped gym lifts gracefully without producing NaN', () => {
    const skippedAnswers: AssessmentAnswers = {
      ...DEFAULT_ANSWERS,
      experience: 'intermediate',
      bench: { weight: 0, reps: 0, skipped: true },
      squat: { weight: 90, reps: 6, skipped: false },
      deadlift: { weight: 0, reps: 0, skipped: true },
      overheadPress: { weight: 40, reps: 8, skipped: false },
    };

    const profile = evaluateAssessment(skippedAnswers);
    expect(profile.liftSummaries).toHaveLength(2);
    expect(Number.isFinite(profile.overallScore)).toBe(true);
    for (const val of profile.matrixValues) {
      expect(Number.isFinite(val)).toBe(true);
      expect(val).toBeGreaterThan(0);
    }
  });

  it('converts imperial lift inputs cleanly to metric 1RM summaries', () => {
    const imperialAnswers: AssessmentAnswers = {
      ...DEFAULT_ANSWERS,
      experience: 'intermediate',
      unit: 'imperial',
      weight: 176, // ~80 kg
      height: 70,
      bench: { weight: 185, reps: 5, skipped: false },
      squat: { weight: 245, reps: 5, skipped: false },
      deadlift: { weight: 315, reps: 5, skipped: false },
      overheadPress: { weight: 115, reps: 5, skipped: false },
    };

    const profile = evaluateAssessment(imperialAnswers);
    const benchSummary = profile.liftSummaries.find((s) => s.label === 'Bench Press');
    expect(benchSummary).toBeDefined();
    // 185 lb * 0.453592 * (1 + 5/30) ≈ 97.9 kg
    expect(benchSummary!.est1RmKg).toBeGreaterThanOrEqual(95);
    expect(benchSummary!.est1RmKg).toBeLessThanOrEqual(101);
  });
});
