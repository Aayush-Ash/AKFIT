import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { RADAR_AXES, RADAR_MODES, type RadarModeKey } from '../data/fitnessData';
import type { AssessmentProfile } from '../utils/assessmentScoring';

type ActiveRadarTab = 'personal' | RadarModeKey;

interface PerformanceRadarProps {
  profile: AssessmentProfile | null;
}

const CX = 150;
const CY = 144;
const RADIUS = 98;
const LEVELS = [0.25, 0.5, 0.75, 1];

function polarPoint(index: number, total: number, radius: number) {
  const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
  return {
    x: CX + Math.cos(angle) * radius,
    y: CY + Math.sin(angle) * radius,
  };
}

export function PerformanceRadar({ profile }: PerformanceRadarProps) {
  const [mode, setMode] = useState<ActiveRadarTab>(
    profile ? 'personal' : 'hypertrophy'
  );
  const [hoveredAxis, setHoveredAxis] = useState<number | null>(null);

  const initialVals = profile
    ? [...profile.matrixValues]
    : [...RADAR_MODES.hypertrophy.values];

  const [displayValues, setDisplayValues] = useState<number[]>(initialVals);
  const animRef = useRef<number>(0);
  const currentRef = useRef<number[]>(initialVals);

  // Switch automatically to Personal Matrix whenever a fresh assessment finishes
  useEffect(() => {
    if (profile) {
      setMode('personal');
    }
  }, [profile?.completedAt]);

  const targetValues = useMemo(() => {
    if (mode === 'personal' && profile) {
      return [...profile.matrixValues];
    }
    const presetKey: RadarModeKey = mode === 'personal' ? 'hypertrophy' : mode;
    return [...RADAR_MODES[presetKey].values];
  }, [mode, profile]);

  useEffect(() => {
    const startValues = [...currentRef.current];
    const duration = 380;
    const startTime = performance.now();

    cancelAnimationFrame(animRef.current);

    const step = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - elapsed, 3);
      const next = startValues.map((s, i) => s + (targetValues[i] - s) * ease);
      currentRef.current = next;
      setDisplayValues(next);
      if (elapsed < 1) {
        animRef.current = requestAnimationFrame(step);
      }
    };

    animRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animRef.current);
  }, [targetValues]);

  const vertices = useMemo(
    () =>
      displayValues.map((val, idx) =>
        polarPoint(idx, RADAR_AXES.length, (val / 100) * RADIUS)
      ),
    [displayValues]
  );

  const polygonPoints = useMemo(
    () => vertices.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
    [vertices]
  );

  const polygonPath = useMemo(() => {
    if (!vertices.length) return '';
    return (
      vertices
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ') + ' Z'
    );
  }, [vertices]);

  // Dashed goal benchmark polygon when viewing My Matrix
  const goalOverlayPoints = useMemo(() => {
    if (mode !== 'personal' || !profile) return null;
    const goalVals = RADAR_MODES[profile.recommendedMode].values;
    return goalVals
      .map((val, idx) => {
        const p = polarPoint(idx, RADAR_AXES.length, (val / 100) * RADIUS);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');
  }, [mode, profile]);

  const activePreset =
    mode === 'personal'
      ? RADAR_MODES[profile?.recommendedMode ?? 'hypertrophy']
      : RADAR_MODES[mode];

  const tabs: { key: ActiveRadarTab; label: string }[] = profile
    ? [
        { key: 'personal', label: 'My Matrix' },
        { key: 'hypertrophy', label: 'Hypertrophy' },
        { key: 'strength', label: 'Strength' },
        { key: 'conditioning', label: 'Conditioning' },
        { key: 'athletic', label: 'Athletic' },
      ]
    : (Object.keys(RADAR_MODES) as RadarModeKey[]).map((key) => ({
        key,
        label: RADAR_MODES[key].label,
      }));

  return (
    <div className="flex flex-col justify-between h-full rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800/90 p-5 sm:p-7">
      {/* Header & Mode Selector */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'personal' && profile
                ? `Your Athlete Matrix · ${profile.overallScore}/100`
                : 'Adaptation Matrix'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mode === 'personal' && profile
                ? `Scored from your test · dashed outline shows ${activePreset.label} target`
                : 'Compare target profiles across six physiological capacities'}
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
            {mode === 'personal' && profile
              ? profile.tierTitle
              : `Tempo ${activePreset.tempo}`}
          </span>
        </div>

        {/* Interactive Segmented Control */}
        <div
          role="tablist"
          aria-label="Matrix profiles"
          className={`grid gap-1 p-1 mt-4 rounded-xl bg-slate-100 dark:bg-[#090C11] border border-slate-200/80 dark:border-slate-800 ${
            profile ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {tabs.map((tab) => {
            const isSelected = tab.key === mode;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setMode(tab.key)}
                className={`relative px-2 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4D7C0F] dark:focus-visible:outline-[#B8F500] ${
                  isSelected
                    ? 'text-slate-950 dark:text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="radar-mode-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-[#B8F500] shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SVG Morphing Radar Diagram */}
      <div className="relative my-3 flex items-center justify-center">
        <svg
          viewBox="0 0 300 288"
          className="w-full max-w-[340px] h-auto overflow-visible"
          role="img"
          aria-label="Interactive physiological performance matrix radar chart"
        >
          <defs>
            <linearGradient id="akfRadarFill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#B8F500" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.16" />
            </linearGradient>
          </defs>

          {/* Concentric Hexagonal Web */}
          {LEVELS.map((lvl) => {
            const pts = RADAR_AXES.map((_, idx) => {
              const p = polarPoint(idx, RADAR_AXES.length, RADIUS * lvl);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            }).join(' ');
            return (
              <polygon
                key={lvl}
                points={pts}
                fill="none"
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth={lvl === 1 ? 1.25 : 1}
              />
            );
          })}

          {[50, 100].map((tick) => (
            <text
              key={tick}
              x={CX + 5}
              y={CY - (tick / 100) * RADIUS + 3}
              className="fill-slate-400 dark:fill-slate-600 font-mono text-[8.5px]"
            >
              {tick}
            </text>
          ))}

          {/* Spokes */}
          {RADAR_AXES.map((_, idx) => {
            const outer = polarPoint(idx, RADAR_AXES.length, RADIUS);
            return (
              <line
                key={idx}
                x1={CX}
                y1={CY}
                x2={outer.x}
                y2={outer.y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
            );
          })}

          {/* Dashed Goal Target Reference Polygon (Personal mode only) */}
          {goalOverlayPoints && (
            <polygon
              points={goalOverlayPoints}
              fill="none"
              className="stroke-[#0284C7]/65 dark:stroke-[#38BDF8]/60"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              strokeLinejoin="round"
            />
          )}

          {/* Active Morphing Polygon */}
          <polygon
            points={polygonPoints}
            fill="url(#akfRadarFill)"
            className="stroke-[#4D7C0F] dark:stroke-[#B8F500]"
            strokeWidth="2.25"
            strokeLinejoin="round"
          />

          {/* Orbital Signal Dot */}
          <circle r="3" className="fill-[#0284C7] dark:fill-[#38BDF8]">
            <animateMotion dur="7s" repeatCount="indefinite" path={polygonPath} />
          </circle>

          {/* Interactive Vertices & Labels */}
          {RADAR_AXES.map((axis, idx) => {
            const pt = vertices[idx];
            const labelPt = polarPoint(idx, RADAR_AXES.length, RADIUS + 24);
            const isHovered = hoveredAxis === idx;
            const roundedVal = Math.round(displayValues[idx]);

            return (
              <g
                key={axis}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredAxis(idx)}
                onMouseLeave={() => setHoveredAxis(null)}
                onClick={() => setHoveredAxis(isHovered ? null : idx)}
              >
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : 4.2}
                  className="fill-[#4D7C0F] dark:fill-[#B8F500] stroke-white dark:stroke-[#11161F] transition-all duration-150"
                  strokeWidth="2"
                />
                <text
                  x={labelPt.x}
                  y={labelPt.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className={`text-[11px] font-medium transition-colors ${
                    isHovered
                      ? 'fill-slate-950 dark:fill-white font-semibold'
                      : 'fill-slate-600 dark:fill-slate-400'
                  }`}
                >
                  {axis}
                </text>
                <text
                  x={labelPt.x}
                  y={labelPt.y + 13}
                  textAnchor="middle"
                  className="font-mono text-[10px] fill-[#4D7C0F] dark:fill-[#B8F500] font-semibold"
                >
                  {roundedVal}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Concrete Training Prescription Footer */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        {mode === 'personal' && profile ? (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {profile.tierSubtitle}
            </p>
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Start RPE</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  RPE {profile.startingRpe.toFixed(1)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Strongest</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5 truncate">
                  {profile.strongestAxis.label}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Priority Gap</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500] mt-0.5 truncate">
                  {profile.weakestAxis.label}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {activePreset.summary}
            </p>
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Rep Range</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {activePreset.repRange}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Rest Interval</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {activePreset.restWindow}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Weekly Volume</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[#4D7C0F] dark:text-[#B8F500] mt-0.5">
                  {activePreset.weeklySets}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
