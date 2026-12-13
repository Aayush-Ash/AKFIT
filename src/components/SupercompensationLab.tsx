import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Pause, Play, RotateCcw } from 'lucide-react';
import { SectionHeader } from './ui';

type RecoveryQuality = 'short' | 'baseline' | 'optimal';

interface RecoveryConfig {
  label: string;
  sleepTag: string;
  tauFatigue: number;
  gainMultiplier: number;
}

const RECOVERY_PRESETS: Record<RecoveryQuality, RecoveryConfig> = {
  short: {
    label: 'Short Sleep (6h)',
    sleepTag: '6.0 hrs sleep · Elevated cortisol',
    tauFatigue: 1.95,
    gainMultiplier: 0.72,
  },
  baseline: {
    label: 'Baseline (7.5h)',
    sleepTag: '7.5 hrs sleep · 1.8g/kg protein',
    tauFatigue: 1.35,
    gainMultiplier: 1.0,
  },
  optimal: {
    label: 'Optimal (8.5h+)',
    sleepTag: '8.5+ hrs sleep · High glycogen',
    tauFatigue: 0.98,
    gainMultiplier: 1.22,
  },
};

// Coordinate space constants
const X_START = 56;
const X_END = 612;
const Y_BASELINE = 174;
const MAX_DAYS = 6;

function dayToX(day: number) {
  return X_START + (day / MAX_DAYS) * (X_END - X_START);
}

/**
 * Banister Fitness–Fatigue impulse-response model
 * Returns fitness gain (+), acute fatigue (-), and net performance relative to 0 baseline.
 */
function evaluateBanister(day: number, rpe: number, recovery: RecoveryQuality) {
  const cfg = RECOVERY_PRESETS[recovery];
  const load = (rpe - 4.2) / 5.8; // normalized intensity ~0.14..1.0
  const overreachPenalty = Math.max(0, rpe - 8.5) * 0.42;

  // Positive fitness trace decays slowly over ~5.5 days
  const fitnessAmp = (26 + load * 42) * cfg.gainMultiplier * (1 - overreachPenalty * 0.45);
  const fitness = fitnessAmp * Math.exp(-day / 4.8) * (1 - Math.exp(-day / 0.45));

  // Acute fatigue spikes immediately after session and decays faster based on sleep quality
  const fatigueAmp = (22 + Math.pow(load, 1.35) * 86) * (1 + overreachPenalty * 0.55);
  const fatigue = fatigueAmp * Math.exp(-day / cfg.tauFatigue) * (1 - Math.exp(-day / 0.14));

  const net = fitness - fatigue;
  return { fitness, fatigue, net };
}

interface SupercompensationLabProps {
  initialRpe?: number;
  initialRecovery?: RecoveryQuality;
}

export function SupercompensationLab({
  initialRpe = 8.0,
  initialRecovery = 'baseline',
}: SupercompensationLabProps) {
  const [rpe, setRpe] = useState(initialRpe);
  const [recovery, setRecovery] = useState<RecoveryQuality>(initialRecovery);
  const [cursorDay, setCursorDay] = useState(2.8);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showPlainGuide, setShowPlainGuide] = useState(false);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    setRpe(initialRpe);
  }, [initialRpe]);

  useEffect(() => {
    setRecovery(initialRecovery);
  }, [initialRecovery]);

  // Sample 96 smooth points across Day 0..6
  const simulation = useMemo(() => {
    const steps = 96;
    const samples: { day: number; x: number; fitY: number; fatY: number; netY: number; net: number }[] = [];

    let dip = { day: 0, net: 0, x: X_START, y: Y_BASELINE };
    let peak = { day: 0, net: -999, x: X_START, y: Y_BASELINE };

    for (let i = 0; i <= steps; i++) {
      const day = (i / steps) * MAX_DAYS;
      const { fitness, fatigue, net } = evaluateBanister(day, rpe, recovery);
      const x = dayToX(day);
      const fitY = Y_BASELINE - fitness * 1.45;
      const fatY = Y_BASELINE + fatigue * 1.05;
      const netY = Y_BASELINE - net * 1.55;

      samples.push({ day, x, fitY, fatY, netY, net });

      if (net < dip.net && day < 2.6) {
        dip = { day, net, x, y: netY };
      }
      if (net > peak.net && day > 0.6) {
        peak = { day, net, x, y: netY };
      }
    }

    const toPath = (key: 'fitY' | 'fatY' | 'netY') =>
      samples
        .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${s.x.toFixed(1)} ${s[key].toFixed(1)}`)
        .join(' ');

    // Build shaded gain polygon strictly where net > 0
    const gainPoints = samples.map((s) => `${s.x.toFixed(1)},${Math.min(Y_BASELINE, s.netY).toFixed(1)}`);
    const gainAreaPath = `M ${X_START} ${Y_BASELINE} L ${gainPoints.join(' L ')} L ${X_END} ${Y_BASELINE} Z`;

    return {
      fitnessPath: toPath('fitY'),
      fatiguePath: toPath('fatY'),
      netPath: toPath('netY'),
      gainAreaPath,
      dip,
      peak,
    };
  }, [rpe, recovery]);

  // Smooth 7-day timeline playback
  useEffect(() => {
    if (!isPlaying) return;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      setCursorDay((prev) => {
        const next = prev + dt * 1.15;
        if (next >= MAX_DAYS) {
          setIsPlaying(false);
          return MAX_DAYS;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isPlaying]);

  const currentEval = useMemo(
    () => evaluateBanister(cursorDay, rpe, recovery),
    [cursorDay, rpe, recovery]
  );

  const cursorX = dayToX(cursorDay);
  const cursorY = Y_BASELINE - currentEval.net * 1.55;

  const phaseInfo = useMemo(() => {
    if (cursorDay < 0.35) {
      return {
        status: 'Training Stimulus',
        toneClass: 'text-[#0284C7] dark:text-[#38BDF8]',
        detail: 'Mechanical tension and metabolic stress initiate muscle protein synthesis signaling.',
      };
    }
    if (currentEval.net < -6) {
      return {
        status: 'Acute Fatigue Dip',
        toneClass: 'text-[#E11D48] dark:text-[#FB7185]',
        detail: 'Glycogen depletion and neuromuscular fatigue temporarily suppress peak force output.',
      };
    }
    if (currentEval.net >= -6 && currentEval.net < 4 && cursorDay < simulation.peak.day) {
      return {
        status: 'Restoration Phase',
        toneClass: 'text-amber-600 dark:text-amber-400',
        detail: 'Tissue remodeling clears residual fatigue as performance returns toward baseline.',
      };
    }
    if (currentEval.net >= 4 && Math.abs(cursorDay - simulation.peak.day) <= 1.2) {
      return {
        status: 'Supercompensation Window',
        toneClass: 'text-[#4D7C0F] dark:text-[#B8F500]',
        detail: 'Optimal window to reload this muscle group and stack progressive overload.',
      };
    }
    return {
      status: 'Gradual Decay Toward Baseline',
      toneClass: 'text-slate-600 dark:text-slate-300',
      detail: 'If no new stimulus arrives, peak adaptation slowly tapers back toward starting baseline.',
    };
  }, [cursorDay, currentEval.net, simulation.peak.day]);

  const projectedGainPct = Math.max(0.4, simulation.peak.net * 0.14).toFixed(1);
  const optimalRetrainHours = Math.round(simulation.peak.day * 24);

  const handlePlayToggle = () => {
    if (!isPlaying && cursorDay >= MAX_DAYS - 0.05) {
      setCursorDay(0);
    }
    setIsPlaying((p) => !p);
  };

  return (
    <section
      id="recovery"
      className="py-16 sm:py-24 border-t border-slate-200 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeader
          kicker="02. Fitness–Fatigue Impulse Model"
          title="Simulate your 7-day supercompensation wave"
          subtitle="Adjust session intensity (RPE) and sleep recovery to pinpoint your peak retrain window."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Interactive Wave Stage */}
          <div className="lg:col-span-8 flex flex-col justify-between rounded-[var(--akf-radius-lg)] bg-[var(--akf-surface)] border border-[var(--akf-border)] p-5 sm:p-7">
            {/* Legend & Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--akf-border)]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--akf-text-secondary)]">
                <span className="inline-flex items-center gap-2 font-medium">
                  <span className="w-5 h-0.5 bg-[#3F6212] dark:bg-[#B8F500] rounded-full" />
                  Net Performance
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-5 h-0.5 border-t-2 border-dashed border-[#0284C7] dark:border-[#38BDF8]" />
                  Fitness Gain
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-5 h-0.5 border-t-2 border-dashed border-[#E11D48] dark:border-[#FB7185]" />
                  Acute Fatigue
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePlayToggle}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-semibold rounded-[var(--akf-radius-sm)] bg-[var(--akf-accent)] text-[var(--akf-accent-ink)] hover:bg-[var(--akf-accent-hover)] border border-[#4D7C0F]/30 dark:border-transparent transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play 7-Day Cycle'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCursorDay(0);
                  }}
                  aria-label="Reset timeline cursor to Day 0"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] text-[var(--akf-text-secondary)] hover:border-[var(--akf-accent-border)] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Interactive SVG Wave */}
            <div className="my-4">
              <svg
                viewBox="0 0 640 315"
                className="w-full h-auto block select-none"
                role="img"
                aria-label="Banister fitness-fatigue and supercompensation curve diagram"
              >
                <defs>
                  <linearGradient id="supercompArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#B8F500" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#B8F500" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Coordinate Grid */}
                {[58, 116, 232, 276].map((y) => (
                  <line
                    key={y}
                    x1={X_START}
                    y1={y}
                    x2={X_END}
                    y2={y}
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeDasharray="3 6"
                  />
                ))}

                {/* Y Axis */}
                <line
                  x1={X_START}
                  y1="30"
                  x2={X_START}
                  y2="282"
                  className="stroke-slate-300 dark:stroke-slate-700"
                />

                {/* Baseline Zero Line */}
                <line
                  x1={X_START}
                  y1={Y_BASELINE}
                  x2={X_END}
                  y2={Y_BASELINE}
                  className="stroke-slate-400 dark:stroke-slate-500"
                  strokeDasharray="6 5"
                  strokeWidth="1.25"
                />
                <text
                  x={X_START - 8}
                  y={Y_BASELINE + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
                >
                  0%
                </text>
                <text
                  x={X_START - 8}
                  y="62"
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[9.5px]"
                >
                  +Gain
                </text>
                <text
                  x={X_START - 8}
                  y="272"
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[9.5px]"
                >
                  -Dip
                </text>

                {/* Shaded Supercompensation Region */}
                <path d={simulation.gainAreaPath} fill="url(#supercompArea)" />

                {/* Component Curves: Fitness & Fatigue */}
                <path
                  d={simulation.fitnessPath}
                  fill="none"
                  className="stroke-[#0284C7] dark:stroke-[#38BDF8]"
                  strokeWidth="1.75"
                  strokeDasharray="5 5"
                  opacity="0.8"
                />
                <path
                  d={simulation.fatiguePath}
                  fill="none"
                  className="stroke-[#E11D48] dark:stroke-[#FB7185]"
                  strokeWidth="1.75"
                  strokeDasharray="5 5"
                  opacity="0.75"
                />

                {/* Primary Net Performance Wave */}
                <path
                  d={simulation.netPath}
                  fill="none"
                  className="stroke-[#3F6212] dark:stroke-[#B8F500]"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Peak Marker & Callout */}
                <circle
                  cx={simulation.peak.x}
                  cy={simulation.peak.y}
                  r="5.5"
                  className="fill-[#3F6212] dark:fill-[#B8F500] stroke-white dark:stroke-[#11161F]"
                  strokeWidth="2"
                />
                <text
                  x={simulation.peak.x}
                  y={Math.max(24, simulation.peak.y - 14)}
                  textAnchor="middle"
                  className="fill-[#3F6212] dark:fill-[#B8F500] font-mono text-[10.5px] font-semibold"
                >
                  Peak · {optimalRetrainHours}h
                </text>

                {/* Dip Marker */}
                <circle
                  cx={simulation.dip.x}
                  cy={simulation.dip.y}
                  r="4.5"
                  className="fill-[#E11D48] dark:fill-[#FB7185] stroke-white dark:stroke-[#11161F]"
                  strokeWidth="2"
                />

                {/* Interactive Timeline Scrubber Line & Active Node */}
                <line
                  x1={cursorX}
                  y1="30"
                  x2={cursorX}
                  y2="282"
                  className="stroke-slate-900/40 dark:stroke-white/40"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={cursorX}
                  cy={cursorY}
                  r="7"
                  className="fill-slate-900 dark:fill-white stroke-[#3F6212] dark:stroke-[#B8F500]"
                  strokeWidth="2.5"
                />

                {/* X-Axis Day Ticks */}
                {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                  <text
                    key={day}
                    x={dayToX(day)}
                    y="304"
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-400 font-mono text-[11.5px] font-medium"
                  >
                    D{day}
                  </text>
                ))}
              </svg>
            </div>

            {/* Interactive Day Timeline Scrubber */}
            <div className="pt-4 border-t border-[var(--akf-border)] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="day-scrubber" className="font-medium text-[var(--akf-text-secondary)]">
                  Inspect Timeline Day
                </label>
                <span className="font-mono font-semibold tabular-nums text-[var(--akf-text)]">
                  Day {cursorDay.toFixed(1)} ({Math.round(cursorDay * 24)} hrs post-session)
                </span>
              </div>
              <input
                id="day-scrubber"
                type="range"
                min={0}
                max={6}
                step={0.1}
                value={cursorDay}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCursorDay(parseFloat(e.target.value));
                }}
                className="akf-slider"
              />
            </div>

            {/* Plain-Language Guide Disclosure */}
            <div className="mt-4 pt-3 border-t border-[var(--akf-border)]">
              <button
                type="button"
                onClick={() => setShowPlainGuide((v) => !v)}
                aria-expanded={showPlainGuide}
                className="w-full min-h-[40px] flex items-center justify-between text-xs font-medium text-[var(--akf-text-secondary)] hover:text-[var(--akf-text)] cursor-pointer"
              >
                <span>What does this curve mean in plain English?</span>
                {showPlainGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showPlainGuide && (
                <p className="mt-1.5 text-xs text-[var(--akf-text-muted)] leading-relaxed">
                  Hard training creates both lasting strength gains (blue) and temporary fatigue (red). Fatigue drops faster than fitness does—so once fatigue clears, your readiness briefly rises above your old baseline (the green peak). Retraining right around that peak builds strength fastest without burning out.
                </p>
              )}
            </div>
          </div>

          {/* Right Control & Interpretation Deck */}
          <div className="lg:col-span-4 flex flex-col justify-between rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800/90 p-5 sm:p-7 gap-6">
            <div className="space-y-6">
              {/* Intensity Control */}
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="rpe-slider" className="font-semibold text-slate-900 dark:text-white">
                    Session Intensity (RPE)
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500]">
                    RPE {rpe.toFixed(1)} / 10
                  </span>
                </div>
                <input
                  id="rpe-slider"
                  type="range"
                  min={5}
                  max={10}
                  step={0.5}
                  value={rpe}
                  onChange={(e) => setRpe(parseFloat(e.target.value))}
                  className="akf-slider"
                />
                <div className="flex justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  <span>5.0 Deload</span>
                  <span>8.0 Target</span>
                  <span>10.0 Max</span>
                </div>
              </div>

              {/* Recovery Quality Segmented Selector */}
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                  Sleep &amp; Nutrition Quality
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {(Object.keys(RECOVERY_PRESETS) as RecoveryQuality[]).map((key) => {
                    const isActive = key === recovery;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setRecovery(key)}
                        className={`flex items-center justify-between px-3.5 py-2.5 text-left rounded-xl border transition-colors ${
                          isActive
                            ? 'border-[#4D7C0F] dark:border-[#B8F500] bg-[#B8F500]/12 text-slate-950 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <span className="text-xs font-semibold">{RECOVERY_PRESETS[key].label}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {key === 'short' ? 'Slow' : key === 'baseline' ? 'Normal' : 'Fast'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Actionable "What should I do today?" Takeaway */}
              <div className="rounded-[var(--akf-radius-md)] border border-[var(--akf-accent-border)]/45 bg-[var(--akf-accent-soft)] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--akf-accent-text)]">
                  <Compass className="w-3.5 h-3.5" />
                  <span>What should I do today? (Day {cursorDay.toFixed(1)})</span>
                </div>
                <div className={`text-sm font-semibold ${phaseInfo.toneClass}`}>
                  {phaseInfo.status}
                </div>
                <p className="text-xs text-[var(--akf-text-secondary)] leading-relaxed">
                  {phaseInfo.detail}
                </p>
              </div>
            </div>

            {/* Summary Outputs */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Optimal Retrain</div>
                <div className="font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {optimalRetrainHours} hrs
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Peak Gain</div>
                <div className="font-mono text-xl font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500] mt-0.5">
                  +{projectedGainPct}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
