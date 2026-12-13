import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ClipboardCheck, Share2 } from 'lucide-react';
import { RADAR_AXES, RADAR_MODES, type RadarModeKey } from '../data/fitnessData';
import type { AssessmentProfile } from '../utils/assessmentScoring';
import { generateAssessmentShareCard } from '../utils/shareCardCanvas';
import { Button, Card, Tabs } from './ui';

type ActiveRadarTab = 'personal' | RadarModeKey;

interface PerformanceRadarProps {
  profile: AssessmentProfile | null;
  onStartAssessment?: () => void;
  onNotify?: (msg: string) => void;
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

export function PerformanceRadar({
  profile,
  onStartAssessment,
  onNotify,
}: PerformanceRadarProps) {
  const [mode, setMode] = useState<ActiveRadarTab>(
    profile ? 'personal' : 'hypertrophy'
  );
  const [hoveredAxis, setHoveredAxis] = useState<number | null>(null);
  const [sharingCard, setSharingCard] = useState(false);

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
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    cancelAnimationFrame(animRef.current);

    if (prefersReduced) {
      currentRef.current = targetValues;
      setDisplayValues(targetValues);
      return;
    }

    const duration = 380;
    const startTime = performance.now();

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
    <Card padding="lg" className="flex flex-col justify-between h-full">
      {/* Header & Mode Selector */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[var(--akf-border)]">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--akf-text)]">
              {mode === 'personal' && profile
                ? `Your Athlete Matrix · ${profile.overallScore}/100`
                : 'Adaptation Matrix'}
            </h2>
            <p className="text-xs text-[var(--akf-text-muted)] mt-0.5">
              {mode === 'personal' && profile
                ? `Scored from your test · dashed outline shows ${activePreset.label} target`
                : 'Compare benchmark profiles across six training capacities'}
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[var(--akf-text-secondary)]">
            {mode === 'personal' && profile
              ? profile.tierTitle
              : `Tempo ${activePreset.tempo}`}
          </span>
        </div>

        {/* Standardized Interactive Tabs */}
        <Tabs
          options={tabs}
          value={mode}
          onChange={setMode}
          ariaLabel="Matrix profiles"
          layoutId="radar-mode-indicator"
          className={`w-full mt-4 ${
            profile ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        />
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
              className="fill-slate-500 dark:fill-slate-500 font-mono text-[8.5px]"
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
              className="stroke-[#0284C7]/70 dark:stroke-[#38BDF8]/65"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              strokeLinejoin="round"
            />
          )}

          {/* Active Morphing Polygon */}
          <polygon
            points={polygonPoints}
            fill="url(#akfRadarFill)"
            className="stroke-[#3F6212] dark:stroke-[#B8F500]"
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
                  className="fill-[#3F6212] dark:fill-[#B8F500] stroke-white dark:stroke-[#11161F] transition-all duration-150"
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
                  className="font-mono text-[10px] fill-[#3F6212] dark:fill-[#B8F500] font-semibold"
                >
                  {roundedVal}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Concrete Training Prescription Footer + Plain-Language Takeaway */}
      <div className="pt-4 border-t border-[var(--akf-border)] space-y-3.5">
        {mode === 'personal' && profile ? (
          <>
            <div className="rounded-[var(--akf-radius-md)] bg-[var(--akf-accent-soft)] border border-[var(--akf-accent-border)]/40 px-3.5 py-2.5 text-xs text-[var(--akf-text-secondary)] leading-relaxed">
              <strong className="font-mono text-[var(--akf-accent-text)] uppercase">
                Today&apos;s focus:
              </strong>{' '}
              Prioritize <strong className="text-[var(--akf-text)]">{profile.weakestAxis.label}</strong> work early in the session at{' '}
              <strong className="font-mono text-[var(--akf-text)]">RPE {profile.startingRpe.toFixed(1)}</strong> to close the gap toward your {activePreset.label} benchmark.
            </div>
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <div className="text-xs text-[var(--akf-text-muted)]">Start RPE</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[var(--akf-text)] mt-0.5">
                  RPE {profile.startingRpe.toFixed(1)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--akf-text-muted)]">Strongest</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[var(--akf-text)] mt-0.5 truncate">
                  {profile.strongestAxis.label}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--akf-text-muted)]">Priority Gap</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[var(--akf-accent-text)] mt-0.5 truncate">
                  {profile.weakestAxis.label}
                </div>
              </div>
            </div>
            <div className="pt-1">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                disabled={sharingCard}
                onClick={async () => {
                  setSharingCard(true);
                  try {
                    const outcome = await generateAssessmentShareCard(profile);
                    onNotify?.(
                      outcome === 'shared'
                        ? 'Shared your Strength Matrix card'
                        : 'Downloaded Strength Matrix PNG card'
                    );
                  } catch {
                    onNotify?.('Could not render Matrix card');
                  } finally {
                    setSharingCard(false);
                  }
                }}
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{sharingCard ? 'Rendering PNG...' : 'Share Matrix Card'}</span>
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-[var(--akf-text-secondary)] leading-relaxed">
              {activePreset.summary}
            </p>
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <div className="text-xs text-[var(--akf-text-muted)]">Rep Range</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[var(--akf-text)] mt-0.5">
                  {activePreset.repRange}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--akf-text-muted)]">Rest Interval</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[var(--akf-text)] mt-0.5">
                  {activePreset.restWindow}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--akf-text-muted)]">Weekly Volume</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[var(--akf-accent-text)] mt-0.5">
                  {activePreset.weeklySets}
                </div>
              </div>
            </div>

            {!profile && onStartAssessment && (
              <div className="mt-2 rounded-[var(--akf-radius-md)] border border-dashed border-[var(--akf-border-strong)] bg-[var(--akf-surface-muted)] px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs text-[var(--akf-text-secondary)]">
                  <ClipboardCheck className="w-4 h-4 text-[var(--akf-accent-text)] shrink-0" />
                  <span>No personal score yet — unlock your custom 6-axis matrix.</span>
                </div>
                <Button variant="secondary" size="sm" onClick={onStartAssessment}>
                  <span>Assess Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
