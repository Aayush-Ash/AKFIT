import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Moon,
  Sun,
} from 'lucide-react';
import { RADAR_AXES, RADAR_MODES, SIGNATURE_SPLITS } from '../data/fitnessData';
import {
  DEFAULT_ANSWERS,
  estimateOneRepMax,
  evaluateAssessment,
  type AssessmentAnswers,
  type AssessmentGoal,
  type AssessmentProfile,
  type ExperienceLevel,
  type SleepTier,
} from '../utils/assessmentScoring';

interface AssessmentGateProps {
  initialAnswers?: AssessmentAnswers;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onComplete: (profile: AssessmentProfile, loadRecommendedSplit: boolean) => void;
  onSkip: () => void;
}

const EXPERIENCE_OPTIONS: {
  key: ExperienceLevel;
  title: string;
  subtitle: string;
  note: string;
}[] = [
  {
    key: 'never',
    title: 'Never been to a gym',
    subtitle: 'Brand new to structured lifting',
    note: 'We will score you using simple bodyweight checks instead of barbell numbers.',
  },
  {
    key: 'beginner',
    title: 'Beginner (under 6 months)',
    subtitle: 'Learning machines, dumbbells & core lifts',
    note: 'You can enter any lifts you know and skip the rest.',
  },
  {
    key: 'intermediate',
    title: 'Intermediate (6 months – 2 years)',
    subtitle: 'Consistent training with barbell compounds',
    note: 'We calculate bodyweight strength ratios using Epley 1RM estimates.',
  },
  {
    key: 'advanced',
    title: 'Advanced (2+ years)',
    subtitle: 'Experienced lifter chasing peak numbers',
    note: 'Calibrated against high relative-strength benchmarks and fatigue ratios.',
  },
];

const TOTAL_STEPS = 5;

function MiniMatrixPreview({
  values,
  goalValues,
}: {
  values: [number, number, number, number, number, number];
  goalValues: [number, number, number, number, number, number];
}) {
  const cx = 140;
  const cy = 136;
  const r = 88;
  const n = RADAR_AXES.length;

  const pt = (idx: number, val: number) => {
    const a = (Math.PI * 2 * idx) / n - Math.PI / 2;
    const rad = (val / 100) * r;
    return { x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad };
  };

  const userPts = values
    .map((v, i) => {
      const p = pt(i, v);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const targetPts = goalValues
    .map((v, i) => {
      const p = pt(i, v);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox="0 0 280 272"
      className="w-full max-w-[300px] h-auto mx-auto overflow-visible"
      role="img"
      aria-label="Your calculated 6-axis fitness matrix"
    >
      {[0.25, 0.5, 0.75, 1].map((lvl) => {
        const ring = RADAR_AXES.map((_, i) => {
          const p = pt(i, lvl * 100);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        }).join(' ');
        return (
          <polygon
            key={lvl}
            points={ring}
            fill="none"
            className="stroke-slate-200 dark:stroke-slate-800"
            strokeWidth="1"
          />
        );
      })}

      {RADAR_AXES.map((_, i) => {
        const outer = pt(i, 100);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={outer.x}
            y2={outer.y}
            className="stroke-slate-200 dark:stroke-slate-800"
            strokeDasharray="3 4"
          />
        );
      })}

      {/* Goal Target Dashed Reference */}
      <polygon
        points={targetPts}
        fill="none"
        className="stroke-[#0284C7]/60 dark:stroke-[#38BDF8]/55"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />

      {/* Personal Matrix Polygon */}
      <motion.polygon
        initial={{ opacity: 0, scale: 0.75 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
        points={userPts}
        className="fill-[#B8F500]/28 stroke-[#4D7C0F] dark:stroke-[#B8F500]"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {RADAR_AXES.map((axis, i) => {
        const p = pt(i, values[i]);
        const lbl = pt(i, 125);
        return (
          <g key={axis}>
            <circle
              cx={p.x}
              cy={p.y}
              r="4"
              className="fill-[#4D7C0F] dark:fill-[#B8F500] stroke-white dark:stroke-[#11161F]"
              strokeWidth="2"
            />
            <text
              x={lbl.x}
              y={lbl.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-600 dark:fill-slate-400 text-[10.5px] font-medium"
            >
              {axis}
            </text>
            <text
              x={lbl.x}
              y={lbl.y + 12}
              textAnchor="middle"
              className="fill-[#4D7C0F] dark:fill-[#B8F500] font-mono text-[10px] font-semibold"
            >
              {values[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function AssessmentGate({
  initialAnswers,
  theme,
  onToggleTheme,
  onComplete,
  onSkip,
}: AssessmentGateProps) {
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState<AssessmentAnswers>(
    initialAnswers ?? DEFAULT_ANSWERS
  );
  const [autoLoadSplit, setAutoLoadSplit] = useState(true);

  const profile = useMemo(() => evaluateAssessment(answers), [answers]);
  const recommendedSplitObj = useMemo(
    () =>
      SIGNATURE_SPLITS.find((s) => s.id === profile.recommendedSplitId) ??
      SIGNATURE_SPLITS[1],
    [profile.recommendedSplitId]
  );

  const weightKg = Math.max(
    35,
    answers.unit === 'metric' ? answers.weight : answers.weight * 0.453592
  );
  const unitWeightLabel = answers.unit === 'metric' ? 'kg' : 'lb';
  const unitHeightLabel = answers.unit === 'metric' ? 'cm' : 'in';

  const switchUnit = (nextUnit: 'metric' | 'imperial') => {
    if (nextUnit === answers.unit) return;
    const convW = (v: number) =>
      nextUnit === 'imperial'
        ? Number((v * 2.20462).toFixed(1))
        : Number((v / 2.20462).toFixed(1));
    const convH = (v: number) =>
      nextUnit === 'imperial'
        ? Number((v / 2.54).toFixed(1))
        : Number((v * 2.54).toFixed(1));

    setAnswers((prev) => ({
      ...prev,
      unit: nextUnit,
      weight: convW(prev.weight),
      height: convH(prev.height),
      bench: { ...prev.bench, weight: convW(prev.bench.weight) },
      squat: { ...prev.squat, weight: convW(prev.squat.weight) },
      deadlift: { ...prev.deadlift, weight: convW(prev.deadlift.weight) },
      overheadPress: {
        ...prev.overheadPress,
        weight: convW(prev.overheadPress.weight),
      },
    }));
  };

  const updateLift = (
    key: 'bench' | 'squat' | 'deadlift' | 'overheadPress',
    patch: Partial<AssessmentAnswers['bench']>
  ) => {
    setAnswers((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const liftPreviewText = (lift: AssessmentAnswers['bench']) => {
    if (lift.skipped) return 'Skipped · scored from bodyweight';
    const wKg = answers.unit === 'metric' ? lift.weight : lift.weight * 0.453592;
    const est1Rm = estimateOneRepMax(lift.weight, lift.reps);
    const ratio = estimateOneRepMax(wKg, lift.reps) / weightKg;
    if (est1Rm <= 0) return 'Enter weight & reps';
    return `Est. 1RM ${Math.round(est1Rm)} ${unitWeightLabel} · ${ratio.toFixed(2)}× BW`;
  };

  const stepLabels = [
    'Gym Background',
    'Body & Goal',
    answers.experience === 'never' ? 'Bodyweight Check' : 'Strength Lifts',
    'Engine & Recovery',
    'Your Matrix',
  ];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSkip]);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 dark:bg-[#090C11] dark:text-slate-100 flex flex-col">
      {/* Minimal Top Bar */}
      <header className="h-16 border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto h-full flex items-center justify-between gap-4">
          <span className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
            AK<span className="text-[#4D7C0F] dark:text-[#B8F500]">Fitness</span>
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onSkip}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white whitespace-nowrap px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              Skip for now
            </button>
          </div>
        </div>
      </header>

      {/* Main Assessment Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-4xl">
          {/* Progress Stepper */}
          <div className="mb-8">
            <div className="flex items-center justify-between text-xs mb-2.5">
              <span className="font-mono font-semibold text-[#4D7C0F] dark:text-[#B8F500]">
                Step {step} of {TOTAL_STEPS} · {stepLabels[step - 1]}
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {Math.round((step / TOTAL_STEPS) * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {stepLabels.map((lbl, idx) => {
                const sNum = idx + 1;
                const done = sNum <= step;
                return (
                  <button
                    key={lbl}
                    type="button"
                    disabled={sNum > step}
                    onClick={() => sNum < step && setStep(sNum)}
                    aria-label={`Step ${sNum}: ${lbl}`}
                    className={`h-1.5 rounded-full transition-colors ${
                      done
                        ? 'bg-[#65A30D] dark:bg-[#B8F500]'
                        : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Step Surface */}
          <div className="rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800/90 p-6 sm:p-9">
            <AnimatePresence mode="wait">
              {/* STEP 1: GYM EXPERIENCE */}
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] mb-2">
                    Personal Strength Diagnostic
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white text-balance">
                    Have you ever been to a gym?
                  </h1>
                  <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
                    Before entering AKFitness, we calibrate your 6-axis Athlete Matrix and map your exact starting point. Your answer tailors the next questions to your level.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-7">
                    {EXPERIENCE_OPTIONS.map((opt) => {
                      const active = answers.experience === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, experience: opt.key }))
                          }
                          className={`text-left p-5 rounded-xl border transition-colors ${
                            active
                              ? 'border-[#4D7C0F] dark:border-[#B8F500] bg-[#B8F500]/10'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-base font-semibold text-slate-950 dark:text-white">
                                {opt.title}
                              </div>
                              <div className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] mt-0.5">
                                {opt.subtitle}
                              </div>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                active
                                  ? 'bg-[#B8F500] border-[#B8F500] text-slate-950'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {active && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                            {opt.note}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 2: BODY METRICS & GOAL */}
              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] mb-1.5">
                        Relative Strength Calibration
                      </p>
                      <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                        Tell us your build and goal
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                        Used to calculate bodyweight strength ratios and pre-fill your Macro Engine.
                      </p>
                    </div>

                    <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800">
                      {(['metric', 'imperial'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => switchUnit(u)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                            answers.unit === u
                              ? 'bg-[#B8F500] text-slate-950 font-semibold'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {u === 'metric' ? 'kg / cm' : 'lb / in'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        Biological Sex
                      </label>
                      <select
                        value={answers.sex}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            sex: e.target.value as 'male' | 'female',
                          }))
                        }
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        Age (yrs)
                      </label>
                      <input
                        type="number"
                        min={14}
                        max={90}
                        value={answers.age}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            age: parseInt(e.target.value, 10) || 0,
                          }))
                        }
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        Body Weight ({unitWeightLabel})
                      </label>
                      <input
                        type="number"
                        min={30}
                        max={450}
                        step={0.5}
                        value={answers.weight}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            weight: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        Height ({unitHeightLabel})
                      </label>
                      <input
                        type="number"
                        min={48}
                        max={235}
                        step={0.5}
                        value={answers.height}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            height: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Training Goal */}
                  <div className="mt-6">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-white mb-2">
                      Primary Training Goal
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { key: 'hypertrophy', label: 'Build Muscle' },
                          { key: 'strength', label: 'Max Strength' },
                          { key: 'conditioning', label: 'Fat Loss & Fit' },
                          { key: 'athletic', label: 'Athletic Power' },
                        ] as { key: AssessmentGoal; label: string }[]
                      ).map((g) => (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setAnswers((p) => ({ ...p, goal: g.key }))}
                          className={`px-3 py-3 rounded-xl border text-xs font-semibold transition-colors ${
                            answers.goal === g.key
                              ? 'border-[#4D7C0F] dark:border-[#B8F500] bg-[#B8F500] text-slate-950'
                              : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Weekly Schedule */}
                  <div className="mt-6">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-white mb-2">
                      How many days per week can you realistically train?
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {([3, 4, 6] as const).map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => setAnswers((p) => ({ ...p, daysPerWeek: days }))}
                          className={`px-3 py-3 rounded-xl border text-xs font-semibold transition-colors ${
                            answers.daysPerWeek === days
                              ? 'border-[#4D7C0F] dark:border-[#B8F500] bg-[#B8F500]/15 text-slate-950 dark:text-white'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                          }`}
                        >
                          {days === 6 ? '5–6 days / wk' : `${days} days / wk`}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 3: BRANCHED STRENGTH & LIFTS BENCHMARK */}
              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  {answers.experience === 'never' ? (
                    <>
                      <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] mb-1.5">
                        Zero-Equipment Baseline Screen
                      </p>
                      <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                        Rate your bodyweight strength today
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                        No gym numbers required. Give honest estimates so your starting plan hits the sweet spot.
                      </p>

                      <div className="space-y-6 mt-7">
                        {/* Push-ups */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Strict Push-Ups (max unbroken reps)
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500]">
                              {answers.pushups === 0 ? '0 (knee push-ups)' : `${answers.pushups} reps`}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={45}
                            step={1}
                            value={answers.pushups}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                pushups: parseInt(e.target.value, 10),
                              }))
                            }
                            className="akf-slider"
                          />
                        </div>

                        {/* Bodyweight Squats */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Bodyweight Squats (clean full-depth reps)
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500]">
                              {answers.bodyweightSquats} reps
                            </span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={60}
                            step={1}
                            value={answers.bodyweightSquats}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                bodyweightSquats: parseInt(e.target.value, 10),
                              }))
                            }
                            className="akf-slider"
                          />
                        </div>

                        {/* Forearm Plank */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Forearm Plank Hold (core stability)
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500]">
                              {answers.plankSeconds} sec
                            </span>
                          </div>
                          <input
                            type="range"
                            min={15}
                            max={180}
                            step={5}
                            value={answers.plankSeconds}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                plankSeconds: parseInt(e.target.value, 10),
                              }))
                            }
                            className="akf-slider"
                          />
                        </div>

                        {/* Pull-ups */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Strict Pull-Ups (full hang to chin over bar)
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500]">
                              {answers.pullups === 0 ? '0 yet (assisted start)' : `${answers.pullups} reps`}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={20}
                            step={1}
                            value={answers.pullups}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                pullups: parseInt(e.target.value, 10),
                              }))
                            }
                            className="akf-slider"
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] mb-1.5">
                        Key Compound Lifts · Relative Strength Matrix
                      </p>
                      <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                        Enter your current working lifts
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                        Enter a recent challenging set (weight × reps) for each compound movement. We estimate your 1RM and bodyweight ratio automatically—skip any lift you don&apos;t perform yet.
                      </p>

                      <div className="divide-y divide-slate-200 dark:divide-slate-800 mt-5">
                        {(
                          [
                            {
                              key: 'bench',
                              name: 'Bench Press',
                              hint: 'Upper Push · Barbell or total Dumbbell weight',
                            },
                            {
                              key: 'squat',
                              name: 'Back Squat',
                              hint: 'Lower Push · Parallel depth working set',
                            },
                            {
                              key: 'deadlift',
                              name: 'Deadlift / RDL',
                              hint: 'Posterior Chain · Conventional, sumo, or RDL',
                            },
                            {
                              key: 'overheadPress',
                              name: 'Overhead Press',
                              hint: 'Shoulder Stability · Standing or seated',
                            },
                          ] as const
                        ).map((item) => {
                          const lift = answers[item.key];
                          return (
                            <div
                              key={item.key}
                              className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-3">
                                  <span className="font-semibold text-sm text-slate-950 dark:text-white">
                                    {item.name}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateLift(item.key, { skipped: !lift.skipped })
                                    }
                                    className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
                                  >
                                    {lift.skipped ? 'Include lift' : "Don't do this"}
                                  </button>
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  {item.hint}
                                </div>
                                <div className="font-mono text-[11px] text-[#4D7C0F] dark:text-[#B8F500] mt-1 tabular-nums">
                                  {liftPreviewText(lift)}
                                </div>
                              </div>

                              <div
                                className={`flex items-center gap-2.5 shrink-0 ${
                                  lift.skipped ? 'opacity-40 pointer-events-none' : ''
                                }`}
                              >
                                <div className="w-28">
                                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                                    Weight ({unitWeightLabel})
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={900}
                                    step={2.5}
                                    value={lift.weight}
                                    onChange={(e) =>
                                      updateLift(item.key, {
                                        weight: parseFloat(e.target.value) || 0,
                                      })
                                    }
                                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white"
                                  />
                                </div>
                                <span className="text-slate-400 mt-5 text-xs">×</span>
                                <div className="w-20">
                                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                                    Reps
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={lift.reps}
                                    onChange={(e) =>
                                      updateLift(item.key, {
                                        reps: Math.max(1, parseInt(e.target.value, 10) || 1),
                                      })
                                    }
                                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {/* Vertical Pull: Strict Pull-ups */}
                        <div className="pt-4">
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Vertical Pull — Strict Bodyweight Pull-Ups (max reps)
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500]">
                              {answers.pullups} reps
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={25}
                            step={1}
                            value={answers.pullups}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                pullups: parseInt(e.target.value, 10),
                              }))
                            }
                            className="akf-slider"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>
              )}

              {/* STEP 4: ENGINE, MOBILITY & RECOVERY */}
              {step === 4 && (
                <motion.div
                  key="step-4"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] mb-1.5">
                    Completing All Six Matrix Axes
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                    Endurance, Mobility, Power &amp; Sleep
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Strength alone doesn&apos;t tell the whole story. These four quick checks complete your full performance matrix and supercompensation curve.
                  </p>

                  <div className="space-y-6 mt-6">
                    {/* Conditioning */}
                    <div>
                      <span className="block text-xs font-semibold text-slate-900 dark:text-white mb-2">
                        1. Aerobic Engine — Jogging 2 km or brisk stair climbs
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            [1, 'Out of breath fast'],
                            [2, 'Moderate pace OK'],
                            [3, 'Strong steady pace'],
                            [4, 'High stamina'],
                          ] as const
                        ).map(([lvl, label]) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() =>
                              setAnswers((p) => ({ ...p, cardioLevel: lvl }))
                            }
                            className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                              answers.cardioLevel === lvl
                                ? 'border-[#4D7C0F] dark:border-[#B8F500] bg-[#B8F500] text-slate-950 font-semibold'
                                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Mobility */}
                    <div>
                      <span className="block text-xs font-semibold text-slate-900 dark:text-white mb-2">
                        2. Joint Mobility — Deep heels-flat squat &amp; overhead reach
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            [1, 'Very tight / stiff'],
                            [2, 'Heels lift slightly'],
                            [3, 'Clean parallel depth'],
                            [4, 'Full deep & mobile'],
                          ] as const
                        ).map(([lvl, label]) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() =>
                              setAnswers((p) => ({ ...p, mobilityLevel: lvl }))
                            }
                            className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                              answers.mobilityLevel === lvl
                                ? 'border-[#4D7C0F] dark:border-[#B8F500] bg-[#B8F500] text-slate-950 font-semibold'
                                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Power / Explosiveness */}
                    <div>
                      <span className="block text-xs font-semibold text-slate-900 dark:text-white mb-2">
                        3. Explosive Power — Sprinting, jumping, or fast bar speed
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            [1, 'Rarely jump/sprint'],
                            [2, 'Average bounce'],
                            [3, 'Snappy & athletic'],
                            [4, 'Highly explosive'],
                          ] as const
                        ).map(([lvl, label]) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() =>
                              setAnswers((p) => ({ ...p, powerLevel: lvl }))
                            }
                            className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                              answers.powerLevel === lvl
                                ? 'border-[#4D7C0F] dark:border-[#B8F500] bg-[#B8F500] text-slate-950 font-semibold'
                                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Sleep & Recovery */}
                    <div>
                      <span className="block text-xs font-semibold text-slate-900 dark:text-white mb-2">
                        4. Nightly Recovery — Average sleep duration
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {(
                          [
                            { key: 'short', label: 'Under 6.5 hrs · Short' },
                            { key: 'baseline', label: '7 – 8 hrs · Solid' },
                            { key: 'optimal', label: '8+ hrs · Optimal' },
                          ] as { key: SleepTier; label: string }[]
                        ).map((s) => (
                          <button
                            key={s.key}
                            type="button"
                            onClick={() =>
                              setAnswers((p) => ({ ...p, sleepHours: s.key }))
                            }
                            className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                              answers.sleepHours === s.key
                                ? 'border-[#4D7C0F] dark:border-[#B8F500] bg-[#B8F500] text-slate-950 font-semibold'
                                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 5: CALCULATED MATRIX & STARTING BLUEPRINT */}
              {step === 5 && (
                <motion.div
                  key="step-5"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    {/* Left: Matrix Visual */}
                    <div className="lg:col-span-5 flex flex-col items-center">
                      <MiniMatrixPreview
                        values={profile.matrixValues}
                        goalValues={RADAR_MODES[profile.recommendedMode].values}
                      />
                      <div className="flex items-center gap-5 text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-0.5 bg-[#65A30D] dark:bg-[#B8F500]" />
                          Your Baseline
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-0.5 border-t-2 border-dashed border-[#0284C7] dark:border-[#38BDF8]" />
                          {RADAR_MODES[profile.recommendedMode].label} Target
                        </span>
                      </div>
                    </div>

                    {/* Right: Starting Prescription */}
                    <div className="lg:col-span-7 space-y-5">
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-[#4D7C0F] dark:text-[#B8F500]">
                            Your Starting Tier
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Matrix Composite {profile.overallScore}/100
                          </span>
                        </div>
                        <h2 className="font-display text-4xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
                          {profile.tierTitle}
                        </h2>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                          {profile.tierSubtitle}
                        </p>
                      </div>

                      {/* Strongest vs Weakest Link */}
                      <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-200 dark:border-slate-800">
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Strongest Capacity
                          </div>
                          <div className="font-mono text-base font-semibold text-slate-950 dark:text-white mt-0.5 tabular-nums">
                            {profile.strongestAxis.label} ({profile.strongestAxis.score})
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Top Growth Opportunity
                          </div>
                          <div className="font-mono text-base font-semibold text-[#4D7C0F] dark:text-[#B8F500] mt-0.5 tabular-nums">
                            {profile.weakestAxis.label} ({profile.weakestAxis.score})
                          </div>
                        </div>
                      </div>

                      {/* Recommended Split + Roadmap */}
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                          <Dumbbell className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8F500]" />
                          <span>Where to Start: {recommendedSplitObj.title}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {profile.recommendedSplitReason}
                        </p>
                        <ul className="space-y-1.5 pt-1 text-xs text-slate-700 dark:text-slate-300">
                          {profile.startingRoadmap.map((line, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="font-mono text-[#4D7C0F] dark:text-[#B8F500] font-semibold">
                                0{i + 1}.
                              </span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Auto-load recommended split checkbox */}
                      <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={autoLoadSplit}
                          onChange={(e) => setAutoLoadSplit(e.target.checked)}
                          className="w-4 h-4 accent-[#65A30D] dark:accent-[#B8F500]"
                        />
                        <span>
                          Pre-load <strong>{recommendedSplitObj.title}</strong> into Today&apos;s Split
                        </span>
                      </label>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Navigation Footer */}
            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-slate-400 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Takes ~45 seconds · Saved locally on this device
                </span>
              )}

              {step < TOTAL_STEPS ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  <span>{step === 4 ? 'Calculate My Matrix' : 'Continue'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onComplete(profile, autoLoadSplit)}
                  className="inline-flex items-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  <span>Enter My AKFitness Lab</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
