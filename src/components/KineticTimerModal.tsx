import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';

export type TimerPresetKey = 'hiit' | 'tabata' | 'rest60' | 'rest90' | 'rest120';

interface TimerPreset {
  label: string;
  work: number;
  rest: number;
  modeLabel: string;
}

const PRESETS: Record<TimerPresetKey, TimerPreset> = {
  hiit: { label: 'HIIT 40/20', work: 40, rest: 20, modeLabel: 'Work' },
  tabata: { label: 'Tabata 20/10', work: 20, rest: 10, modeLabel: 'Work' },
  rest60: { label: 'Rest 60s', work: 60, rest: 0, modeLabel: 'Rest' },
  rest90: { label: 'Rest 90s', work: 90, rest: 0, modeLabel: 'Rest' },
  rest120: { label: 'Rest 120s', work: 120, rest: 0, modeLabel: 'Rest' },
};

const RING_RADIUS = 96;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

interface KineticTimerModalProps {
  isOpen: boolean;
  initialPreset?: TimerPresetKey;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function KineticTimerModal({
  isOpen,
  initialPreset = 'hiit',
  onClose,
  onNotify,
}: KineticTimerModalProps) {
  const [presetKey, setPresetKey] = useState<TimerPresetKey>(initialPreset);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [remaining, setRemaining] = useState(PRESETS[initialPreset].work);
  const [total, setTotal] = useState(PRESETS[initialPreset].work);
  const [round, setRound] = useState(1);
  const [muted, setMuted] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const playTone = useCallback(
    (freq: number, duration = 0.14) => {
      if (muted) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.11, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // Ignore if audio context is unavailable
      }
    },
    [muted]
  );

  // Sync preset if opened with a specific rest timer
  useEffect(() => {
    if (isOpen) {
      setPresetKey(initialPreset);
      setRunning(false);
      setPhase('work');
      setRemaining(PRESETS[initialPreset].work);
      setTotal(PRESETS[initialPreset].work);
      setRound(1);
    }
  }, [isOpen, initialPreset]);

  const applyPreset = (key: TimerPresetKey) => {
    setPresetKey(key);
    setRunning(false);
    setPhase('work');
    setRemaining(PRESETS[key].work);
    setTotal(PRESETS[key].work);
    setRound(1);
  };

  const resetTimer = () => {
    setRunning(false);
    setPhase('work');
    setRemaining(PRESETS[presetKey].work);
    setTotal(PRESETS[presetKey].work);
    setRound(1);
  };

  // Interval countdown
  useEffect(() => {
    if (!running) return;

    const id = window.setInterval(() => {
      setRemaining((prev) => {
        const next = prev - 1;
        if (next > 0 && next <= 3) {
          playTone(540, 0.08);
        }
        if (next <= 0) {
          const cfg = PRESETS[presetKey];
          if (cfg.rest === 0) {
            playTone(960, 0.3);
            setRunning(false);
            onNotify('Rest interval complete — ready for next set.');
            setTotal(cfg.work);
            return cfg.work;
          }
          if (phase === 'work') {
            playTone(440, 0.24);
            setPhase('rest');
            setTotal(cfg.rest);
            return cfg.rest;
          } else {
            playTone(880, 0.2);
            setPhase('work');
            setRound((r) => r + 1);
            setTotal(cfg.work);
            return cfg.work;
          }
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [running, presetKey, phase, playTone, onNotify]);

  // Keyboard shortcuts when open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        setRunning((r) => !r);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
  const secs = String(remaining % 60).padStart(2, '0');
  const progress = total > 0 ? (total - remaining) / total : 0;
  const dashOffset = RING_CIRC * progress;
  const preset = PRESETS[presetKey];

  const phaseText =
    preset.rest === 0
      ? `${preset.modeLabel} Countdown`
      : `${phase === 'work' ? 'Work Interval' : 'Recovery Interval'} · Round ${round}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kinetic-timer-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3
                  id="kinetic-timer-heading"
                  className="font-display text-2xl font-bold text-slate-900 dark:text-white"
                >
                  Interval &amp; Rest Timer
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Synthesized audio tones at 3–2–1 transitions
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close timer"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-1.5 mt-4">
              {(Object.keys(PRESETS) as TimerPresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    presetKey === key
                      ? 'bg-[#B8F500] text-slate-950 font-semibold'
                      : 'bg-slate-100 dark:bg-[#090C11] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {PRESETS[key].label}
                </button>
              ))}
            </div>

            {/* Circular Progress SVG */}
            <div className="relative w-[228px] h-[228px] mx-auto my-6 flex items-center justify-center">
              <svg viewBox="0 0 220 220" className="w-full h-full">
                <circle
                  cx="110"
                  cy="110"
                  r={RING_RADIUS}
                  fill="none"
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth="10"
                />
                <circle
                  cx="110"
                  cy="110"
                  r={RING_RADIUS}
                  fill="none"
                  strokeWidth="10"
                  strokeLinecap="round"
                  transform="rotate(-90 110 110)"
                  strokeDasharray={RING_CIRC}
                  strokeDashoffset={dashOffset}
                  className={`transition-all duration-300 ease-linear ${
                    phase === 'rest'
                      ? 'stroke-[#0284C7] dark:stroke-[#38BDF8]'
                      : 'stroke-[#4D7C0F] dark:stroke-[#B8F500]'
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-5xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-white">
                  {mins}:{secs}
                </span>
                <span
                  className={`text-xs font-semibold mt-2 ${
                    phase === 'rest'
                      ? 'text-[#0284C7] dark:text-[#38BDF8]'
                      : 'text-[#4D7C0F] dark:text-[#B8F500]'
                  }`}
                >
                  {phaseText}
                </span>
              </div>
            </div>

            {/* Action Controls */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (!running) playTone(760, 0.1);
                  setRunning((r) => !r);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? 'Pause' : 'Start'}</span>
              </button>

              <button
                type="button"
                onClick={resetTimer}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500 text-sm font-medium transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute audio tones' : 'Mute audio tones'}
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500 transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
