import { RADAR_AXES } from '../data/fitnessData';
import type { AssessmentProfile } from './assessmentScoring';
import type { MacroInput, MacroResults } from './macroCalculations';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCardShell(ctx: CanvasRenderingContext2D, badge: string) {
  const W = 1200;
  const H = 630;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#090C11');
  grad.addColorStop(1, '#11161F');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural frame
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Top lime bar
  ctx.fillStyle = '#B8F500';
  drawRoundedRect(ctx, 72, 68, 92, 6, 3);
  ctx.fill();

  // Brand header
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#B8F500';
  ctx.fillText(badge.toUpperCase(), 72, 114);

  ctx.font = '700 32px "Barlow Condensed", sans-serif';
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'right';
  ctx.fillText('AKFitness Lab', W - 72, 114);
  ctx.textAlign = 'left';

  // Footer rule
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(72, H - 96, W - 144, 1.5);
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('AKFITNESS · BIOMECHANICS & PRECISION TRAINING LAB', 72, H - 62);
}

async function exportCanvasImage(
  canvas: HTMLCanvasElement,
  filename: string,
  shareTitle: string
): Promise<'shared' | 'downloaded'> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!blob) throw new Error('Unable to render share card image');

  const file = new File([blob], filename, { type: 'image/png' });
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: shareTitle,
        files: [file],
      });
      return 'shared';
    } catch {
      // Fall back to direct download if user cancels share sheet or share fails
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

export async function generateMacroShareCard(
  input: MacroInput,
  res: MacroResults
): Promise<'shared' | 'downloaded'> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  drawCardShell(ctx, 'Daily Nutrition & Macro Blueprint');

  const goalLabel =
    input.goal === 'maintain'
      ? 'Maintenance (0%)'
      : input.goal === 'cut'
        ? `Fat Loss (${input.goalRatePct}%)`
        : `Lean Gain (+${input.goalRatePct}%)`;

  ctx.font = '700 84px "Barlow Condensed", sans-serif';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(`${res.targetCalories.toLocaleString()} kcal`, 72, 224);

  ctx.font = '500 24px "DM Sans", sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(
    `${goalLabel}  ·  ${res.formula === 'katch-mcardle' ? 'Katch-McArdle' : 'Mifflin-St Jeor'}  ·  Maintenance ${res.maintenance.toLocaleString()} kcal`,
    72,
    268
  );

  // Macro metric cards
  const blocks = [
    { label: 'PROTEIN', value: `${res.proteinGrams}g`, sub: `${Math.round(res.pFrac * 100)}% · ${res.proteinKcal} kcal`, color: '#B8F500' },
    { label: 'CARBS', value: `${res.carbsGrams}g`, sub: `${Math.round(res.cFrac * 100)}% · ${res.carbsKcal} kcal`, color: '#38BDF8' },
    { label: 'FATS', value: `${res.fatsGrams}g`, sub: `${Math.round(res.fFrac * 100)}% · ${res.fatsKcal} kcal`, color: '#FB7185' },
  ];

  blocks.forEach((b, idx) => {
    const x = 72 + idx * 356;
    const y = 314;
    ctx.fillStyle = '#151B26';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, x, y, 336, 178, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = b.color;
    drawRoundedRect(ctx, x + 24, y + 24, 36, 6, 3);
    ctx.fill();

    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(b.label, x + 24, y + 60);

    ctx.font = '700 58px "Barlow Condensed", sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(b.value, x + 24, y + 122);

    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.fillStyle = b.color;
    ctx.fillText(b.sub, x + 24, y + 156);
  });

  return exportCanvasImage(canvas, 'akfitness-macro-card.png', 'AKFitness Daily Macro Plan');
}

export async function generateAssessmentShareCard(
  profile: AssessmentProfile
): Promise<'shared' | 'downloaded'> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  drawCardShell(ctx, 'Strength Matrix Assessment');

  ctx.font = '700 76px "Barlow Condensed", sans-serif';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(profile.tierTitle, 72, 212);

  ctx.font = '700 44px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#B8F500';
  ctx.fillText(`${profile.overallScore} / 100`, 72, 272);

  ctx.font = '400 22px "DM Sans", sans-serif';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(`Start RPE ${profile.startingRpe.toFixed(1)} · ${profile.answers.daysPerWeek} days/wk`, 72, 322);
  ctx.fillText(`Strongest: ${profile.strongestAxis.label} (${profile.strongestAxis.score})`, 72, 366);
  ctx.fillText(`Priority Gap: ${profile.weakestAxis.label} (${profile.weakestAxis.score})`, 72, 404);

  // Draw 6-axis radar on right side
  const cx = 920;
  const cy = 315;
  const r = 148;

  [0.33, 0.66, 1].forEach((lvl) => {
    ctx.beginPath();
    RADAR_AXES.forEach((_, idx) => {
      const a = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
      const x = cx + Math.cos(a) * r * lvl;
      const y = cy + Math.sin(a) * r * lvl;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  ctx.beginPath();
  profile.matrixValues.forEach((val, idx) => {
    const a = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
    const x = cx + Math.cos(a) * (r * (val / 100));
    const y = cy + Math.sin(a) * (r * (val / 100));
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(184, 245, 0, 0.24)';
  ctx.fill();
  ctx.strokeStyle = '#B8F500';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '600 16px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  RADAR_AXES.forEach((axis, idx) => {
    const a = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
    const x = cx + Math.cos(a) * (r + 34);
    const y = cy + Math.sin(a) * (r + 34);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(`${axis} ${Math.round(profile.matrixValues[idx])}`, x, y + 6);
  });
  ctx.textAlign = 'left';

  return exportCanvasImage(canvas, 'akfitness-strength-matrix.png', 'AKFitness Strength Matrix');
}
