import type { MuscleKey, RadarModeKey } from '../data/fitnessData';

export type ExperienceLevel = 'never' | 'beginner' | 'intermediate' | 'advanced';
export type AssessmentSex = 'male' | 'female';
export type AssessmentUnit = 'metric' | 'imperial';
export type AssessmentGoal = 'hypertrophy' | 'strength' | 'conditioning' | 'athletic';
export type SleepTier = 'short' | 'baseline' | 'optimal';

export interface LiftInput {
  weight: number; // in user's chosen unit (kg or lb)
  reps: number;
  skipped?: boolean;
}

export interface AssessmentAnswers {
  experience: ExperienceLevel;
  sex: AssessmentSex;
  unit: AssessmentUnit;
  age: number;
  weight: number; // in chosen unit
  height: number; // in chosen unit
  goal: AssessmentGoal;
  daysPerWeek: 3 | 4 | 6;

  // Bodyweight benchmarks (used when experience === 'never' or fallback)
  pushups: number;
  bodyweightSquats: number;
  plankSeconds: number;
  pullups: number; // strict pull-ups (0..25)

  // Gym lift benchmarks (used when experience !== 'never')
  bench: LiftInput;
  squat: LiftInput;
  deadlift: LiftInput;
  overheadPress: LiftInput;

  // Conditioning, mobility, explosiveness & recovery (1..4 scale)
  cardioLevel: 1 | 2 | 3 | 4;
  mobilityLevel: 1 | 2 | 3 | 4;
  powerLevel: 1 | 2 | 3 | 4;
  sleepHours: SleepTier;
}

export interface LiftBenchmarkSummary {
  label: string;
  est1RmKg: number;
  bwRatio: number;
  score: number;
}

export interface AssessmentProfile {
  completedAt: string;
  answers: AssessmentAnswers;
  /** 6-axis scores matching RADAR_AXES: Strength, Hypertrophy, Power, Endurance, Mobility, Recovery */
  matrixValues: [number, number, number, number, number, number];
  overallScore: number;
  tierTitle: string;
  tierSubtitle: string;
  startingRpe: number;
  recommendedSplitId: 'ppl-push' | 'upper-power' | 'athletic-conditioning';
  recommendedSplitReason: string;
  recommendedMode: RadarModeKey;
  priorityMuscles: MuscleKey[];
  strongestAxis: { label: string; score: number };
  weakestAxis: { label: string; score: number };
  liftSummaries: LiftBenchmarkSummary[];
  startingRoadmap: string[];
}

export const DEFAULT_ANSWERS: AssessmentAnswers = {
  experience: 'beginner',
  sex: 'male',
  unit: 'metric',
  age: 24,
  weight: 74,
  height: 176,
  goal: 'hypertrophy',
  daysPerWeek: 4,

  pushups: 14,
  bodyweightSquats: 28,
  plankSeconds: 60,
  pullups: 3,

  bench: { weight: 50, reps: 8, skipped: false },
  squat: { weight: 65, reps: 8, skipped: false },
  deadlift: { weight: 80, reps: 6, skipped: false },
  overheadPress: { weight: 32.5, reps: 8, skipped: false },

  cardioLevel: 2,
  mobilityLevel: 2,
  powerLevel: 2,
  sleepHours: 'baseline',
};

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

/** Epley formula for estimated 1RM */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 20) / 30);
}

/**
 * Converts a lift's bodyweight ratio into a 15..98 score calibrated by biological sex.
 * Benchmark "elite/strong" ratios (male / female):
 * - Bench: 1.50 / 1.00
 * - Squat: 1.95 / 1.45
 * - Deadlift: 2.35 / 1.75
 * - OHP: 0.95 / 0.65
 */
function scoreLiftRatio(
  bwRatio: number,
  maleRef: number,
  femaleRef: number,
  sex: AssessmentSex
): number {
  const ref = sex === 'male' ? maleRef : femaleRef;
  const pct = (bwRatio / ref) * 90;
  return Math.round(clamp(16 + pct, 16, 98));
}

export function evaluateAssessment(answers: AssessmentAnswers): AssessmentProfile {
  const weightKg = Math.max(
    35,
    answers.unit === 'metric' ? answers.weight : answers.weight * 0.453592
  );
  const toKg = (w: number) => (answers.unit === 'metric' ? w : w * 0.453592);

  const sexPullupRef = answers.sex === 'male' ? 14 : 8;
  const sexPushupRef = answers.sex === 'male' ? 35 : 22;

  const liftSummaries: LiftBenchmarkSummary[] = [];

  let upperPushScore = 0;
  let lowerPushScore = 0;
  let posteriorScore = 0;
  let upperPullScore = 0;
  let strengthScore = 0;

  // Pull-ups score (applies to both paths)
  upperPullScore = Math.round(
    clamp(18 + (answers.pullups / sexPullupRef) * 76, 18, 97)
  );

  if (answers.experience === 'never') {
    upperPushScore = Math.round(
      clamp(16 + (answers.pushups / sexPushupRef) * 72, 16, 88)
    );
    lowerPushScore = Math.round(
      clamp(18 + (answers.bodyweightSquats / 45) * 70, 18, 88)
    );
    const coreScore = Math.round(
      clamp(18 + (answers.plankSeconds / 150) * 74, 18, 92)
    );
    posteriorScore = Math.round((lowerPushScore + coreScore) / 2);

    strengthScore = Math.round(
      clamp(
        upperPushScore * 0.28 +
          lowerPushScore * 0.3 +
          upperPullScore * 0.24 +
          coreScore * 0.18,
        20,
        74
      )
    );
  } else {
    const benchKg = answers.bench.skipped
      ? 0
      : estimateOneRepMax(toKg(answers.bench.weight), answers.bench.reps);
    const squatKg = answers.squat.skipped
      ? 0
      : estimateOneRepMax(toKg(answers.squat.weight), answers.squat.reps);
    const deadliftKg = answers.deadlift.skipped
      ? 0
      : estimateOneRepMax(toKg(answers.deadlift.weight), answers.deadlift.reps);
    const ohpKg = answers.overheadPress.skipped
      ? 0
      : estimateOneRepMax(
          toKg(answers.overheadPress.weight),
          answers.overheadPress.reps
        );

    const benchRatio = benchKg / weightKg;
    const squatRatio = squatKg / weightKg;
    const deadliftRatio = deadliftKg / weightKg;
    const ohpRatio = ohpKg / weightKg;

    const benchScore = answers.bench.skipped
      ? Math.round(clamp(18 + (answers.pushups / sexPushupRef) * 65, 18, 80))
      : scoreLiftRatio(benchRatio, 1.45, 0.95, answers.sex);
    const squatScore = answers.squat.skipped
      ? Math.round(clamp(20 + (answers.bodyweightSquats / 45) * 60, 20, 78))
      : scoreLiftRatio(squatRatio, 1.9, 1.4, answers.sex);
    const deadliftScore = answers.deadlift.skipped
      ? Math.round(squatScore * 0.95)
      : scoreLiftRatio(deadliftRatio, 2.3, 1.7, answers.sex);
    const ohpScore = answers.overheadPress.skipped
      ? Math.round(benchScore * 0.92)
      : scoreLiftRatio(ohpRatio, 0.95, 0.65, answers.sex);

    if (!answers.bench.skipped && benchKg > 0) {
      liftSummaries.push({
        label: 'Bench Press',
        est1RmKg: Math.round(benchKg),
        bwRatio: Number(benchRatio.toFixed(2)),
        score: benchScore,
      });
    }
    if (!answers.squat.skipped && squatKg > 0) {
      liftSummaries.push({
        label: 'Back Squat',
        est1RmKg: Math.round(squatKg),
        bwRatio: Number(squatRatio.toFixed(2)),
        score: squatScore,
      });
    }
    if (!answers.deadlift.skipped && deadliftKg > 0) {
      liftSummaries.push({
        label: 'Deadlift',
        est1RmKg: Math.round(deadliftKg),
        bwRatio: Number(deadliftRatio.toFixed(2)),
        score: deadliftScore,
      });
    }
    if (!answers.overheadPress.skipped && ohpKg > 0) {
      liftSummaries.push({
        label: 'Overhead Press',
        est1RmKg: Math.round(ohpKg),
        bwRatio: Number(ohpRatio.toFixed(2)),
        score: ohpScore,
      });
    }

    upperPushScore = Math.round(benchScore * 0.65 + ohpScore * 0.35);
    lowerPushScore = squatScore;
    posteriorScore = deadliftScore;

    strengthScore = Math.round(
      clamp(
        upperPushScore * 0.25 +
          lowerPushScore * 0.28 +
          posteriorScore * 0.27 +
          upperPullScore * 0.2,
        22,
        98
      )
    );
  }

  // Hypertrophy capacity blends strength foundation + training age + work volume readiness
  const expBonus =
    answers.experience === 'never'
      ? 24
      : answers.experience === 'beginner'
        ? 44
        : answers.experience === 'intermediate'
          ? 68
          : 86;
  const hypertrophyScore = Math.round(
    clamp(strengthScore * 0.52 + expBonus * 0.48, 22, 97)
  );

  // Power blends explosive self-check + lower-body force output
  const powerBase = [28, 52, 74, 92][answers.powerLevel - 1];
  const powerScore = Math.round(
    clamp(powerBase * 0.62 + lowerPushScore * 0.38, 22, 97)
  );

  // Endurance from conditioning level + rep stamina
  const cardioBase = [28, 52, 74, 92][answers.cardioLevel - 1];
  const staminaBonus = answers.experience === 'never' ? (answers.bodyweightSquats / 50) * 14 : 6;
  const enduranceScore = Math.round(clamp(cardioBase + staminaBonus - 4, 22, 96));

  // Mobility directly from movement depth & overhead check
  const mobilityScore = [32, 54, 76, 93][answers.mobilityLevel - 1];

  // Recovery from sleep quality & sustainable frequency
  const sleepBase =
    answers.sleepHours === 'short' ? 42 : answers.sleepHours === 'baseline' ? 74 : 92;
  const ageAdjust = answers.age > 40 ? -5 : answers.age < 26 ? 3 : 0;
  const recoveryScore = Math.round(clamp(sleepBase + ageAdjust, 32, 96));

  const matrixValues: [number, number, number, number, number, number] = [
    strengthScore,
    hypertrophyScore,
    powerScore,
    enduranceScore,
    mobilityScore,
    recoveryScore,
  ];

  const axisLabels = [
    'Strength',
    'Hypertrophy',
    'Power',
    'Endurance',
    'Mobility',
    'Recovery',
  ];

  const indexed = matrixValues.map((score, i) => ({ label: axisLabels[i], score }));
  const sorted = [...indexed].sort((a, b) => a.score - b.score);
  const weakestAxis = sorted[0];
  const strongestAxis = sorted[sorted.length - 1];

  const overallScore = Math.round(
    matrixValues.reduce((acc, v) => acc + v, 0) / matrixValues.length
  );

  // Determine Starting Tier
  let tierTitle = 'Foundation Phase';
  let tierSubtitle = 'Build movement patterns, joint control, and repeatable weekly habits.';
  let startingRpe = 6.5;

  if (answers.experience === 'never' || strengthScore < 40) {
    tierTitle = 'Foundation Phase';
    tierSubtitle =
      'Start with full-body technique mastery, controlled tempo, and 2–3 reps in reserve.';
    startingRpe = 6.5;
  } else if (answers.experience === 'beginner' || strengthScore < 58) {
    tierTitle = 'Novice Progression';
    tierSubtitle =
      'Linear progression on core compound patterns will drive rapid strength and size gains.';
    startingRpe = 7.5;
  } else if (answers.experience === 'intermediate' || strengthScore < 78) {
    tierTitle = 'Intermediate Builder';
    tierSubtitle =
      'Balance heavy mechanical tension with managed fatigue across upper and lower blocks.';
    startingRpe = 8.0;
  } else {
    tierTitle = 'Advanced Performance';
    tierSubtitle =
      'Targeted hypertrophy volume, strict recovery tracking, and periodized peak loading.';
    startingRpe = 8.5;
  }

  // Determine Priority Focus Muscles from imbalances
  const priorityMuscles: MuscleKey[] = [];
  if (answers.experience === 'never') {
    priorityMuscles.push('core', 'quads', 'back');
  } else {
    const regions: { key: MuscleKey; score: number }[] = [
      { key: 'chest', score: upperPushScore },
      { key: 'back', score: upperPullScore },
      { key: 'quads', score: lowerPushScore },
      { key: 'hamstrings', score: posteriorScore },
    ];
    regions.sort((a, b) => a.score - b.score);
    priorityMuscles.push(regions[0].key, regions[1].key);
    if (mobilityScore < 60) {
      priorityMuscles.push('core');
    } else {
      priorityMuscles.push(regions[2].key);
    }
  }

  // Determine Recommended Split
  let recommendedSplitId: 'ppl-push' | 'upper-power' | 'athletic-conditioning' =
    'upper-power';
  let recommendedSplitReason =
    'Four focused sessions balance compound progression with three dedicated recovery days.';

  if (
    answers.experience === 'never' ||
    answers.daysPerWeek === 3 ||
    answers.goal === 'athletic' ||
    answers.goal === 'conditioning'
  ) {
    recommendedSplitId = 'athletic-conditioning';
    recommendedSplitReason =
      answers.experience === 'never'
        ? 'Three full-body sessions per week build technique and conditioning without excessive soreness.'
        : 'Matches your 3-day schedule and athletic conditioning priorities with high-output movements.';
  } else if (
    answers.daysPerWeek === 6 &&
    (answers.experience === 'intermediate' || answers.experience === 'advanced') &&
    answers.goal === 'hypertrophy'
  ) {
    recommendedSplitId = 'ppl-push';
    recommendedSplitReason =
      'Your lifting base and 6-day availability support twice-weekly high-volume hypertrophy rotation.';
  } else {
    recommendedSplitId = 'upper-power';
    recommendedSplitReason =
      'Upper / Lower Power hits every muscle twice weekly while keeping CNS fatigue controlled.';
  }

  const startingRoadmap: string[] = [
    `Start at RPE ${startingRpe.toFixed(1)} (${Math.round(10 - startingRpe)} reps left in reserve) for Weeks 1–2.`,
    `Prioritize ${priorityMuscles
      .slice(0, 2)
      .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
      .join(' & ')} early in your workouts while neural drive is freshest.`,
    weakestAxis.label === 'Recovery'
      ? 'Raise sleep toward 7.5+ hrs before pushing weekly set volume higher.'
      : weakestAxis.label === 'Mobility'
        ? 'Add 8 minutes of ankle, hip, and thoracic prep before lower-body sessions.'
        : `Dedicate your final 10 minutes twice a week to lifting your ${weakestAxis.label} score.`,
  ];

  return {
    completedAt: new Date().toISOString(),
    answers,
    matrixValues,
    overallScore,
    tierTitle,
    tierSubtitle,
    startingRpe,
    recommendedSplitId,
    recommendedSplitReason,
    recommendedMode: answers.goal,
    priorityMuscles,
    strongestAxis,
    weakestAxis,
    liftSummaries,
    startingRoadmap,
  };
}
