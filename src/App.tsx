import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  Calculator,
  ClipboardCheck,
  Cloud,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { PerformanceRadar } from './components/PerformanceRadar';
import { MuscleLab } from './components/MuscleLab';
import { HowItWorksStrip } from './components/HowItWorksStrip';
import { FloatingSplitButton } from './components/FloatingSplitButton';
import { MobileBottomBar, type LabSectionId } from './components/MobileBottomBar';
import { SiteFooter } from './components/SiteFooter';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import type { TimerPresetKey } from './components/KineticTimerModal';
import { SIGNATURE_SPLITS, type SignatureSplit } from './data/fitnessData';
import type { AssessmentProfile } from './utils/assessmentScoring';
import { useTheme } from './hooks/useTheme';
import { useActiveSection } from './hooks/useActiveSection';
import { useSplit } from './hooks/useSplit';
import { useAuthSync } from './hooks/useAuthSync';

// Code-split below-the-fold labs and on-demand modals/gates for faster initial load
const SupercompensationLab = lazy(() =>
  import('./components/SupercompensationLab').then((m) => ({
    default: m.SupercompensationLab,
  }))
);
const MacroEngine = lazy(() =>
  import('./components/MacroEngine').then((m) => ({
    default: m.MacroEngine,
  }))
);
const SignatureSplits = lazy(() =>
  import('./components/SignatureSplits').then((m) => ({
    default: m.SignatureSplits,
  }))
);
const AssessmentGate = lazy(() =>
  import('./components/AssessmentGate').then((m) => ({
    default: m.AssessmentGate,
  }))
);
const AuthGate = lazy(() =>
  import('./components/AuthGate').then((m) => ({
    default: m.AuthGate,
  }))
);
const SyncConflictModal = lazy(() =>
  import('./components/SyncConflictModal').then((m) => ({
    default: m.SyncConflictModal,
  }))
);
const KineticTimerModal = lazy(() =>
  import('./components/KineticTimerModal').then((m) => ({
    default: m.KineticTimerModal,
  }))
);
const SplitDrawerModal = lazy(() =>
  import('./components/SplitDrawerModal').then((m) => ({
    default: m.SplitDrawerModal,
  }))
);

function LabSectionSkeleton({ id, title }: { id: LabSectionId; title: string }) {
  return (
    <section
      id={id}
      aria-label={title}
      className="py-16 sm:py-24 border-t border-slate-200 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="space-y-3">
          <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-10 w-72 max-w-full rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </div>
        <div className="h-80 w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#11161F]/60 animate-pulse" />
      </div>
    </section>
  );
}

export default function App() {
  const { theme, toggleTheme } = useTheme();

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Split state & local persistence
  const {
    savedSplit,
    setSavedSplit,
    completedCount: splitCompletedCount,
    toggleExercise,
    loadPresetSplit,
    toggleSplitDone,
    removeSplitItem,
    clearSplit,
  } = useSplit(notify);

  // Firebase auth + non-destructive cloud sync
  const {
    authReady,
    user,
    setUser,
    accountLabel,
    syncingCloud,
    profile,
    syncConflict,
    resolveSyncConflict,
    saveAssessmentProfile,
    signOutAccount,
  } = useAuthSync({
    savedSplit,
    setSavedSplit,
    onNotify: notify,
  });

  // Optional gates, modals & lazy mount flags (keep chunk unloaded until first open)
  const [showAssessment, setShowAssessment] = useState(false);
  const [syncBannerDismissed, setSyncBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMounted, setAuthMounted] = useState(false);
  const [authContextReason, setAuthContextReason] = useState<string | null>(null);

  const [timerOpen, setTimerOpen] = useState(false);
  const [timerMounted, setTimerMounted] = useState(false);
  const [timerPreset, setTimerPreset] = useState<TimerPresetKey>('hiit');
  const [timerAutoStartSec, setTimerAutoStartSec] = useState<number | null>(null);

  const [splitOpen, setSplitOpen] = useState(false);
  const [splitMounted, setSplitMounted] = useState(false);

  const activeSection = useActiveSection(showAssessment);

  const openSignIn = useCallback((reason?: string) => {
    setMobileMenuOpen(false);
    setAuthContextReason(reason ?? null);
    setAuthMounted(true);
    setAuthModalOpen(true);
  }, []);

  const openSplitDrawer = useCallback(() => {
    setMobileMenuOpen(false);
    setSplitMounted(true);
    setSplitOpen(true);
  }, []);

  const openTimerWithPreset = useCallback(
    (preset: TimerPresetKey = 'hiit', autoStartSeconds?: number) => {
      setSplitOpen(false);
      setMobileMenuOpen(false);
      setTimerPreset(preset);
      setTimerAutoStartSec(
        typeof autoStartSeconds === 'number' && autoStartSeconds > 0
          ? autoStartSeconds
          : null
      );
      setTimerMounted(true);
      setTimerOpen(true);
    },
    []
  );

  const handleCloseTimer = useCallback(() => {
    setTimerOpen(false);
    setTimerAutoStartSec(null);
  }, []);

  const handleSignOut = useCallback(async () => {
    const ok = await signOutAccount();
    if (ok) setMobileMenuOpen(false);
  }, [signOutAccount]);

  const handleAssessmentComplete = useCallback(
    (nextProfile: AssessmentProfile, loadRecommendedSplit: boolean) => {
      setSyncBannerDismissed(false);

      let nextSplit = savedSplit;
      if (loadRecommendedSplit) {
        const splitObj = SIGNATURE_SPLITS.find(
          (s) => s.id === nextProfile.recommendedSplitId
        );
        if (splitObj) {
          nextSplit = splitObj.exercises.map((ex) => ({ ...ex, done: false }));
          setSavedSplit(nextSplit);
        }
      }

      saveAssessmentProfile(nextProfile, nextSplit);
      setShowAssessment(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify(
        `Matrix calibrated: ${nextProfile.tierTitle} (${nextProfile.overallScore}/100)`
      );
    },
    [savedSplit, setSavedSplit, saveAssessmentProfile, notify]
  );

  const handleLoadPresetSplit = useCallback(
    (split: SignatureSplit) => {
      loadPresetSplit(split);
      setSplitMounted(true);
      setSplitOpen(true);
    },
    [loadPresetSplit]
  );

  // Optional, user-initiated Assessment view (never forced on arrival)
  if (showAssessment) {
    return (
      <MotionConfig reducedMotion="user">
        <Suspense
          fallback={
            <div className="min-h-screen bg-[var(--akf-bg)] flex items-center justify-center p-6">
              <div className="w-full max-w-xl h-96 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] animate-pulse" />
            </div>
          }
        >
          <AssessmentGate
            initialAnswers={profile?.answers}
            theme={theme}
            onToggleTheme={toggleTheme}
            onComplete={handleAssessmentComplete}
            onSkip={() => setShowAssessment(false)}
          />
        </Suspense>
      </MotionConfig>
    );
  }

  const recommendedSplitObj = profile
    ? SIGNATURE_SPLITS.find((s) => s.id === profile.recommendedSplitId)
    : null;

  const showGuestSyncBanner =
    authReady &&
    !user &&
    !syncBannerDismissed &&
    Boolean(profile || savedSplit.length > 0);

  const navLinks: Array<{ id: LabSectionId; href: string; label: string }> = [
    { id: 'muscle-lab', href: '#muscle-lab', label: 'Muscle Lab' },
    { id: 'recovery', href: '#recovery', label: 'Recovery' },
    { id: 'macro-engine', href: '#macro-engine', label: 'Macro Engine' },
    { id: 'splits', href: '#splits', label: 'Splits' },
  ];

  const showFloatingSplit =
    !splitOpen && !timerOpen && !authModalOpen && !syncConflict;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[var(--akf-bg)] text-[var(--akf-text)] transition-colors duration-200">
        {/* KEYBOARD SKIP LINK */}
        <a
          href="#top"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#B8F500] focus:text-slate-950 focus:font-semibold focus:text-sm focus:shadow-lg"
        >
          Skip to main content
        </a>

        {/* TOP BAR */}
        <header className="sticky top-0 z-40 h-16 bg-[#F6F7F9]/90 dark:bg-[#090C11]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            {/* Brand Wordmark */}
            <a
              href="#top"
              className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
            >
              AK<span className="text-[var(--akf-accent-text)]">Fitness</span>
            </a>

            {/* Primary Navigation Links with Active Section Indicator */}
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-1 text-sm font-medium"
            >
              {navLinks.map((link) => {
                const isActive = activeSection === link.id;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    aria-current={isActive ? 'location' : undefined}
                    className={`relative px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-slate-950 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {link.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-3.5 right-3.5 -bottom-[13px] h-[2px] bg-[#4D7C0F] dark:bg-[#B8F500]"
                      />
                    )}
                  </a>
                );
              })}
            </nav>

            {/* Header Actions: Theme Toggle + Install PWA + Auth Slot + Start Timer */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-[#11161F]/80 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              <div className="hidden md:flex items-center gap-2">
                <PWAInstallButton />

                {!authReady ? (
                  <div
                    aria-hidden="true"
                    className="h-10 w-24 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse"
                  />
                ) : user ? (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    title={`Signed in as ${accountLabel ?? 'Athlete'} — Click to sign out`}
                    className="inline-flex items-center gap-2 h-10 px-3 text-xs font-medium rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors whitespace-nowrap max-w-[170px] cursor-pointer"
                  >
                    <span className="truncate">{accountLabel}</span>
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      openSignIn(
                        'Sign in to save your Strength Matrix and sync splits across devices.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 h-10 px-3.5 text-sm font-medium rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#4D7C0F] dark:hover:border-[#B8F500] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign in</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openTimerWithPreset('hiit')}
                  className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Timer className="w-4 h-4" />
                  <span>Start Timer</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label={
                  mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
                }
                aria-expanded={mobileMenuOpen}
                className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Drawer */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] px-4 py-4 space-y-2 shadow-xl"
              >
                {navLinks.map((link) => {
                  const isActive = activeSection === link.id;
                  return (
                    <a
                      key={link.href}
                      href={link.href}
                      aria-current={isActive ? 'location' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`block px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#B8F500]/15 text-[#3F6212] dark:text-[#B8F500] font-semibold'
                          : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {link.label}
                    </a>
                  );
                })}

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <PWAInstallButton />
                  <button
                    type="button"
                    onClick={openSplitDrawer}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    <ListChecks className="w-4 h-4 text-[#3F6212] dark:text-[#B8F500]" />
                    <span>
                      Split ({splitCompletedCount}/{savedSplit.length})
                    </span>
                  </button>
                  {user ? (
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign out</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openSignIn(
                          'Sign in to sync your split and strength test across devices.'
                        )
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#B8F500] text-slate-950 text-xs font-semibold cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Sign in</span>
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main id="top" tabIndex={-1} className="outline-none">
          {/* HERO SECTION */}
          <section className="pt-10 pb-14 sm:pt-16 sm:pb-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              {/* Value-driven non-blocking cloud sync banner for guests who have local data */}
              {showGuestSyncBanner && (
                <div className="mb-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    <Cloud className="w-4 h-4 text-[#3F6212] dark:text-[#B8F500] shrink-0" />
                    <span>
                      {profile
                        ? 'Your Strength Matrix is saved on this device. Sign in to back it up and sync across devices.'
                        : 'Today\u2019s Split is saved locally. Sign in anytime to sync across devices.'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        openSignIn(
                          'Sign in to back up your Strength Matrix and Today\u2019s Split to the cloud.'
                        )
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Sign in to sync
                    </button>
                    <button
                      type="button"
                      onClick={() => setSyncBannerDismissed(true)}
                      aria-label="Dismiss sync reminder"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                {/* Left Proposition */}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-6 flex flex-col justify-between py-2"
                >
                  <div>
                    {/* Context kicker with non-blocking skeleton during initial cloud sync */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm mb-4 min-h-[20px]">
                      {syncingCloud ? (
                        <div
                          aria-label="Syncing cloud profile"
                          className="h-4 w-56 rounded bg-slate-200 dark:bg-slate-800 animate-pulse"
                        />
                      ) : (
                        <>
                          <span className="font-medium text-[#3F6212] dark:text-[#B8F500]">
                            {profile
                              ? `${profile.tierTitle} · Recommended Start: ${recommendedSplitObj?.title ?? 'Upper / Lower Power'}`
                              : 'Biomechanics · Recovery Modeling · Nutrition Precision'}
                          </span>
                          {accountLabel && (
                            <>
                              <span aria-hidden="true" className="text-slate-400">
                                ·
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                Synced for {accountLabel}
                              </span>
                            </>
                          )}
                        </>
                      )}
                    </div>

                    <h1 className="font-display text-[clamp(2.85rem,5.4vw,4.75rem)] font-bold leading-[0.98] tracking-tight text-slate-950 dark:text-white text-balance">
                      {profile
                        ? 'Your baseline is set. Train from real numbers.'
                        : 'Train with precision. Measure every adaptation.'}
                    </h1>
                    <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                      {profile
                        ? `Calibrated to ${profile.tierTitle} (${profile.overallScore}/100) — target ${profile.priorityMuscles
                            .slice(0, 2)
                            .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
                            .join(' & ')} at RPE ${profile.startingRpe.toFixed(1)}.`
                        : 'Interactive muscle biomechanics, 7-day recovery curves, precision macros, and rest timers in one training lab.'}
                    </p>

                    {/* Focused Hero Actions: 1 Primary CTA + 1 Secondary CTA */}
                    <div className="mt-8 flex flex-wrap items-center gap-3">
                      {profile ? (
                        <a
                          href="#recovery"
                          className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
                        >
                          <Activity className="w-4 h-4" />
                          <span>Try the Recovery Simulator</span>
                          <ArrowRight className="w-4 h-4" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowAssessment(true)}
                          className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <ClipboardCheck className="w-4 h-4" />
                          <span>Take the 2-Min Assessment</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}

                      <a
                        href="#macro-engine"
                        className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11161F] text-slate-900 dark:text-slate-100 hover:border-[#4D7C0F] dark:hover:border-[#B8F500] text-sm font-medium transition-colors whitespace-nowrap"
                      >
                        <Calculator className="w-4 h-4 text-[#3F6212] dark:text-[#B8F500]" />
                        <span>Open Macro Calculator</span>
                      </a>
                    </div>
                  </div>

                  {/* Personalized Starting Roadmap or Compact Baseline Highlights */}
                  {profile ? (
                    <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          Personal Roadmap · {profile.answers.daysPerWeek} days / wk
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAssessment(true)}
                          className="font-medium text-[#3F6212] dark:text-[#B8F500] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Retake assessment
                        </button>
                      </div>
                      <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                        {profile.startingRoadmap.map((stepText, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="font-mono text-xs text-[#3F6212] dark:text-[#B8F500] font-semibold mt-0.5">
                              0{idx + 1}.
                            </span>
                            <span>{stepText}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-2 gap-6">
                      <div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          Zero-Friction Access
                        </div>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
                          Every calculator and simulator works immediately — no sign-up required.
                        </p>
                      </div>
                      <div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          Optional Calibration
                        </div>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
                          Run the 2-minute assessment anytime to unlock your 6-axis strength matrix.
                        </p>
                      </div>
                    </div>
                  )}
                </motion.div>

                {/* Right Focal Anchor: Interactive Morphing Radar Diagram */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-6"
                >
                  <PerformanceRadar
                    profile={profile}
                    onStartAssessment={() => setShowAssessment(true)}
                    onNotify={notify}
                  />
                </motion.div>
              </div>

              {/* Full-Width 4-Column Capability / Lift Benchmark Strip below Hero Split */}
              <div className="mt-12 sm:mt-16 py-6 border-y border-slate-200 dark:border-slate-800/80 grid grid-cols-2 lg:grid-cols-4 gap-6">
                {profile && profile.liftSummaries.length >= 2
                  ? profile.liftSummaries.slice(0, 4).map((lift) => (
                      <div key={lift.label}>
                        <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-950 dark:text-white">
                          {lift.bwRatio.toFixed(2)}× BW
                        </div>
                        <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                          {lift.label} · Est. 1RM {lift.est1RmKg} kg
                        </div>
                      </div>
                    ))
                  : [
                      {
                        figure: '10 Zones',
                        detail: 'Interactive front & back anatomical scan',
                      },
                      {
                        figure: '30 Movements',
                        detail: 'Curated with torque profiles & rest times',
                      },
                      {
                        figure: '7-Day Wave',
                        detail: 'Live Banister fitness–fatigue simulation',
                      },
                      {
                        figure: '5 Timers',
                        detail: 'Drift-free HIIT, Tabata & custom intervals',
                      },
                    ].map((stat) => (
                      <div key={stat.figure}>
                        <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-950 dark:text-white">
                          {stat.figure}
                        </div>
                        <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                          {stat.detail}
                        </div>
                      </div>
                    ))}
              </div>
            </div>
          </section>

          {/* HOW IT WORKS (3-STEP STRIP) */}
          <HowItWorksStrip
            hasProfile={Boolean(profile)}
            onStartAssessment={() => setShowAssessment(true)}
            onOpenSplit={openSplitDrawer}
          />

          {/* 01. INTERACTIVE MUSCLE LAB */}
          <MuscleLab
            savedSplit={savedSplit}
            priorityMuscles={profile?.priorityMuscles}
            onToggleExercise={toggleExercise}
            onOpenSplit={openSplitDrawer}
          />

          {/* 02. SUPERCOMPENSATION & RECOVERY SIMULATOR (Lazy Loaded) */}
          <Suspense
            fallback={
              <LabSectionSkeleton id="recovery" title="Recovery Simulator" />
            }
          >
            <SupercompensationLab
              initialRpe={profile?.startingRpe ?? 8.0}
              initialRecovery={profile?.answers.sleepHours ?? 'baseline'}
            />
          </Suspense>

          {/* 03. MACRO & TDEE ENGINE (Lazy Loaded) */}
          <Suspense
            fallback={
              <LabSectionSkeleton id="macro-engine" title="Macro Engine" />
            }
          >
            <MacroEngine profile={profile} onNotify={notify} />
          </Suspense>

          {/* 04. SIGNATURE SPLITS (Lazy Loaded) */}
          <Suspense
            fallback={<LabSectionSkeleton id="splits" title="Signature Splits" />}
          >
            <SignatureSplits
              recommendedSplitId={profile?.recommendedSplitId}
              onLoadPreset={handleLoadPresetSplit}
            />
          </Suspense>
        </main>

        {/* FOOTER */}
        <SiteFooter
          theme={theme}
          hasProfile={Boolean(profile)}
          isSignedIn={Boolean(user)}
          onToggleTheme={toggleTheme}
          onOpenAssessment={() => setShowAssessment(true)}
          onOpenTimer={() => openTimerWithPreset('hiit')}
          onOpenSplit={openSplitDrawer}
          onSignIn={() =>
            openSignIn(
              'Sign in to save your Strength Matrix and sync splits across devices.'
            )
          }
          onSignOut={() => void handleSignOut()}
        />

        {/* FLOATING TODAY'S SPLIT PROGRESS BUTTON */}
        <FloatingSplitButton
          items={savedSplit}
          visible={showFloatingSplit}
          onOpen={openSplitDrawer}
        />

        {/* MOBILE BOTTOM QUICK-ACTION BAR */}
        <MobileBottomBar
          activeSection={activeSection}
          splitDone={splitCompletedCount}
          splitTotal={savedSplit.length}
          onOpenSplit={openSplitDrawer}
          onOpenTimer={() => openTimerWithPreset('hiit')}
          onOpenAssessment={() => setShowAssessment(true)}
        />

        {/* OFFLINE STATUS INDICATOR (PWA) */}
        <OfflineIndicator />

        {/* NON-BLOCKING LAZY-LOADED MODALS & DRAWERS */}
        <Suspense fallback={null}>
          {authMounted && (
            <AuthGate
              isOpen={authModalOpen}
              contextReason={authContextReason}
              onClose={() => setAuthModalOpen(false)}
              onAuthenticated={(signedInUser) => {
                setUser(signedInUser);
                notify(
                  `Signed in as ${
                    signedInUser.displayName ||
                    signedInUser.email?.split('@')[0] ||
                    signedInUser.phoneNumber ||
                    'Athlete'
                  }`
                );
              }}
            />
          )}

          {syncConflict && (
            <SyncConflictModal
              isOpen={Boolean(syncConflict)}
              localData={syncConflict.localData}
              cloudData={syncConflict.cloudData}
              onResolve={(choice) => void resolveSyncConflict(choice)}
            />
          )}

          {timerMounted && (
            <KineticTimerModal
              isOpen={timerOpen}
              initialPreset={timerPreset}
              autoStartSeconds={timerAutoStartSec}
              onClose={handleCloseTimer}
              onNotify={notify}
            />
          )}

          {splitMounted && (
            <SplitDrawerModal
              isOpen={splitOpen}
              items={savedSplit}
              isSignedIn={Boolean(user)}
              onClose={() => setSplitOpen(false)}
              onToggleDone={toggleSplitDone}
              onRemoveItem={removeSplitItem}
              onClearAll={clearSplit}
              onOpenRestTimer={openTimerWithPreset}
              onRequestSignIn={(reason) => openSignIn(reason)}
              onNotify={notify}
            />
          )}
        </Suspense>

        {/* TOAST FEEDBACK */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.2 }}
              className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold shadow-xl whitespace-nowrap"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
