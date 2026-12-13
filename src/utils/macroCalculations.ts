export type UnitSystem = 'metric' | 'imperial';
export type Sex = 'male' | 'female';
export type GoalType = 'cut' | 'maintain' | 'bulk';
export type BmrFormula = 'mifflin' | 'katch-mcardle';

export interface MacroInput {
  unit: UnitSystem;
  sex: Sex;
  age: number;
  weight: number;
  height: number;
  activity: number;
  goal: GoalType;
  /** Signed percentage delta, e.g. -10, -15, -20 for cut; 0 for maintain; 5, 10, 15 for bulk */
  goalRatePct: number;
  /** Optional body fat percentage (4–55). When provided, switches BMR to Katch-McArdle. */
  bodyFatPct?: number | null;
}

export interface MacroResults {
  formula: BmrFormula;
  leanMassKg: number | null;
  weightKg: number;
  heightCm: number;
  bmr: number;
  maintenance: number;
  activityBurn: number;
  rawTargetCalories: number;
  targetCalories: number;
  safeFloorCalories: number;
  belowSafeFloor: boolean;
  goalDelta: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  proteinKcal: number;
  carbsKcal: number;
  fatsKcal: number;
  pFrac: number;
  cFrac: number;
  fFrac: number;
  bmi: number;
  bmiLabel: string;
  bmiPercent: number;
  waterLiters: number;
  waterDisplay: string;
}

export const CUT_RATE_OPTIONS = [-10, -15, -20] as const;
export const BULK_RATE_OPTIONS = [5, 10, 15] as const;

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function convertWeightBetweenUnits(value: number, toUnit: UnitSystem): number {
  if (!Number.isFinite(value) || value <= 0) {
    return toUnit === 'metric' ? 75 : 165;
  }
  const converted = toUnit === 'imperial' ? value * 2.20462 : value / 2.20462;
  return Number(converted.toFixed(1));
}

export function convertHeightBetweenUnits(value: number, toUnit: UnitSystem): number {
  if (!Number.isFinite(value) || value <= 0) {
    return toUnit === 'metric' ? 178 : 70;
  }
  const converted = toUnit === 'imperial' ? value / 2.54 : value * 2.54;
  return Number(converted.toFixed(1));
}

export function calculateMacros(input: MacroInput): MacroResults {
  const safeAge = clampNumber(input.age, 14, 95, 25);
  const safeWeight =
    input.unit === 'metric'
      ? clampNumber(input.weight, 30, 260, 75)
      : clampNumber(input.weight, 66, 575, 165);
  const safeHeight =
    input.unit === 'metric'
      ? clampNumber(input.height, 120, 235, 178)
      : clampNumber(input.height, 48, 92, 70);
  const safeActivity = clampNumber(input.activity, 1.1, 2.2, 1.55);

  const weightKg = input.unit === 'metric' ? safeWeight : safeWeight * 0.453592;
  const heightCm = input.unit === 'metric' ? safeHeight : safeHeight * 2.54;

  const hasValidBodyFat =
    typeof input.bodyFatPct === 'number' &&
    Number.isFinite(input.bodyFatPct) &&
    input.bodyFatPct >= 4 &&
    input.bodyFatPct <= 55;

  let bmr: number;
  let formula: BmrFormula;
  let leanMassKg: number | null = null;

  if (hasValidBodyFat && input.bodyFatPct !== null && input.bodyFatPct !== undefined) {
    // Katch-McArdle Equation: BMR = 370 + (21.6 × Lean Body Mass in kg)
    leanMassKg = weightKg * (1 - input.bodyFatPct / 100);
    bmr = Math.round(370 + 21.6 * leanMassKg);
    formula = 'katch-mcardle';
  } else {
    // Mifflin-St Jeor Equation
    bmr = Math.round(
      10 * weightKg + 6.25 * heightCm - 5 * safeAge + (input.sex === 'male' ? 5 : -161)
    );
    formula = 'mifflin';
  }

  const maintenance = Math.round(bmr * safeActivity);
  const activityBurn = Math.max(0, maintenance - bmr);

  const effectiveRatePct =
    input.goal === 'maintain'
      ? 0
      : input.goal === 'cut'
        ? clampNumber(input.goalRatePct, -30, -5, -15)
        : clampNumber(input.goalRatePct, 3, 25, 10);

  const multiplier = 1 + effectiveRatePct / 100;
  const rawTargetCalories = Math.round(maintenance * multiplier);
  const safeFloorCalories = input.sex === 'male' ? 1500 : 1200;
  const belowSafeFloor = rawTargetCalories < safeFloorCalories;
  const targetCalories = Math.max(safeFloorCalories, rawTargetCalories);
  const goalDelta = targetCalories - maintenance;

  // Protein anchored to lean mass when body fat is known, otherwise body weight
  const proteinBaseKg = leanMassKg !== null ? leanMassKg : weightKg;
  const proteinPerKg =
    leanMassKg !== null
      ? input.goal === 'cut'
        ? 2.4
        : 2.2
      : input.goal === 'cut'
        ? 2.2
        : 2.0;

  const proteinGrams = Math.round(proteinBaseKg * proteinPerKg);
  const fatsGrams = Math.max(40, Math.round((targetCalories * 0.27) / 9));
  const carbsGrams = Math.max(
    50,
    Math.round((targetCalories - proteinGrams * 4 - fatsGrams * 9) / 4)
  );

  const proteinKcal = proteinGrams * 4;
  const carbsKcal = carbsGrams * 4;
  const fatsKcal = fatsGrams * 9;
  const macroTotalKcal = Math.max(1, proteinKcal + carbsKcal + fatsKcal);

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
    input.unit === 'metric'
      ? `${waterLiters.toFixed(1)} L / day`
      : `${Math.round(waterLiters * 33.814)} oz / day`;

  return {
    formula,
    leanMassKg,
    weightKg,
    heightCm,
    bmr,
    maintenance,
    activityBurn,
    rawTargetCalories,
    targetCalories,
    safeFloorCalories,
    belowSafeFloor,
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
    waterLiters,
    waterDisplay,
  };
}

export function formatMacroSummaryText(input: MacroInput, res: MacroResults): string {
  const goalText =
    input.goal === 'maintain'
      ? 'Maintenance (0%)'
      : input.goal === 'cut'
        ? `Fat Loss (${input.goalRatePct}%)`
        : `Lean Gain (+${input.goalRatePct}%)`;
  const formulaName = res.formula === 'katch-mcardle' ? 'Katch-McArdle' : 'Mifflin-St Jeor';
  return [
    `AKFitness Daily Macro Plan (${goalText})`,
    `Formula: ${formulaName} | BMR: ${res.bmr} kcal | Maintenance: ${res.maintenance} kcal`,
    `Target: ${res.targetCalories} kcal/day`,
    `Protein: ${res.proteinGrams}g | Carbs: ${res.carbsGrams}g | Fats: ${res.fatsGrams}g`,
    `Hydration: ${res.waterDisplay} | BMI: ${res.bmi.toFixed(1)} (${res.bmiLabel})`,
  ].join('\n');
}
