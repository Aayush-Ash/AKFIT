import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Plus, RotateCw, X } from 'lucide-react';
import {
  MUSCLE_GROUPS,
  MUSCLE_ORDER,
  type ExerciseItem,
  type MuscleKey,
  type SplitExercise,
} from '../data/fitnessData';
import { Button, SectionHeader } from './ui';

interface MuscleLabProps {
  savedSplit: SplitExercise[];
  priorityMuscles?: MuscleKey[];
  onToggleExercise: (exercise: ExerciseItem) => void;
  onOpenSplit: () => void;
}

const BODY_SILHOUETTE_PATH =
  'M160 22 c15 0 23 11 23 26 c0 12 -6 21 -12 25 v15 l36 12 c12 4 21 15 24 29 l16 86 c2 11 -1 22 -8 24 c-7 2 -14 -4 -16 -14 l-14 -68 l-5 24 l4 78 l12 108 c2 18 1 42 -4 72 l4 30 c1 9 -6 14 -16 14 c-9 0 -15 -5 -16 -14 l-8 -76 l-15 -102 h-14 l-15 102 l-8 76 c-1 9 -7 14 -16 14 c-10 0 -17 -5 -16 -14 l4 -30 c-5 -30 -6 -54 -4 -72 l12 -108 l4 -78 l-5 -24 l-14 68 c-2 10 -9 16 -16 14 c-7 -2 -10 -13 -8 -24 l16 -86 c3 -14 12 -25 24 -29 l36 -12 v-15 c-6 -4 -12 -13 -12 -25 c0 -15 8 -26 23 -26 z';

export function MuscleLab({
  savedSplit,
  priorityMuscles,
  onToggleExercise,
  onOpenSplit,
}: MuscleLabProps) {
  const topPriority = priorityMuscles?.[0] ?? 'chest';
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleKey>(topPriority);
  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleKey | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [view, setView] = useState<'front' | 'back'>(
    MUSCLE_GROUPS[topPriority].primaryView
  );

  useEffect(() => {
    if (priorityMuscles && priorityMuscles.length > 0) {
      const first = priorityMuscles[0];
      setSelectedMuscle(first);
      setView(MUSCLE_GROUPS[first].primaryView);
    }
  }, [priorityMuscles]);

  useEffect(() => {
    if (!mobileSheetOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileSheetOpen]);

  const activeInfo = MUSCLE_GROUPS[selectedMuscle];
  const isPriorityFocus = priorityMuscles?.includes(selectedMuscle) ?? false;

  const handleSelectMuscle = (
    key: MuscleKey,
    autoFlip: boolean,
    openMobileSheet = false
  ) => {
    setSelectedMuscle(key);
    const targetView = MUSCLE_GROUPS[key].primaryView;
    if (autoFlip && !MUSCLE_GROUPS[key].anchor[view]) {
      setView(targetView);
    }
    if (openMobileSheet && typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSheetOpen(true);
    }
  };

  const muscleClass = (key: MuscleKey) => {
    const isSelected = selectedMuscle === key;
    const isHovered = hoveredMuscle === key;
    if (isSelected) {
      return 'fill-[#3F6212] dark:fill-[#B8F500] stroke-[#1A2E05] dark:stroke-[#E5FF7A] cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-[var(--akf-focus-ring)]';
    }
    if (isHovered) {
      return 'fill-[#0284C7]/65 dark:fill-[#38BDF8]/65 stroke-[#0284C7] dark:stroke-[#38BDF8] cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-[var(--akf-focus-ring)]';
    }
    return 'fill-slate-300/80 dark:fill-slate-800 stroke-slate-400/80 dark:stroke-slate-600 cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-[var(--akf-focus-ring)]';
  };

  const muscleSvgProps = (key: MuscleKey) => ({
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': `Inspect ${MUSCLE_GROUPS[key].name} (${MUSCLE_GROUPS[key].category})`,
    'aria-pressed': selectedMuscle === key,
    onClick: () => handleSelectMuscle(key, false, true),
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleSelectMuscle(key, false, true);
      }
    },
    onMouseEnter: () => setHoveredMuscle(key),
    onMouseLeave: () => setHoveredMuscle(null),
    className: muscleClass(key),
    strokeWidth: '1.3',
  });

  const activeAnchor = activeInfo.anchor[view];

  // Force-Length SVG Curve Path (260 x 96 viewBox)
  const forceCurveGeometry = useMemo(() => {
    const { stretched, midRange, shortened } = activeInfo.forceCurve;
    const toY = (v: number) => 80 - (v / 100) * 62;
    const y0 = toY(stretched);
    const y1 = toY(midRange);
    const y2 = toY(shortened);

    const linePath = `M 24 ${y0.toFixed(1)} C 75 ${y0.toFixed(1)}, 90 ${y1.toFixed(1)}, 130 ${y1.toFixed(1)} C 170 ${y1.toFixed(1)}, 185 ${y2.toFixed(1)}, 236 ${y2.toFixed(1)}`;
    const areaPath = `${linePath} L 236 84 L 24 84 Z`;
    const peakPoint =
      activeInfo.forceCurve.peakZone === 'Stretched'
        ? { x: 24, y: y0, label: `${stretched}%` }
        : activeInfo.forceCurve.peakZone === 'Mid-Range'
          ? { x: 130, y: y1, label: `${midRange}%` }
          : { x: 236, y: y2, label: `${shortened}%` };

    return { linePath, areaPath, points: [{ x: 24, y: y0 }, { x: 130, y: y1 }, { x: 236, y: y2 }], peakPoint };
  }, [activeInfo]);

  return (
    <section
      id="muscle-lab"
      className="py-16 sm:py-24 border-t border-slate-200 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <SectionHeader
          kicker="01. Anatomical Biomechanics Map"
          title="Explore every muscle group and force curve"
          subtitle="Tap any front or back muscle to inspect torque curves, recovery windows, and add movements to your split."
          action={
            <Button variant="secondary" size="md" onClick={onOpenSplit}>
              <span>Today&apos;s Split</span>
              <span className="font-mono text-xs tabular-nums text-[var(--akf-accent-text)] font-semibold">
                {savedSplit.length} {savedSplit.length === 1 ? 'movement' : 'movements'}
              </span>
            </Button>
          }
        />

        {/* Two-Zone Sandbox Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Zone: Interactive Anatomy Stage */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800/90 p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Anatomical view angle"
                className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800"
              >
                {(['front', 'back'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    role="tab"
                    aria-selected={view === side}
                    onClick={() => setView(side)}
                    className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      view === side
                        ? 'bg-[#B8F500] text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {side === 'front' ? 'Anterior (Front)' : 'Posterior (Back)'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setView((v) => (v === 'front' ? 'back' : 'front'))}
                aria-label="Rotate anatomical scan"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Flip</span>
              </button>
            </div>

            {/* 3D Animated SVG Stage */}
            <div className="relative flex-1 flex items-center justify-center my-4 min-h-[380px] sm:min-h-[430px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={view}
                  initial={{ opacity: 0, rotateY: view === 'front' ? -55 : 55, scale: 0.96 }}
                  animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                  exit={{ opacity: 0, rotateY: view === 'front' ? 55 : -55, scale: 0.96 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-[310px]"
                >
                  <svg
                    viewBox="0 0 320 500"
                    className="w-full h-auto block select-none"
                    role="img"
                    aria-label={`${view === 'front' ? 'Front' : 'Back'} interactive human muscle anatomy diagram`}
                  >
                    {/* Subtle anatomical measurement lines */}
                    <g className="stroke-slate-300/60 dark:stroke-slate-700/50" strokeWidth="0.75">
                      <line x1="160" y1="12" x2="160" y2="492" strokeDasharray="4 6" />
                      <line x1="36" y1="122" x2="284" y2="122" strokeDasharray="3 6" />
                      <line x1="36" y1="252" x2="284" y2="252" strokeDasharray="3 6" />
                      <line x1="36" y1="382" x2="284" y2="382" strokeDasharray="3 6" />
                    </g>

                    {/* Base Body Silhouette */}
                    <path
                      d={BODY_SILHOUETTE_PATH}
                      className="fill-slate-100 dark:fill-[#0B1018] stroke-slate-300 dark:stroke-slate-700"
                      strokeWidth="1.5"
                    />

                    {view === 'front' ? (
                      <>
                        {/* Shoulders / Deltoids */}
                        <g {...muscleSvgProps('shoulders')}>
                          <path d="M114 98 c-16 3 -25 14 -27 31 c6 9 16 13 26 10 c4 -14 5 -27 1 -41 z" />
                          <path d="M206 98 c16 3 25 14 27 31 c-6 9 -16 13 -26 10 c-4 -14 -5 -27 -1 -41 z" />
                        </g>

                        {/* Chest / Pectorals */}
                        <g {...muscleSvgProps('chest')}>
                          <path d="M118 104 c14 -3 28 -2 39 5 v40 c-13 6 -30 4 -40 -6 c-3 -13 -2 -26 1 -39 z" />
                          <path d="M202 104 c-14 -3 -28 -2 -39 5 v40 c13 6 30 4 40 -6 c3 -13 2 -26 -1 -39 z" />
                        </g>

                        {/* Biceps */}
                        <g {...muscleSvgProps('biceps')}>
                          <path d="M88 136 c10 2 18 0 22 -4 l-5 56 c-7 7 -17 6 -23 -2 z" />
                          <path d="M232 136 c-10 2 -18 0 -22 -4 l5 56 c7 7 17 6 23 -2 z" />
                        </g>

                        {/* Core / Abs & Obliques */}
                        <g {...muscleSvgProps('core')}>
                          <rect x="139" y="158" width="18" height="21" rx="5" />
                          <rect x="163" y="158" width="18" height="21" rx="5" />
                          <rect x="140" y="184" width="17" height="21" rx="5" />
                          <rect x="163" y="184" width="17" height="21" rx="5" />
                          <rect x="142" y="210" width="15" height="24" rx="5" />
                          <rect x="163" y="210" width="15" height="24" rx="5" />
                          <path d="M122 162 l12 4 l-2 60 l-12 -10 z" />
                          <path d="M198 162 l-12 4 l2 60 l12 -10 z" />
                        </g>

                        {/* Quads */}
                        <g {...muscleSvgProps('quads')}>
                          <path d="M121 256 c14 -4 26 -3 35 4 l-6 104 c-10 7 -22 6 -31 -3 c-4 -36 -3 -71 2 -105 z" />
                          <path d="M199 256 c-14 -4 -26 -3 -35 4 l6 104 c10 7 22 6 31 -3 c4 -36 3 -71 -2 -105 z" />
                        </g>

                        {/* Calves Anterior */}
                        <g {...muscleSvgProps('calves')}>
                          <path d="M121 386 c11 -4 21 -3 28 3 l-5 72 c-7 6 -15 5 -22 -2 c-4 -24 -4 -49 -1 -73 z" />
                          <path d="M199 386 c-11 -4 -21 -3 -28 3 l5 72 c7 6 15 5 22 -2 c4 -24 4 -49 1 -73 z" />
                        </g>
                      </>
                    ) : (
                      <>
                        {/* Rear Delts */}
                        <g {...muscleSvgProps('shoulders')}>
                          <path d="M114 98 c-16 3 -25 14 -27 31 c6 9 16 13 26 10 c4 -14 5 -27 1 -41 z" />
                          <path d="M206 98 c16 3 25 14 27 31 c-6 9 -16 13 -26 10 c-4 -14 -5 -27 -1 -41 z" />
                        </g>

                        {/* Back / Lats & Traps */}
                        <g {...muscleSvgProps('back')}>
                          <path d="M145 86 l15 10 l15 -10 l28 24 c-3 36 -10 74 -24 106 h-38 c-14 -32 -21 -70 -24 -106 z" />
                        </g>

                        {/* Triceps */}
                        <g {...muscleSvgProps('triceps')}>
                          <path d="M88 136 c10 2 18 0 22 -4 l-5 58 c-7 7 -17 6 -23 -2 z" />
                          <path d="M232 136 c-10 2 -18 0 -22 -4 l5 58 c7 7 17 6 23 -2 z" />
                        </g>

                        {/* Glutes */}
                        <g {...muscleSvgProps('glutes')}>
                          <path d="M122 228 c12 -6 26 -6 35 2 v46 c-13 9 -29 7 -38 -6 c-3 -14 -2 -29 3 -42 z" />
                          <path d="M198 228 c-12 -6 -26 -6 -35 2 v46 c13 9 29 7 38 -6 c3 -14 2 -29 -3 -42 z" />
                        </g>

                        {/* Hamstrings */}
                        <g {...muscleSvgProps('hamstrings')}>
                          <path d="M122 284 c12 3 24 3 34 -2 l-6 84 c-9 6 -20 5 -29 -3 c-3 -27 -2 -53 1 -79 z" />
                          <path d="M198 284 c-12 3 -24 3 -34 -2 l6 84 c9 6 20 5 29 -3 c3 -27 2 -53 -1 -79 z" />
                        </g>

                        {/* Calves Posterior */}
                        <g {...muscleSvgProps('calves')}>
                          <path d="M121 384 c12 -6 22 -5 29 4 l-6 74 c-8 7 -16 6 -23 -2 c-4 -25 -4 -50 0 -76 z" />
                          <path d="M199 384 c-12 -6 -22 -5 -29 4 l6 74 c8 7 16 6 23 -2 c4 -25 4 -50 0 -76 z" />
                        </g>
                      </>
                    )}

                    {/* Precision Leader Callout Line on Selected Muscle */}
                    {activeAnchor && (
                      <g className="pointer-events-none">
                        <circle
                          cx={activeAnchor.x}
                          cy={activeAnchor.y}
                          r="4.5"
                          className="fill-white dark:fill-[#090C11] stroke-[#4D7C0F] dark:stroke-[#B8F500]"
                          strokeWidth="2.5"
                        />
                        <polyline
                          points={`${activeAnchor.x},${activeAnchor.y} ${Math.min(266, activeAnchor.x + 30)},${activeAnchor.y - 18} 308,${activeAnchor.y - 18}`}
                          fill="none"
                          className="stroke-[#4D7C0F] dark:stroke-[#B8F500]"
                          strokeWidth="1.4"
                        />
                        <text
                          x="308"
                          y={activeAnchor.y - 24}
                          textAnchor="end"
                          className="fill-slate-900 dark:fill-white font-mono text-[10.5px] font-semibold"
                        >
                          {activeInfo.shortLabel}
                        </text>
                      </g>
                    )}
                  </svg>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Accessible Text-List Zone Selector (Keyboard & Screen-Reader Alternative) */}
            <div className="pt-4 border-t border-[var(--akf-border)] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--akf-text-muted)]">
                <span>ALL 10 MUSCLE ZONES (TEXT LIST)</span>
                <span className="lg:hidden">Tap any zone for details</span>
              </div>
              <div
                role="listbox"
                aria-label="Select muscle group"
                className="flex flex-wrap gap-1.5"
              >
                {MUSCLE_ORDER.map((key) => {
                  const isActive = key === selectedMuscle;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => handleSelectMuscle(key, true, true)}
                      className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-[var(--akf-radius-sm)] transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-[var(--akf-accent)] text-[var(--akf-accent-ink)] font-semibold'
                          : 'bg-[var(--akf-surface-muted)] text-[var(--akf-text-muted)] hover:text-[var(--akf-text)]'
                      }`}
                    >
                      {MUSCLE_GROUPS[key].shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Zone: Muscle Intelligence, Torque Curve & Exercises */}
          <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800/90 p-5 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeInfo.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col h-full justify-between gap-7"
              >
                {/* Header & Unboxed Metadata */}
                <div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-[#4D7C0F] dark:text-[#B8F500]">
                      {activeInfo.category}
                    </span>
                    {isPriorityFocus && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                          Priority Focus from Your Test
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>Recovery {activeInfo.recoveryHours}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeInfo.weeklySets} / wk</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeInfo.frequency}</span>
                  </div>

                  <h3 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">
                    {activeInfo.name}
                  </h3>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mt-1">
                    Primary Function: {activeInfo.action}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mt-2.5 max-w-2xl">
                    {activeInfo.description}
                  </p>
                </div>

                {/* Biomechanics Grid: Force-Length Torque Curve + Recruitment Profile */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-6 border-y border-slate-200 dark:border-slate-800">
                  {/* Live Torque-Length Curve SVG */}
                  <div>
                    <div className="flex items-baseline justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Length-Tension Force Curve
                      </span>
                      <span className="font-mono text-xs text-[#4D7C0F] dark:text-[#B8F500]">
                        Peak: {activeInfo.forceCurve.peakZone}
                      </span>
                    </div>

                    <svg
                      viewBox="0 0 260 104"
                      className="w-full h-auto block"
                      role="img"
                      aria-label={`Length-tension curve for ${activeInfo.name}, peaking at ${activeInfo.forceCurve.peakZone} position`}
                    >
                      <defs>
                        <linearGradient id="forceAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#B8F500" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#B8F500" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>

                      {/* Grid lines */}
                      <line x1="24" y1="24" x2="236" y2="24" className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 4" />
                      <line x1="24" y1="54" x2="236" y2="54" className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 4" />
                      <line x1="24" y1="84" x2="236" y2="84" className="stroke-slate-300 dark:stroke-slate-700" />

                      <path d={forceCurveGeometry.areaPath} fill="url(#forceAreaGrad)" />
                      <motion.path
                        d={forceCurveGeometry.linePath}
                        fill="none"
                        className="stroke-[#4D7C0F] dark:stroke-[#B8F500]"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        initial={{ pathLength: 0.2, opacity: 0.5 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      />

                      {forceCurveGeometry.points.map((pt, i) => (
                        <circle
                          key={i}
                          cx={pt.x}
                          cy={pt.y}
                          r="3.5"
                          className="fill-white dark:fill-[#11161F] stroke-[#0284C7] dark:stroke-[#38BDF8]"
                          strokeWidth="2"
                        />
                      ))}

                      {/* Highlighted Peak Marker */}
                      <circle
                        cx={forceCurveGeometry.peakPoint.x}
                        cy={forceCurveGeometry.peakPoint.y}
                        r="5.5"
                        className="fill-[#4D7C0F] dark:fill-[#B8F500] stroke-white dark:stroke-[#11161F]"
                        strokeWidth="2"
                      />

                      <g className="fill-slate-500 dark:fill-slate-400 font-mono text-[9.5px]">
                        <text x="24" y="99" textAnchor="start">Stretched</text>
                        <text x="130" y="99" textAnchor="middle">Mid-Range</text>
                        <text x="236" y="99" textAnchor="end">Shortened</text>
                      </g>
                    </svg>

                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                      {activeInfo.forceCurve.biomechanicsNote}
                    </p>
                  </div>

                  {/* Neuromuscular Load Bars */}
                  <div className="flex flex-col justify-between gap-3.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Neuromuscular Recruitment
                    </span>

                    {[
                      {
                        label: 'Primary Fiber Activation',
                        val: activeInfo.metrics.primaryRecruitment,
                        barClass: 'bg-[#3F6212] dark:bg-[#B8F500]',
                      },
                      {
                        label: 'Synergist Load Transfer',
                        val: activeInfo.metrics.synergistTransfer,
                        barClass: 'bg-[#0284C7] dark:bg-[#38BDF8]',
                      },
                      {
                        label: 'Systemic CNS Demand',
                        val: activeInfo.metrics.cnsDemand,
                        barClass: 'bg-[#E11D48] dark:bg-[#FB7185]',
                      },
                    ].map((row) => (
                      <div key={row.label}>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-600 dark:text-slate-400">{row.label}</span>
                          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {row.val}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: row.val / 100 }}
                            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                            style={{ transformOrigin: '0% 50%' }}
                            className={`h-full w-full rounded-full ${row.barClass}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Curated Exercise Prescription List */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Recommended Movements
                    </h4>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Click to add to Today&apos;s Split
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {activeInfo.exercises.map((ex) => {
                      const isAdded = savedSplit.some((item) => item.name === ex.name);
                      return (
                        <div
                          key={ex.id}
                          className="py-3.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <span className="font-semibold text-sm text-slate-900 dark:text-white">
                                {ex.name}
                              </span>
                              <span className="font-mono text-xs tabular-nums text-[#4D7C0F] dark:text-[#B8F500]">
                                {ex.setsReps}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                · Rest {ex.restSeconds}s
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                              {ex.cue}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => onToggleExercise(ex)}
                            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                              isAdded
                                ? 'bg-[#B8F500] text-slate-950'
                                : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#4D7C0F] dark:hover:border-[#B8F500]'
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>In Split</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add to Split</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sheet for quick muscle inspection without scrolling */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-muscle-sheet-title"
            className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/65 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileSheetOpen(false);
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-h-[82vh] overflow-y-auto rounded-t-2xl bg-[var(--akf-surface)] border-t border-[var(--akf-border)] p-5 pb-8 shadow-2xl space-y-4"
            >
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] font-semibold text-[var(--akf-accent-text)]">
                    {activeInfo.category} · Recovery {activeInfo.recoveryHours}
                  </div>
                  <h3
                    id="mobile-muscle-sheet-title"
                    className="font-display text-2xl font-bold text-[var(--akf-text)] mt-0.5"
                  >
                    {activeInfo.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close muscle details"
                  className="w-10 h-10 inline-flex items-center justify-center rounded-xl border border-[var(--akf-border)] text-[var(--akf-text-muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[var(--akf-text-muted)] leading-relaxed">
                {activeInfo.forceCurve.biomechanicsNote}
              </p>

              <div className="space-y-2.5">
                {activeInfo.exercises.map((ex) => {
                  const isAdded = savedSplit.some((item) => item.name === ex.name);
                  return (
                    <div
                      key={ex.id}
                      className="rounded-xl border border-[var(--akf-border)] bg-[var(--akf-surface-muted)] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--akf-text)] truncate">
                          {ex.name}
                        </div>
                        <div className="font-mono text-xs text-[var(--akf-text-muted)] mt-0.5">
                          {ex.setsReps} · Rest {ex.restSeconds}s
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleExercise(ex)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                          isAdded
                            ? 'bg-[var(--akf-accent)] text-[var(--akf-accent-ink)]'
                            : 'border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] text-[var(--akf-text)]'
                        }`}
                      >
                        {isAdded ? 'In Split' : '+ Add'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  setMobileSheetOpen(false);
                  onOpenSplit();
                }}
              >
                <span>Open Today&apos;s Split ({savedSplit.length})</span>
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
