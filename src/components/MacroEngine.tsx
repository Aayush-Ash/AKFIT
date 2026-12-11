import { useEffect, useMemo, useState } from 'react';
import type { AssessmentProfile } from '../utils/assessmentScoring';

type UnitSystem = 'metric' | 'imperial';
type Sex = 'male' | 'female';
type GoalType = 'cut' | 'maintain' | 'bulk';
type MacroFocus = 'protein' | 'carbs' | 'fats' | null;

const RADIUS = 82;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface MacroEngineProps {
  profile?: AssessmentProfile | null;
}

export function MacroEngine({ profile }: MacroEngineProps) {
  const [unit, setUnit] = useState<UnitSystem>(profile?.answers.unit ?? 'metric');
  const [sex, setSex] = useState<Sex>(profile?.answers.sex ?? 'male');
  const [age, setAge] = useState(profile?.answers.age ?? 25);
  const [weight, setWeight] = useState(profile?.answers.weight ?? 76);
  const [height, setHeight] = useState(profile?.answers.height ?? 178);
  const [activity, setActivity] = useState(() => {
    const days = profile?.answers.daysPerWeek;
    if (days === 3) return 1.375;
    if (days === 6) return 1.725;
    return 1.55;
  });
  const [goal, setGoal] = useState<GoalType>(() => {
    const g = profile?.answers.goal;
    if (g === 'conditioning') return 'cut';
    if (g === 'hypertrophy' || g === 'strength') return 'bulk';
    return 'maintain';
  });
  const [focusedMacro, setFocusedMacro] = useState<MacroFocus>(null);

  useEffect(() => {
    if (!profile) return;
    const a = profile.answers;
    setUnit(a.unit);
    setSex(a.sex);
    setAge(a.age);
    setWeight(a.weight);
    setHeight(a.height);
    setActivity(a.daysPerWeek === 3 ? 1.375 : a.daysPerWeek === 6 ? 1.725 : 1.55);
    setGoal(
      a.goal === 'conditioning'
        ? 'cut'
        : a.goal === 'hypertrophy' || a.goal === 'strength'
          ? 'bulk'
          : 'maintain'
    );
  }, [profile?.completedAt]);

  const handleUnitSwitch = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    if (nextUnit === 'imperial') {
      setWeight(Number((weight * 2.20462).toFixed(1)));
      setHeight(Number((height / 2.54).toFixed(1)));
    } else {
      setWeight(Number((weight / 2.20462).toFixed(1)));
      setHeight(Number((height * 2.54).toFixed(1)));
    }
    setUnit(nextUnit);
  };

  const results = useMemo(() => {
    const safeAge = Math.max(14, Math.min(95, age || 25));
    const safeWeight = Math.max(30, weight || 75);
    const safeHeight = Math.max(48, height || 178);

    const weightKg = unit === 'metric' ? safeWeight : safeWeight * 0.453592;
    const heightCm = unit === 'metric' ? safeHeight : safeHeight * 2.54;

    // Mifflin-St Jeor Equation
    const bmr = Math.round(
      10 * weightKg + 6.25 * heightCm - 5 * safeAge + (sex === 'male' ? 5 : -161)
    );
    const maintenance = Math.round(bmr * activity);
    const activityBurn = Math.max(0, maintenance - bmr);

    const multiplier = goal === 'cut' ? 0.82 : goal === 'bulk' ? 1.12 : 1.0;
    const targetCalories = Math.max(1200, Math.round(maintenance * multiplier));
    const goalDelta = targetCalories - maintenance;

    const proteinGrams = Math.round(weightKg * (goal === 'cut' ? 2.2 : 2.0));
    const fatsGrams = Math.round((targetCalories * 0.27) / 9);
    const carbsGrams = Math.max(
      50,
      Math.round((targetCalories - proteinGrams * 4 - fatsGrams * 9) / 4)
    );

    const proteinKcal = proteinGrams * 4;
    const carbsKcal = carbsGrams * 4;
    const fatsKcal = fatsGrams * 9;
    const macroTotalKcal = proteinKcal + carbsKcal + fatsKcal;

    const pFrac = proteinKcal / macroTotalKcal;
    const cFrac = carbsKcal / macroTotalKcal;
    const fFrac = fatsKcal / macroTotalKcal;

    const heightM = heightCm / 100;
    const bmi = weightKg / (heightM * heightM);
    let bmiLabel = 'Healthy Range';
    if (bmi < 18.5) bmiLabel = 'Underweight';
    else if (bmi < 25) bmiLabel = 'Healthy Range';
    else if (bmi < 30) bmiLabel = 'Athletic / Over';
    else bmiLabel = 'Elevated';

    const bmiPercent = Math.max(2, Math.min(98, ((bmi - 15) / 25) * 100));
    const waterLiters = weightKg * 0.037;
    const waterDisplay =
      unit === 'metric'
        ? `${waterLiters.toFixed(1)} L / day`
        : `${Math.round(waterLiters * 33.814)} oz / day`;

    return {
      bmr,
      maintenance,
      activityBurn,
      targetCalories,
      goalDelta,
      proteinGrams,
      carbsGrams,
      fatsGrams,
      proteinKcal,
      carbsKcal,
      fatsKcal,
      pFrac,
      cFrac,
      fFrac,
      bmi,
      bmiLabel,
      bmiPercent,
      waterDisplay,
    };
  }, [unit, sex, age, weight, height, activity, goal]);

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

  // Stacked Energy Bar proportions
  const energyBarMax = Math.max(results.maintenance, results.targetCalories, 1);
  const bmrWidthPct = (results.bmr / energyBarMax) * 100;
  const actWidthPct = (results.activityBurn / energyBarMax) * 100;

  return (
    <section
      id="macro-engine"
      className="py-16 sm:py-24 border-t border-slate-200 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] mb-2">
              03. Nutrition &amp; Biometrics Engine
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Dial in daily calories, macros, and energy balance
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              Calculates Basal Metabolic Rate, activity expenditure, macronutrient targets, and hydration in real time. Hover any macro ring arc to inspect its caloric share.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Measurement unit system"
            className="self-start md:self-auto inline-flex p-1 rounded-xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800"
          >
            {(['metric', 'imperial'] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="tab"
                aria-selected={unit === u}
                onClick={() => handleUnitSwitch(u)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  unit === u
                    ? 'bg-[#B8F500] text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {u === 'metric' ? 'Metric (kg / cm)' : 'Imperial (lb / in)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Input Parameters Panel */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800/90 p-5 sm:p-8 gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="calc-sex"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Biological Sex
                </label>
                <select
                  id="calc-sex"
                  value={sex}
                  onChange={(e) => setSex(e.target.value as Sex)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="calc-age"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                />
              </div>

              <div>
                <label
                  htmlFor="calc-weight"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Weight ({unit === 'metric' ? 'kg' : 'lb'})
                </label>
                <input
                  id="calc-weight"
                  type="number"
                  min={30}
                  max={500}
                  step={0.5}
                  value={weight}
                  onChange={(e) => setWeight(parseFloat(e.target.value) || 0)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                />
              </div>

              <div>
                <label
                  htmlFor="calc-height"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Height ({unit === 'metric' ? 'cm' : 'in'})
                </label>
                <input
                  id="calc-height"
                  type="number"
                  min={48}
                  max={240}
                  step={0.5}
                  value={height}
                  onChange={(e) => setHeight(parseFloat(e.target.value) || 0)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="calc-activity"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Weekly Training Activity
                </label>
                <select
                  id="calc-activity"
                  value={activity}
                  onChange={(e) => setActivity(parseFloat(e.target.value))}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                >
                  <option value={1.2}>Sedentary (minimal structured exercise)</option>
                  <option value={1.375}>Lightly Active (1–3 sessions / week)</option>
                  <option value={1.55}>Moderately Active (4–5 sessions / week)</option>
                  <option value={1.725}>Very Active (6–7 intense sessions / week)</option>
                  <option value={1.9}>Athlete (twice-daily training or physical labor)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Primary Objective
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800">
                  {[
                    { key: 'cut', label: 'Fat Loss (-18%)' },
                    { key: 'maintain', label: 'Maintain (0%)' },
                    { key: 'bulk', label: 'Lean Gain (+12%)' },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setGoal(item.key as GoalType)}
                      className={`px-2 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        goal === item.key
                          ? 'bg-[#B8F500] text-slate-950 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Energy Balance Composition Diagram */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Daily Energy Composition
                </span>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  Maintenance: {results.maintenance.toLocaleString()} kcal
                </span>
              </div>

              <div className="h-3.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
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
                  <div className="text-slate-500 dark:text-slate-400">BMR Baseline</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {results.bmr.toLocaleString()} kcal
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Active Burn</div>
                  <div className="font-mono font-semibold tabular-nums text-[#0284C7] dark:text-[#38BDF8] mt-0.5">
                    +{results.activityBurn.toLocaleString()} kcal
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Goal Shift</div>
                  <div
                    className={`font-mono font-semibold tabular-nums mt-0.5 ${
                      results.goalDelta < 0
                        ? 'text-[#E11D48] dark:text-[#FB7185]'
                        : results.goalDelta > 0
                          ? 'text-[#4D7C0F] dark:text-[#B8F500]'
                          : 'text-slate-700 dark:text-slate-300'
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
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800/90 p-5 sm:p-8 gap-6">
            {/* Multi-Arc Donut Diagram */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-8">
              <div className="relative w-[224px] h-[224px] shrink-0">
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
                    stroke="#84CC16"
                    className="dark:stroke-[#B8F500] cursor-pointer transition-all duration-300"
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
                    stroke="#0284C7"
                    className="dark:stroke-[#38BDF8] cursor-pointer transition-all duration-300"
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
                    stroke="#E11D48"
                    className="dark:stroke-[#FB7185] cursor-pointer transition-all duration-300"
                    strokeWidth={focusedMacro === 'fats' ? 26 : 22}
                    strokeDasharray={`${Math.max(0, fLen - 3)} ${CIRCUMFERENCE}`}
                    strokeDashoffset={-(pLen + cLen)}
                    transform="rotate(-90 110 110)"
                    onMouseEnter={() => setFocusedMacro('fats')}
                    onMouseLeave={() => setFocusedMacro(null)}
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {centerDisplay.label}
                  </span>
                  <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none my-1">
                    {centerDisplay.value}
                  </span>
                  <span className="font-mono text-[11px] text-[#4D7C0F] dark:text-[#B8F500]">
                    {centerDisplay.sub}
                  </span>
                </div>
              </div>

              {/* Interactive Macro Breakdown List */}
              <div className="w-full space-y-3">
                {[
                  {
                    key: 'protein' as const,
                    name: 'Protein',
                    grams: results.proteinGrams,
                    kcal: results.proteinKcal,
                    pct: Math.round(results.pFrac * 100),
                    swatch: 'bg-[#84CC16] dark:bg-[#B8F500]',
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
                    className={`w-full flex items-center justify-between py-2.5 px-3 rounded-xl border text-left transition-colors ${
                      focusedMacro === macro.key
                        ? 'border-slate-400 dark:border-slate-600 bg-slate-50 dark:bg-[#090C11]'
                        : 'border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${macro.swatch}`} />
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {macro.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {macro.kcal} kcal · {macro.pct}%
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                      {macro.grams}g
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* BMI Gauge & Hydration Benchmark */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <div className="text-slate-700 dark:text-slate-300">
                  BMI Index:{' '}
                  <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {results.bmi.toFixed(1)}
                  </strong>{' '}
                  <span className="text-[#4D7C0F] dark:text-[#B8F500] font-medium">
                    · {results.bmiLabel}
                  </span>
                </div>
                <div className="text-slate-600 dark:text-slate-400">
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

              <div className="flex justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>15</span>
                <span>18.5</span>
                <span>25</span>
                <span>30</span>
                <span>40</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
