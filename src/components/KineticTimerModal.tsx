import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';

export type TimerPresetKey =
  | 'hiit'
  | 'tabata'
  | 'rest60'
  | 'rest90'
  | 'rest120'
  | 'custom';

interface TimerConfig {
  label: string;
  work: number;
  rest: number;
  rounds: number;
  modeLabel: string;
}

const BASE_PRESETS: Record<Exclude<TimerPresetKey, 'custom'>, TimerConfig> = {
  hiit: { label: 'HIIT 40/20', work: 40, rest: 20, rounds: 8, modeLabel: 'Work' },
  tabata: { label: 'Tabata 20/10', work: 20, rest: 10, rounds: 8, modeLabel: 'Work' },
  rest60: { label: 'Rest 60s', work: 60, rest: 0, rounds: 1, modeLabel: 'Rest' },
  rest90: { label: 'Rest 90s', work: 90, rest: 0, rounds: 1, modeLabel: 'Rest' },
  rest120: { label: 'Rest 120s', work: 120, rest: 0, rounds: 1, modeLabel: 'Rest' },
};

const RING_RADIUS = 96;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

interface KineticTimerModalProps {
  isOpen: boolean;
  initialPreset?: TimerPresetKey;
  autoStartSeconds?: number | null;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function KineticTimerModal({
  isOpen,
  initialPreset = 'hiit',
  autoStartSeconds = null,
  onClose,
  onNotify,
}: KineticTimerModalProps) {
  const [presetKey, setPresetKey] = useState<TimerPresetKey>(initialPreset);
  const [customWork, setCustomWork] = useState(45);
  const [customRest, setCustomRest] = useState(15);
  const [customRounds, setCustomRounds] = useState(6);
  const [showCustomEditor, setShowCustomEditor] = useState(false);

  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [remainingMs, setRemainingMs] = useState(BASE_PRESETS.hiit.work * 1000);
  const [totalMs, setTotalMs] = useState(BASE_PRESETS.hiit.work * 1000);
  const [round, setRound] = useState(1);
  const [muted, setMuted] = useState(false);
  const [gymMode, setGymMode] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const phaseEndMsRef = useRef<number | null>(null);
  const lastCueSecondRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  useFocusTrap(isOpen, dialogRef, onClose);

  const getActiveConfig = useCallback(
    (key: TimerPresetKey): TimerConfig => {
      if (key === 'custom') {
        return {
          label: `Custom ${customWork}/${customRest}`,
          work: Math.max(5, Math.min(600, customWork)),
          rest: Math.max(0, Math.min(300, customRest)),
          rounds: Math.max(1, Math.min(30, customRounds)),
          modeLabel: customRest === 0 ? 'Rest' : 'Work',
        };
      }
      return BASE_PRESETS[key];
    },
    [customWork, customRest, customRounds]
  );

  const unlockAudio = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
    } catch {
      // Ignore unavailable audio API
    }
  }, []);

  const vibratePattern = useCallback((pattern: number | number[]) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported vibration
    }
  }, []);

  const playCue = useCallback(
    (cue: 'tick' | 'work' | 'rest' | 'done') => {
      if (cue === 'tick') vibratePattern(35);
      if (cue === 'work') vibratePattern([80, 40, 80]);
      if (cue === 'rest') vibratePattern(120);
      if (cue === 'done') vibratePattern([120, 60, 120, 60, 200]);

      if (muted) return;
      try {
        unlockAudio();
        const ctx = audioCtxRef.current;
        if (!ctx) return;

        const playNote = (freq: number, offset: number, dur: number, type: OscillatorType = 'sine') => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, ctx.currentTime + offset);
          gain.gain.setValueAtTime(0.12, ctx.currentTime + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + offset);
          osc.stop(ctx.currentTime + offset + dur);
        };

        if (cue === 'tick') {
          playNote(560, 0, 0.08);
        } else if (cue === 'work') {
          playNote(780, 0, 0.11, 'triangle');
          playNote(1040, 0.13, 0.16, 'triangle');
        } else if (cue === 'rest') {
          playNote(480, 0, 0.18, 'sine');
          playNote(360, 0.18, 0.22, 'sine');
        } else {
          playNote(660, 0, 0.12, 'triangle');
          playNote(880, 0.13, 0.12, 'triangle');
          playNote(1174, 0.26, 0.28, 'triangle');
        }
      } catch {
        // Ignore audio errors
      }
    },
    [muted, unlockAudio, vibratePattern]
  );

  // Sync preset or auto-start rest countdown when modal opens
  useEffect(() => {
    if (!isOpen) {
      setRunning(false);
      phaseEndMsRef.current = null;
      return;
    }

    if (autoStartSeconds && autoStartSeconds > 0) {
      setPresetKey('custom');
      setCustomWork(autoStartSeconds);
      setCustomRest(0);
      setCustomRounds(1);
      setPhase('work');
      setRound(1);
      const ms = autoStartSeconds * 1000;
      setTotalMs(ms);
      setRemainingMs(ms);
      phaseEndMsRef.current = Date.now() + ms;
      lastCueSecondRef.current = null;
      setRunning(true);
      setAnnouncement(`Auto-started ${autoStartSeconds} second rest timer`);
      return;
    }

    const cfg = getActiveConfig(initialPreset);
    setPresetKey(initialPreset);
    setRunning(false);
    setPhase('work');
    setRound(1);
    const ms = cfg.work * 1000;
    setTotalMs(ms);
    setRemainingMs(ms);
    phaseEndMsRef.current = null;
    lastCueSecondRef.current = null;
  }, [isOpen, initialPreset, autoStartSeconds]);

  // Screen Wake Lock while actively counting down
  useEffect(() => {
    if (!isOpen || !running) {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      return;
    }

    const requestLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          wakeLockRef.current = await nav.wakeLock.request('screen');
        }
      } catch {
        // Fallback silently when wake lock is unsupported or blocked
      }
    };

    void requestLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && running) {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [isOpen, running]);

  const applyPreset = (key: TimerPresetKey) => {
    const cfg = getActiveConfig(key);
    setPresetKey(key);
    setShowCustomEditor(key === 'custom');
    setRunning(false);
    setPhase('work');
    setRound(1);
    const ms = cfg.work * 1000;
    setTotalMs(ms);
    setRemainingMs(ms);
    phaseEndMsRef.current = null;
    lastCueSecondRef.current = null;
  };

  const resetTimer = () => {
    const cfg = getActiveConfig(presetKey);
    setRunning(false);
    setPhase('work');
    setRound(1);
    const ms = cfg.work * 1000;
    setTotalMs(ms);
    setRemainingMs(ms);
    phaseEndMsRef.current = null;
    lastCueSecondRef.current = null;
  };

  const toggleStartPause = useCallback(() => {
    unlockAudio();
    if (running) {
      // Freeze remaining milliseconds accurately on pause
      if (phaseEndMsRef.current !== null) {
        setRemainingMs(Math.max(0, phaseEndMsRef.current - Date.now()));
      }
      phaseEndMsRef.current = null;
      setRunning(false);
    } else {
      const nextDuration = remainingMs > 0 ? remainingMs : getActiveConfig(presetKey).work * 1000;
      phaseEndMsRef.current = Date.now() + nextDuration;
      lastCueSecondRef.current = null;
      playCue('work');
      setRunning(true);
    }
  }, [running, remainingMs, presetKey, getActiveConfig, unlockAudio, playCue]);

  const advancePhase = useCallback(
    (manualSkip = false) => {
      const cfg = getActiveConfig(presetKey);
      lastCueSecondRef.current = null;

      if (cfg.rest === 0) {
        // Single rest countdown finished
        playCue('done');
        setRunning(false);
        phaseEndMsRef.current = null;
        const resetMs = cfg.work * 1000;
        setTotalMs(resetMs);
        setRemainingMs(resetMs);
        setAnnouncement('Rest interval complete — ready for next set');
        onNotify('Rest interval complete — ready for next set.');
        return;
      }

      if (phase === 'work') {
        if (round >= cfg.rounds && manualSkip) {
          playCue('done');
          setRunning(false);
          phaseEndMsRef.current = null;
          setRound(1);
          setPhase('work');
          const resetMs = cfg.work * 1000;
          setTotalMs(resetMs);
          setRemainingMs(resetMs);
          setAnnouncement('Interval session complete');
          onNotify('All rounds complete!');
          return;
        }
        const restMs = cfg.rest * 1000;
        setPhase('rest');
        setTotalMs(restMs);
        setRemainingMs(restMs);
        phaseEndMsRef.current = running ? Date.now() + restMs : null;
        playCue('rest');
        setAnnouncement(`Recovery interval — round ${round} of ${cfg.rounds}`);
      } else {
        if (round >= cfg.rounds) {
          playCue('done');
          setRunning(false);
          phaseEndMsRef.current = null;
          setRound(1);
          setPhase('work');
          const resetMs = cfg.work * 1000;
          setTotalMs(resetMs);
          setRemainingMs(resetMs);
          setAnnouncement('Interval session complete');
          onNotify(`Completed all ${cfg.rounds} rounds!`);
          return;
        }
        const nextRound = round + 1;
        const workMs = cfg.work * 1000;
        setRound(nextRound);
        setPhase('work');
        setTotalMs(workMs);
        setRemainingMs(workMs);
        phaseEndMsRef.current = running ? Date.now() + workMs : null;
        playCue('work');
        setAnnouncement(`Work interval — round ${nextRound} of ${cfg.rounds}`);
      }
    },
    [getActiveConfig, presetKey, phase, round, running, playCue, onNotify]
  );

  // Drift-free timestamp polling loop (side effects cleanly inside useEffect, never inside setState)
  useEffect(() => {
    if (!running || !isOpen) return;

    if (phaseEndMsRef.current === null) {
      phaseEndMsRef.current = Date.now() + remainingMs;
    }

    const tick = () => {
      if (phaseEndMsRef.current === null) return;
      const msLeft = Math.max(0, phaseEndMsRef.current - Date.now());
      setRemainingMs(msLeft);

      const secLeft = Math.ceil(msLeft / 1000);
      if (secLeft > 0 && secLeft <= 3 && lastCueSecondRef.current !== secLeft) {
        lastCueSecondRef.current = secLeft;
        playCue('tick');
      }

      if (msLeft <= 0) {
        advancePhase(false);
      }
    };

    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [running, isOpen, playCue, advancePhase]);

  // Space shortcut when open (not typing in inputs)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (e.code === 'Space' && tag !== 'BUTTON' && tag !== 'INPUT') {
        e.preventDefault();
        toggleStartPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, toggleStartPause]);

  const activeConfig = getActiveConfig(presetKey);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');
  const progress = totalMs > 0 ? Math.min(1, Math.max(0, (totalMs - remainingMs) / totalMs)) : 0;
  const dashOffset = RING_CIRC * progress;

  const phaseText =
    activeConfig.rest === 0
      ? `${activeConfig.modeLabel} Countdown`
      : `${phase === 'work' ? 'Work Interval' : 'Recovery Interval'} · Round ${round}/${activeConfig.rounds}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm ${
            gymMode ? 'p-0' : 'p-4'
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="kinetic-timer-heading"
          onClick={(e) => {
            if (!gymMode && e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`bg-[var(--akf-surface)] border border-[var(--akf-border)] shadow-2xl flex flex-col justify-between ${
              gymMode
                ? 'w-full h-full rounded-none p-6 sm:p-10'
                : 'w-full max-w-md rounded-[var(--akf-radius-lg)] p-6 max-h-[92vh] overflow-y-auto'
            }`}
          >
            {/* Screen-reader live phase announcements */}
            <div role="status" aria-live="polite" className="sr-only">
              {announcement}
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--akf-border)]">
              <div>
                <h3
                  id="kinetic-timer-heading"
                  className="font-display text-2xl font-bold text-[var(--akf-text)]"
                >
                  Interval &amp; Rest Timer
                </h3>
                <p className="text-xs text-[var(--akf-text-muted)] mt-0.5">
                  Drift-free clock · Wake Lock &amp; audio/haptic cues
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setGymMode((g) => !g)}
                  aria-label={gymMode ? 'Exit full-screen gym mode' : 'Enter full-screen gym mode'}
                  title={gymMode ? 'Exit Gym Mode' : 'Full-Screen Gym Mode'}
                  className="w-10 h-10 inline-flex items-center justify-center rounded-[var(--akf-radius-sm)] border border-[var(--akf-border)] text-[var(--akf-text-muted)] hover:text-[var(--akf-text)] cursor-pointer"
                >
                  {gymMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close timer"
                  className="w-10 h-10 inline-flex items-center justify-center rounded-[var(--akf-radius-sm)] border border-[var(--akf-border)] text-[var(--akf-text-muted)] hover:text-[var(--akf-text)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Presets (hidden in Gym Mode for distraction-free focus) */}
            {!gymMode && (
              <div className="space-y-3 mt-4">
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(BASE_PRESETS) as Array<Exclude<TimerPresetKey, 'custom'>>).map(
                    (key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyPreset(key)}
                        className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-[var(--akf-radius-sm)] transition-colors whitespace-nowrap cursor-pointer ${
                          presetKey === key
                            ? 'bg-[var(--akf-accent)] text-[var(--akf-accent-ink)] font-semibold'
                            : 'bg-[var(--akf-surface-muted)] text-[var(--akf-text-muted)] hover:text-[var(--akf-text)]'
                        }`}
                      >
                        {BASE_PRESETS[key].label}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => applyPreset('custom')}
                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-[var(--akf-radius-sm)] transition-colors whitespace-nowrap cursor-pointer ${
                      presetKey === 'custom'
                        ? 'bg-[var(--akf-accent)] text-[var(--akf-accent-ink)] font-semibold'
                        : 'bg-[var(--akf-surface-muted)] text-[var(--akf-text-muted)] hover:text-[var(--akf-text)]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Custom</span>
                  </button>
                </div>

                {showCustomEditor && (
                  <div className="grid grid-cols-3 gap-2.5 p-3 rounded-[var(--akf-radius-md)] bg-[var(--akf-surface-muted)] border border-[var(--akf-border)]">
                    <div>
                      <label htmlFor="timer-work" className="block text-[11px] text-[var(--akf-text-muted)] mb-1">
                        Work (s)
                      </label>
                      <input
                        id="timer-work"
                        type="number"
                        min={5}
                        max={600}
                        value={customWork}
                        onChange={(e) => {
                          const v = Math.max(5, Math.min(600, parseInt(e.target.value, 10) || 5));
                          setCustomWork(v);
                          if (!running) {
                            setTotalMs(v * 1000);
                            setRemainingMs(v * 1000);
                          }
                        }}
                        className="w-full min-h-[38px] px-2.5 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] font-mono text-xs text-[var(--akf-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="timer-rest" className="block text-[11px] text-[var(--akf-text-muted)] mb-1">
                        Rest (s)
                      </label>
                      <input
                        id="timer-rest"
                        type="number"
                        min={0}
                        max={300}
                        value={customRest}
                        onChange={(e) =>
                          setCustomRest(Math.max(0, Math.min(300, parseInt(e.target.value, 10) || 0)))
                        }
                        className="w-full min-h-[38px] px-2.5 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] font-mono text-xs text-[var(--akf-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="timer-rounds" className="block text-[11px] text-[var(--akf-text-muted)] mb-1">
                        Rounds
                      </label>
                      <input
                        id="timer-rounds"
                        type="number"
                        min={1}
                        max={30}
                        value={customRounds}
                        onChange={(e) =>
                          setCustomRounds(Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 1)))
                        }
                        className="w-full min-h-[38px] px-2.5 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border-strong)] bg-[var(--akf-surface)] font-mono text-xs text-[var(--akf-text)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Circular Progress SVG (oversized in Full-Screen Gym Mode) */}
            <div
              className={`relative mx-auto my-6 flex items-center justify-center ${
                gymMode ? 'w-[min(78vw,380px)] h-[min(78vw,380px)]' : 'w-[228px] h-[228px]'
              }`}
            >
              <svg viewBox="0 0 220 220" className="w-full h-full">
                <circle
                  cx="110"
                  cy="110"
                  r={RING_RADIUS}
                  fill="none"
                  className="stroke-slate-200 dark:stroke-slate-800"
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
                  className={`transition-[stroke-dashoffset] duration-100 ease-linear ${
                    phase === 'rest'
                      ? 'stroke-[#0284C7] dark:stroke-[#38BDF8]'
                      : 'stroke-[#3F6212] dark:stroke-[#B8F500]'
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <span
                  className={`font-mono font-bold tabular-nums tracking-tight text-[var(--akf-text)] leading-none ${
                    gymMode ? 'text-7xl sm:text-8xl' : 'text-5xl'
                  }`}
                >
                  {mins}:{secs}
                </span>
                <span
                  className={`font-semibold mt-2.5 ${gymMode ? 'text-base' : 'text-xs'} ${
                    phase === 'rest'
                      ? 'text-[#0284C7] dark:text-[#38BDF8]'
                      : 'text-[var(--akf-accent-text)]'
                  }`}
                >
                  {phaseText}
                </span>
              </div>
            </div>

            {/* Action Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleStartPause}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-[var(--akf-radius-md)] bg-[var(--akf-accent)] hover:bg-[var(--akf-accent-hover)] text-[var(--akf-accent-ink)] font-semibold text-sm transition-colors cursor-pointer"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? 'Pause' : remainingMs < totalMs ? 'Resume' : 'Start'}</span>
              </button>

              {activeConfig.rest > 0 && (
                <button
                  type="button"
                  onClick={() => advancePhase(true)}
                  aria-label="Skip to next phase"
                  title="Skip phase"
                  className="inline-flex items-center justify-center w-12 h-12 rounded-[var(--akf-radius-md)] border border-[var(--akf-border-strong)] text-[var(--akf-text-secondary)] hover:border-[var(--akf-accent-border)] transition-colors cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={resetTimer}
                aria-label="Reset timer"
                title="Reset"
                className="inline-flex items-center justify-center w-12 h-12 rounded-[var(--akf-radius-md)] border border-[var(--akf-border-strong)] text-[var(--akf-text-secondary)] hover:border-[var(--akf-accent-border)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute audio cues' : 'Mute audio cues'}
                title={muted ? 'Unmute' : 'Mute'}
                className="inline-flex items-center justify-center w-12 h-12 rounded-[var(--akf-radius-md)] border border-[var(--akf-border-strong)] text-[var(--akf-text-secondary)] hover:border-[var(--akf-accent-border)] transition-colors cursor-pointer"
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
