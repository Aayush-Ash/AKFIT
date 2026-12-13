import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Share2,
} from 'lucide-react';
import type { AssessmentProfile } from '../utils/assessmentScoring';
import {
  BULK_RATE_OPTIONS,
  CUT_RATE_OPTIONS,
  calculateMacros,
  convertHeightBetweenUnits,
  convertWeightBetweenUnits,
  formatMacroSummaryText,
  type GoalType,
  type MacroInput,
  type Sex,
  type UnitSystem,
} from '../utils/macroCalculations';
import { generateMacroShareCard } from '../utils/shareCardCanvas';
import { Button, SectionHeader, Tabs } from './ui';

type MacroFocus = 'protein' | 'carbs' | 'fats' | null;

const RADIUS = 82;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const STORAGE_KEY_MACROS = 'akf_macro_inputs_v1';

interface PersistedMacroState extends MacroInput {
  bodyFatRaw: string;
}

function loadStoredMacroState(): Partial<PersistedMacroState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MACROS);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedMacroState>;
  } catch {
    return null;
  }
}

interface MacroEngineProps {
  profile?: AssessmentProfile | null;
  onNotify?: (msg: string) => void;
}

export function MacroEngine({ profile, onNotify }: MacroEngineProps) {
  const stored = useMemo(() => loadStoredMacroState(), []);

  const [unit, setUnit] = useState<UnitSystem>(
    stored?.unit ?? profile?.answers.unit ?? 'metric'
  );
  const [sex, setSex] = useState<Sex>(stored?.sex ?? profile?.answers.sex ?? 'male');
  const [age, setAge] = useState<number>(stored?.age ?? profile?.answers.age ?? 25);
  const [weight, setWeight] = useState<number>(
    stored?.weight ?? profile?.answers.weight ?? 76
  );
  const [height, setHeight] = useState<number>(
    stored?.height ?? profile?.answers.height ?? 178
  );
  const [bodyFatRaw, setBodyFatRaw] = useState<string>(stored?.bodyFatRaw ?? '');
  const [activity, setActivity] = useState<number>(() => {
    if (typeof stored?.activity === 'number') return stored.activity;
    const days = profile?.answers.daysPerWeek;
    if (days === 3) return 1.375;
    if (days === 6) return 1.725;
    return 1.55;
  });
  const [goal, setGoal] = useState<GoalType>(() => {
    if (stored?.goal) return stored.goal;
    const g = profile?.answers.goal;
    if (g === 'conditioning') return 'cut';
    if (g === 'hypertrophy' || g === 'strength') return 'bulk';
    return 'maintain';
  });
  const [goalRatePct, setGoalRatePct] = useState<number>(() => {
    if (typeof stored?.goalRatePct === 'number') return stored.goalRatePct;
    return -15;
  });

  const [focusedMacro, setFocusedMacro] = useState<MacroFocus>(null);
  const [copied, setCopied] = useState(false);
  const [sharingCard, setSharingCard] = useState(false);
  const [showMethod, setShowMethod] = useState(false);

  // Sync fresh assessment completions
  useEffect(() => {
    if (!profile) return;
    const a = profile.answers;
    setUnit(a.unit);
    setSex(a.sex);
    setAge(a.age);
    setWeight(a.weight);
    setHeight(a.height);
    setActivity(a.daysPerWeek === 3 ? 1.375 : a.daysPerWeek === 6 ? 1.725 : 1.55);
    const nextGoal: GoalType =
      a.goal === 'conditioning'
        ? 'cut'
        : a.goal === 'hypertrophy' || a.goal === 'strength'
          ? 'bulk'
          : 'maintain';
    setGoal(nextGoal);
    setGoalRatePct(nextGoal === 'cut' ? -15 : nextGoal === 'bulk' ? 10 : 0);
  }, [profile?.completedAt]);

  const parsedBodyFat = useMemo(() => {
    const trimmed = bodyFatRaw.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }, [bodyFatRaw]);

  const bodyFatError =
    parsedBodyFat !== null && (parsedBodyFat < 4 || parsedBodyFat > 55)
      ? 'Enter body fat between 4% and 55%, or leave blank for Mifflin-St Jeor.'
      : null;

  const macroInput: MacroInput = useMemo(
    () => ({
      unit,
      sex,
      age,
      weight,
      height,
      activity,
      goal,
      goalRatePct: goal === 'maintain' ? 0 : goalRatePct,
      bodyFatPct: bodyFatError ? null : parsedBodyFat,
    }),
    [unit, sex, age, weight, height, activity, goal, goalRatePct, parsedBodyFat, bodyFatError]
  );

  // Persist inputs to localStorage
  useEffect(() => {
    try {
      const payload: PersistedMacroState = { ...macroInput, bodyFatRaw };
      localStorage.setItem(STORAGE_KEY_MACROS, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [macroInput, bodyFatRaw]);

  const results = useMemo(() => calculateMacros(macroInput), [macroInput]);

  const handleUnitSwitch = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    setWeight((prev) => convertWeightBetweenUnits(prev, nextUnit));
    setHeight((prev) => convertHeightBetweenUnits(prev, nextUnit));
    setUnit(nextUnit);
  };

  const handleGoalChange = (nextGoal: GoalType) => {
    setGoal(nextGoal);
    if (nextGoal === 'cut' && goalRatePct >= 0) setGoalRatePct(-15);
    if (nextGoal === 'bulk' && goalRatePct <= 0) setGoalRatePct(10);
    if (nextGoal === 'maintain') setGoalRatePct(0);
  };

  const handleCopySummary = async () => {
    const text = formatMacroSummaryText(macroInput, results);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify?.('Copied macro plan to clipboard');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('Unable to access clipboard on this browser');
    }
  };

  const handleShareCard = async () => {
    setSharingCard(true);
    try {
      const outcome = await generateMacroShareCard(macroInput, results);
      onNotify?.(
        outcome === 'shared'
          ? 'Shared your macro blueprint card'
          : 'Downloaded macro blueprint PNG card'
      );
    } catch {
      onNotify?.('Could not generate share card');
    } finally {
      setSharingCard(false);
    }
  };

  const pLen = CIRCUMFERENCE * results.pFrac;
  const cLen = CIRCUMFERENCE * results.cFrac;
  const fLen = CIRCUMFERENCE * results.fFrac;

  const centerDisplay = useMemo(() => {
    if (focusedMacro === 'protein') {
      return {
        label: 'Protein',
        value: `${results.proteinGrams}g`,
        sub: `${results.proteinKcal} kcal · ${Math.round(results.pFrac * 100)}%`,
      };
    }
    if (focusedMacro === 'carbs') {
      return {
        label: 'Carbohydrates',
        value: `${results.carbsGrams}g`,
        sub: `${results.carbsKcal} kcal · ${Math.round(results.cFrac * 100)}%`,
      };
    }
    if (focusedMacro === 'fats') {
      return {
        label: 'Dietary Fats',
        value: `${results.fatsGrams}g`,
        sub: `${results.fatsKcal} kcal · ${Math.round(results.fFrac * 100)}%`,
      };
    }
    return {
      label: 'Daily Target',
      value: results.targetCalories.toLocaleString(),
      sub: 'kcal / day',
    };
  }, [focusedMacro, results]);

  const energyBarMax = Math.max(results.maintenance, results.targetCalories, 1);
  const bmrWidthPct = (results.bmr / energyBarMax) * 100;
  const actWidthPct = (results.activityBurn / energyBarMax) * 100;

  return (
    <section
      id="macro-engine"
      className="py-16 sm:py-24 border-t border-[var(--akf-border)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeader
          kicker="03. Nutrition & Biometrics Engine"
          title="Dial in daily calories, macros, and energy balance"
          subtitle="Mifflin-St Jeor or Katch-McArdle (with body fat %), custom deficit/surplus rates, and shareable results."
          action={
            <Tabs
              options={[
                { key: 'metric', label: 'Metric (kg / cm)' },
                { key: 'imperial', label: 'Imperial (lb / in)' },
              ]}
              value={unit}
              onChange={handleUnitSwitch}
              ariaLabel="Measurement unit system"
              layoutId="macro-unit-tabs"
              className="grid-cols-2"
            />
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Input Parameters Panel */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-[var(--akf-radius-lg)] bg-[var(--akf-surface)] border border-[var(--akf-border)] p-5 sm:p-7 gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="calc-sex"
                  className="block text-xs font-medium text-[var(--akf-text-secondary)] mb-1.5"
                >
                  Biological Sex
                </label>
                <select
                  id="calc-sex"
                  value={sex}
                  onChange={(e) => setSex(e.target.value as Sex)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--akf-radius-md)] bg-[var(--akf-bg)] border border-[var(--akf-border-strong)] text-sm text-[var(--akf-text)]"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="calc-age"
                  className="block text-xs font-medium text-[var(--akf-text-secondary)] mb-1.5"
                >
                  Age (years)
                </label>
                <input
                  id="calc-age"
                  type="number"
                  min={14}
                  max={95}
                  value={age}
                  onChange={(e) => setAge(parseInt(e.target.value, 10) || 0)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--akf-radius-md)] bg-[var(--akf-bg)] border border-[var(--akf-border-strong)] font-mono text-sm tabular-nums text-[var(--akf-text)]"
                />
              </div>

              <div>
                <label
                  htmlFor="calc-weight"
                  className="block text-xs font-medium text-[var(--akf-text-secondary)] mb-1.5"
                >
                  Weight ({unit === 'metric' ? 'kg' : 'lb'})
                </label>
                <input
                  id="calc-weight"
                  type="number"
                  min={unit === 'metric' ? 30 : 66}
                  max={unit === 'metric' ? 260 : 575}
                  step={0.5}
                  value={weight}
                  onChange={(e) => setWeight(parseFloat(e.target.value) || 0)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--akf-radius-md)] bg-[var(--akf-bg)] border border-[var(--akf-border-strong)] font-mono text-sm tabular-nums text-[var(--akf-text)]"
                />
              </div>

              <div>
                <label
                  htmlFor="calc-height"
                  className="block text-xs font-medium text-[var(--akf-text-secondary)] mb-1.5"
                >
                  Height ({unit === 'metric' ? 'cm' : 'in'})
                </label>
                <input
                  id="calc-height"
                  type="number"
                  min={unit === 'metric' ? 120 : 48}
                  max={unit === 'metric' ? 235 : 92}
                  step={0.5}
                  value={height}
                  onChange={(e) => setHeight(parseFloat(e.target.value) || 0)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--akf-radius-md)] bg-[var(--akf-bg)] border border-[var(--akf-border-strong)] font-mono text-sm tabular-nums text-[var(--akf-text)]"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="calc-bodyfat"
                    className="block text-xs font-medium text-[var(--akf-text-secondary)]"
                  >
                    Body Fat % <span className="text-[var(--akf-text-muted)]">(optional)</span>
                  </label>
                  <span className="font-mono text-[11px] font-semibold text-[var(--akf-accent-text)]">
                    {results.formula === 'katch-mcardle'
                      ? `Katch-McArdle · LBM ${results.leanMassKg?.toFixed(1)} kg`
                      : 'Mifflin-St Jeor'}
                  </span>
                </div>
                <input
                  id="calc-bodyfat"
                  type="number"
                  min={4}
                  max={55}
                  step={0.5}
                  placeholder="Leave blank or enter 4–55% to use Katch-McArdle"
                  value={bodyFatRaw}
                  onChange={(e) => setBodyFatRaw(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--akf-radius-md)] bg-[var(--akf-bg)] border border-[var(--akf-border-strong)] font-mono text-sm tabular-nums text-[var(--akf-text)] placeholder:font-sans placeholder:text-xs placeholder:text-slate-400"
                />
                {bodyFatError && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {bodyFatError}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="calc-activity"
                  className="block text-xs font-medium text-[var(--akf-text-secondary)] mb-1.5"
                >
                  Weekly Training Activity
                </label>
                <select
                  id="calc-activity"
                  value={activity}
                  onChange={(e) => setActivity(parseFloat(e.target.value))}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--akf-radius-md)] bg-[var(--akf-bg)] border border-[var(--akf-border-strong)] text-sm text-[var(--akf-text)]"
                >
                  <option value={1.2}>Sedentary (minimal structured exercise)</option>
                  <option value={1.375}>Lightly Active (1–3 sessions / week)</option>
                  <option value={1.55}>Moderately Active (4–5 sessions / week)</option>
                  <option value={1.725}>Very Active (6–7 intense sessions / week)</option>
                  <option value={1.9}>Athlete (twice-daily training or physical labor)</option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-2.5">
                <span className="block text-xs font-medium text-[var(--akf-text-secondary)]">
                  Primary Objective &amp; Pace
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-[var(--akf-radius-md)] bg-[var(--akf-surface-muted)] border border-[var(--akf-border)]">
                  {(
                    [
                      { key: 'cut', label: 'Fat Loss' },
                      { key: 'maintain', label: 'Maintain' },
                      { key: 'bulk', label: 'Lean Gain' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleGoalChange(item.key)}
                      className={`min-h-[40px] px-2 py-2 text-xs rounded-[var(--akf-radius-sm)] transition-colors whitespace-nowrap cursor-pointer ${
                        goal === item.key
                          ? 'bg-[var(--akf-accent)] text-[var(--akf-accent-ink)] font-semibold'
                          : 'text-[var(--akf-text-muted)] hover:text-[var(--akf-text)] font-medium'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {goal !== 'maintain' && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-[11px] font-mono text-[var(--akf-text-muted)]">
                      Rate:
                    </span>
                    {(goal === 'cut' ? CUT_RATE_OPTIONS : BULK_RATE_OPTIONS).map((rate) => {
                      const active = goalRatePct === rate;
                      return (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setGoalRatePct(rate)}
                          className={`min-h-[36px] px-3 py-1 rounded-[var(--akf-radius-sm)] border font-mono text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--akf-accent-border)] bg-[var(--akf-accent-soft)] text-[var(--akf-accent-text)] font-semibold'
                              : 'border-[var(--akf-border)] text-[var(--akf-text-muted)] hover:text-[var(--akf-text)]'
                          }`}
                        >
                          {rate > 0 ? `+${rate}%` : `${rate}%`}
                          {rate === -10
                            ? ' Mild'
                            : rate === -15
                              ? ' Steady'
                              : rate === -20
                                ? ' Aggressive'
                                : rate === 5
                                  ? ' Lean'
                                  : rate === 10
                                    ? ' Moderate'
                                    : ' Surplus'}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Safe-Minimum Calorie Floor Warning */}
            {results.belowSafeFloor && (
              <div
                role="alert"
                className="rounded-[var(--akf-radius-md)] border border-amber-500/40 bg-amber-500/10 px-3.5 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  A {goalRatePct}% deficit ({results.rawTargetCalories.toLocaleString()} kcal) falls below the general safe-minimum floor ({results.safeFloorCalories.toLocaleString()} kcal). Target clamped to{' '}
                  <strong className="font-mono">{results.targetCalories.toLocaleString()} kcal</strong> — consider a milder rate or consult a registered dietitian.
                </span>
              </div>
            )}

            {/* Energy Balance Composition Diagram */}
            <div className="pt-5 border-t border-[var(--akf-border)] space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--akf-text)]">
                  Daily Energy Composition
                </span>
                <span className="font-mono text-xs tabular-nums text-[var(--akf-text-muted)]">
                  Maintenance: {results.maintenance.toLocaleString()} kcal
                </span>
              </div>

              <div className="h-3.5 w-full rounded-full bg-[var(--akf-surface-muted)] overflow-hidden flex">
                <div
                  style={{ width: `${bmrWidthPct}%` }}
                  className="h-full bg-slate-700 dark:bg-slate-400 transition-all duration-300"
                  title={`Basal Metabolic Rate: ${results.bmr} kcal`}
                />
                <div
                  style={{ width: `${actWidthPct}%` }}
                  className="h-full bg-[#0284C7] dark:bg-[#38BDF8] transition-all duration-300"
                  title={`Activity Expenditure: ${results.activityBurn} kcal`}
                />
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                <div>
                  <div className="text-[var(--akf-text-muted)]">BMR Baseline</div>
                  <div className="font-mono font-semibold tabular-nums text-[var(--akf-text)] mt-0.5">
                    {results.bmr.toLocaleString()} kcal
                  </div>
                </div>
                <div>
                  <div className="text-[var(--akf-text-muted)]">Active Burn</div>
                  <div className="font-mono font-semibold tabular-nums text-[#0284C7] dark:text-[#38BDF8] mt-0.5">
                    +{results.activityBurn.toLocaleString()} kcal
                  </div>
                </div>
                <div>
                  <div className="text-[var(--akf-text-muted)]">Goal Shift</div>
                  <div
                    className={`font-mono font-semibold tabular-nums mt-0.5 ${
                      results.goalDelta < 0
                        ? 'text-[#E11D48] dark:text-[#FB7185]'
                        : results.goalDelta > 0
                          ? 'text-[var(--akf-accent-text)]'
                          : 'text-[var(--akf-text-secondary)]'
                    }`}
                  >
                    {results.goalDelta > 0 ? '+' : ''}
                    {results.goalDelta} kcal
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Live SVG Donut + Biometrics Output Panel */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-[var(--akf-radius-lg)] bg-[var(--akf-surface)] border border-[var(--akf-border)] p-5 sm:p-7 gap-6">
            {/* Multi-Arc Donut Diagram */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-7">
              <div className="relative w-[220px] h-[220px] shrink-0">
                <svg
                  viewBox="0 0 220 220"
                  className="w-full h-full"
                  role="img"
                  aria-label={`Daily macro distribution: ${results.proteinGrams}g protein, ${results.carbsGrams}g carbs, ${results.fatsGrams}g fats`}
                >
                  <circle
                    cx="110"
                    cy="110"
                    r={RADIUS}
                    fill="none"
                    className="stroke-slate-100 dark:stroke-slate-800"
                    strokeWidth="22"
                  />

                  {/* Protein Arc */}
                  <circle
                    cx="110"
                    cy="110"
                    r={RADIUS}
                    fill="none"
                    className="stroke-[#3F6212] dark:stroke-[#B8F500] cursor-pointer transition-all duration-300"
                    strokeWidth={focusedMacro === 'protein' ? 26 : 22}
                    strokeDasharray={`${Math.max(0, pLen - 3)} ${CIRCUMFERENCE}`}
                    strokeDashoffset="0"
                    transform="rotate(-90 110 110)"
                    onMouseEnter={() => setFocusedMacro('protein')}
                    onMouseLeave={() => setFocusedMacro(null)}
                  />

                  {/* Carbs Arc */}
                  <circle
                    cx="110"
                    cy="110"
                    r={RADIUS}
                    fill="none"
                    className="stroke-[#0284C7] dark:stroke-[#38BDF8] cursor-pointer transition-all duration-300"
                    strokeWidth={focusedMacro === 'carbs' ? 26 : 22}
                    strokeDasharray={`${Math.max(0, cLen - 3)} ${CIRCUMFERENCE}`}
                    strokeDashoffset={-pLen}
                    transform="rotate(-90 110 110)"
                    onMouseEnter={() => setFocusedMacro('carbs')}
                    onMouseLeave={() => setFocusedMacro(null)}
                  />

                  {/* Fats Arc */}
                  <circle
                    cx="110"
                    cy="110"
                    r={RADIUS}
                    fill="none"
                    className="stroke-[#E11D48] dark:stroke-[#FB7185] cursor-pointer transition-all duration-300"
                    strokeWidth={focusedMacro === 'fats' ? 26 : 22}
                    strokeDasharray={`${Math.max(0, fLen - 3)} ${CIRCUMFERENCE}`}
                    strokeDashoffset={-(pLen + cLen)}
                    transform="rotate(-90 110 110)"
                    onMouseEnter={() => setFocusedMacro('fats')}
                    onMouseLeave={() => setFocusedMacro(null)}
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                  <span className="text-xs text-[var(--akf-text-muted)]">
                    {centerDisplay.label}
                  </span>
                  <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-[var(--akf-text)] leading-none my-1">
                    {centerDisplay.value}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[var(--akf-accent-text)]">
                    {centerDisplay.sub}
                  </span>
                </div>
              </div>

              {/* Interactive Macro Breakdown List */}
              <div className="w-full space-y-2.5">
                {[
                  {
                    key: 'protein' as const,
                    name: 'Protein',
                    grams: results.proteinGrams,
                    kcal: results.proteinKcal,
                    pct: Math.round(results.pFrac * 100),
                    swatch: 'bg-[#3F6212] dark:bg-[#B8F500]',
                  },
                  {
                    key: 'carbs' as const,
                    name: 'Carbohydrates',
                    grams: results.carbsGrams,
                    kcal: results.carbsKcal,
                    pct: Math.round(results.cFrac * 100),
                    swatch: 'bg-[#0284C7] dark:bg-[#38BDF8]',
                  },
                  {
                    key: 'fats' as const,
                    name: 'Dietary Fats',
                    grams: results.fatsGrams,
                    kcal: results.fatsKcal,
                    pct: Math.round(results.fFrac * 100),
                    swatch: 'bg-[#E11D48] dark:bg-[#FB7185]',
                  },
                ].map((macro) => (
                  <button
                    key={macro.key}
                    type="button"
                    onMouseEnter={() => setFocusedMacro(macro.key)}
                    onMouseLeave={() => setFocusedMacro(null)}
                    onClick={() =>
                      setFocusedMacro((prev) => (prev === macro.key ? null : macro.key))
                    }
                    className={`w-full min-h-[52px] flex items-center justify-between py-2.5 px-3.5 rounded-[var(--akf-radius-md)] border text-left transition-colors cursor-pointer ${
                      focusedMacro === macro.key
                        ? 'border-[var(--akf-accent-border)] bg-[var(--akf-surface-muted)]'
                        : 'border-[var(--akf-border)] hover:border-[var(--akf-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${macro.swatch}`} />
                      <div>
                        <div className="text-sm font-semibold text-[var(--akf-text)]">
                          {macro.name}
                        </div>
                        <div className="text-xs text-[var(--akf-text-muted)] tabular-nums">
                          {macro.kcal} kcal · {macro.pct}%
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-base font-semibold tabular-nums text-[var(--akf-text)]">
                      {macro.grams}g
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Copy & Share Card Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button variant="secondary" size="md" fullWidth onClick={() => void handleCopySummary()}>
                {copied ? <Check className="w-4 h-4 text-[var(--akf-accent-text)]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied Plan' : 'Copy Macro Plan'}</span>
              </Button>
              <Button
                variant="primary"
                size="md"
                fullWidth
                disabled={sharingCard}
                onClick={() => void handleShareCard()}
              >
                <Share2 className="w-4 h-4" />
                <span>{sharingCard ? 'Rendering PNG...' : 'Share Macro Card'}</span>
              </Button>
            </div>

            {/* BMI Gauge, Hydration & Expandable Formula Transparency */}
            <div className="pt-5 border-t border-[var(--akf-border)] space-y-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <div className="text-[var(--akf-text-secondary)]">
                  BMI Index:{' '}
                  <strong className="font-mono tabular-nums text-[var(--akf-text)]">
                    {results.bmi.toFixed(1)}
                  </strong>{' '}
                  <span className="text-[var(--akf-accent-text)] font-semibold">
                    · {results.bmiLabel}
                  </span>
                </div>
                <div className="text-[var(--akf-text-muted)]">
                  Hydration Target:{' '}
                  <strong className="font-mono tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
                    {results.waterDisplay}
                  </strong>
                </div>
              </div>

              <div className="relative h-2.5 rounded-full bg-gradient-to-r from-sky-400 via-emerald-500 via-amber-400 to-rose-500">
                <div
                  style={{ left: `${results.bmiPercent}%` }}
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-[3px] border-slate-950 shadow-sm transition-all duration-300"
                />
              </div>

              <div className="flex justify-between font-mono text-[11px] text-[var(--akf-text-muted)] tabular-nums">
                <span>15</span>
                <span>18.5</span>
                <span>25</span>
                <span>30</span>
                <span>40</span>
              </div>

              {/* Expandable "How this is calculated" + Not Medical Advice */}
              <div className="pt-2 border-t border-[var(--akf-border)]">
                <button
                  type="button"
                  onClick={() => setShowMethod((v) => !v)}
                  aria-expanded={showMethod}
                  className="w-full min-h-[40px] flex items-center justify-between text-xs font-medium text-[var(--akf-text-secondary)] hover:text-[var(--akf-text)] cursor-pointer"
                >
                  <span>How this is calculated</span>
                  {showMethod ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showMethod && (
                  <div className="mt-2 space-y-2 text-xs text-[var(--akf-text-muted)] leading-relaxed">
                    <p>
                      <strong className="text-[var(--akf-text-secondary)]">BMR:</strong> Uses{' '}
                      {results.formula === 'katch-mcardle'
                        ? 'Katch-McArdle (370 + 21.6 × Lean Body Mass in kg)'
                        : 'Mifflin-St Jeor (10×kg + 6.25×cm − 5×age + 5/−161)'}
                      , multiplied by your activity factor to estimate maintenance TDEE.
                    </p>
                    <p>
                      <strong className="text-[var(--akf-text-secondary)]">Macros:</strong> Protein is set at 2.0–2.4 g/kg (or lean mass when body fat % is supplied), dietary fats at 27% of target calories (minimum 40 g), and remaining calories allocated to carbohydrates.
                    </p>
                    <p className="text-[11px] italic">
                      Informational estimate only — not medical advice. Consult a physician or registered dietitian for clinical nutrition guidance.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
