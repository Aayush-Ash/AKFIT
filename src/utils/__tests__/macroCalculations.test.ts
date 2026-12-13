import { describe, expect, it } from 'vitest';
import {
  calculateMacros,
  convertHeightBetweenUnits,
  convertWeightBetweenUnits,
  formatMacroSummaryText,
  type MacroInput,
} from '../macroCalculations';

const baseMaleMetric: MacroInput = {
  unit: 'metric',
  sex: 'male',
  age: 26,
  weight: 78,
  height: 178,
  activity: 1.55,
  goal: 'maintain',
  goalRatePct: 0,
  bodyFatPct: null,
};

describe('macroCalculations', () => {
  it('computes Mifflin-St Jeor BMR and maintenance when body fat % is omitted', () => {
    const res = calculateMacros(baseMaleMetric);
    // 10*78 + 6.25*178 - 5*26 + 5 = 780 + 1112.5 - 130 + 5 = 1767.5 -> 1768
    expect(res.formula).toBe('mifflin');
    expect(res.leanMassKg).toBeNull();
    expect(res.bmr).toBe(1768);
    expect(res.maintenance).toBe(Math.round(1768 * 1.55));
    expect(res.targetCalories).toBe(res.maintenance);
    expect(res.belowSafeFloor).toBe(false);
  });

  it('switches to Katch-McArdle when valid body fat % is supplied', () => {
    const res = calculateMacros({
      ...baseMaleMetric,
      bodyFatPct: 15,
    });
    const expectedLean = 78 * 0.85;
    expect(res.formula).toBe('katch-mcardle');
    expect(res.leanMassKg).toBeCloseTo(expectedLean, 2);
    expect(res.bmr).toBe(Math.round(370 + 21.6 * expectedLean));
  });

  it('applies cut and bulk goal-rate percentages accurately', () => {
    const cut10 = calculateMacros({ ...baseMaleMetric, goal: 'cut', goalRatePct: -10 });
    const cut20 = calculateMacros({ ...baseMaleMetric, goal: 'cut', goalRatePct: -20 });
    const bulk10 = calculateMacros({ ...baseMaleMetric, goal: 'bulk', goalRatePct: 10 });

    expect(cut10.targetCalories).toBeLessThan(cut10.maintenance);
    expect(cut20.targetCalories).toBeLessThan(cut10.targetCalories);
    expect(bulk10.targetCalories).toBeGreaterThan(bulk10.maintenance);
    expect(bulk10.goalDelta).toBeGreaterThan(0);
  });

  it('enforces safe calorie floor (1200 kcal female / 1500 kcal male) and flags warning', () => {
    const smallFemaleCut = calculateMacros({
      unit: 'metric',
      sex: 'female',
      age: 35,
      weight: 46,
      height: 155,
      activity: 1.2,
      goal: 'cut',
      goalRatePct: -20,
      bodyFatPct: null,
    });

    expect(smallFemaleCut.safeFloorCalories).toBe(1200);
    expect(smallFemaleCut.belowSafeFloor).toBe(true);
    expect(smallFemaleCut.targetCalories).toBe(1200);

    const smallMaleCut = calculateMacros({
      unit: 'metric',
      sex: 'male',
      age: 50,
      weight: 54,
      height: 162,
      activity: 1.2,
      goal: 'cut',
      goalRatePct: -20,
      bodyFatPct: null,
    });

    expect(smallMaleCut.safeFloorCalories).toBe(1500);
    expect(smallMaleCut.belowSafeFloor).toBe(true);
    expect(smallMaleCut.targetCalories).toBe(1500);
  });

  it('produces consistent results across metric and imperial unit conversions', () => {
    const imperialWeight = convertWeightBetweenUnits(baseMaleMetric.weight, 'imperial');
    const imperialHeight = convertHeightBetweenUnits(baseMaleMetric.height, 'imperial');

    const metricRes = calculateMacros(baseMaleMetric);
    const imperialRes = calculateMacros({
      ...baseMaleMetric,
      unit: 'imperial',
      weight: imperialWeight,
      height: imperialHeight,
    });

    expect(Math.abs(metricRes.bmr - imperialRes.bmr)).toBeLessThanOrEqual(4);
    expect(Math.abs(metricRes.targetCalories - imperialRes.targetCalories)).toBeLessThanOrEqual(8);
    expect(imperialRes.waterDisplay).toContain('oz / day');
  });

  it('formats a readable copyable plan summary', () => {
    const res = calculateMacros({ ...baseMaleMetric, goal: 'cut', goalRatePct: -15 });
    const text = formatMacroSummaryText(
      { ...baseMaleMetric, goal: 'cut', goalRatePct: -15 },
      res
    );
    expect(text).toContain('AKFitness Daily Macro Plan');
    expect(text).toContain('Fat Loss (-15%)');
    expect(text).toContain(`Protein: ${res.proteinGrams}g`);
  });
});
