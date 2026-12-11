import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
  ClipboardCheck,
  ListChecks,
  Loader2,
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
import { SupercompensationLab } from './components/SupercompensationLab';
import { MacroEngine } from './components/MacroEngine';
import { SignatureSplits } from './components/SignatureSplits';
import { KineticTimerModal, type TimerPresetKey } from './components/KineticTimerModal';
import { SplitDrawerModal } from './components/SplitDrawerModal';
import { AssessmentGate } from './components/AssessmentGate';
import { AuthGate } from './components/AuthGate';
import {
  SIGNATURE_SPLITS,
  type ExerciseItem,
  type SignatureSplit,
  type SplitExercise,
} from './data/fitnessData';
import type { AssessmentProfile } from './utils/assessmentScoring';
import {
  auth,
  fetchUserProfile,
  isUserVerifiedForFirestore,
  syncUserProfileToCloud,
} from './lib/firebase';

const STORAGE_KEY_SPLIT = 'akf_saved_split_v1';
const STORAGE_KEY_THEME = 'akf_theme';
const STORAGE_KEY_PROFILE = 'akf_assessment_profile_v1';

function loadLocalSplit(): SplitExercise[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SPLIT);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadLocalProfile(): AssessmentProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROFILE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AssessmentProfile;
    if (parsed && Array.isArray(parsed.matrixValues) && parsed.answers) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  });

  // Auth readiness & user state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [loadingCloudData, setLoadingCloudData] = useState(false);

  // Training profile & split
  const [profile, setProfile] = useState<AssessmentProfile | null>(loadLocalProfile);
  const [showAssessment, setShowAssessment] = useState<boolean>(false);
  const [savedSplit, setSavedSplit] = useState<SplitExercise[]>(loadLocalSplit);

  // UI overlays
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerPreset, setTimerPreset] = useState<TimerPresetKey>('hiit');
  const [splitOpen, setSplitOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const cloudHydratedRef = useRef(false);
  const debounceSyncRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Persist split locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SPLIT, JSON.stringify(savedSplit));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedSplit]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        cloudHydratedRef.current = false;
        return;
      }

      setGuestMode(false);
      setLoadingCloudData(true);

      try {
        const cloudRecord = await fetchUserProfile(nextUser.uid);
        if (cloudRecord) {
          if (cloudRecord.assessment) {
            setProfile(cloudRecord.assessment);
            localStorage.setItem(
              STORAGE_KEY_PROFILE,
              JSON.stringify(cloudRecord.assessment)
            );
            setShowAssessment(false);
          } else {
            const localProf = loadLocalProfile();
            setShowAssessment(!localProf);
          }

          if (cloudRecord.savedSplit.length > 0) {
            setSavedSplit(cloudRecord.savedSplit);
          }
        } else {
          const localProf = loadLocalProfile();
          setShowAssessment(!localProf);
        }
      } catch (err) {
        console.warn('Cloud profile sync unavailable, falling back to local profile.', err);
        const localProf = loadLocalProfile();
        setShowAssessment(!localProf);
      } finally {
        cloudHydratedRef.current = true;
        setLoadingCloudData(false);
      }
    });

    return () => unsub();
  }, []);

  // Debounced Firestore sync when savedSplit changes for authenticated verified users
  useEffect(() => {
    if (!authReady || !user || !cloudHydratedRef.current) return;
    if (!isUserVerifiedForFirestore(user)) return;

    if (debounceSyncRef.current) {
      window.clearTimeout(debounceSyncRef.current);
    }

    debounceSyncRef.current = window.setTimeout(() => {
      syncUserProfileToCloud(user, {
        assessment: profile,
        savedSplit,
      }).catch((err) => {
        console.warn('Background split sync deferred:', err);
      });
    }, 1200);

    return () => {
      if (debounceSyncRef.current) {
        window.clearTimeout(debounceSyncRef.current);
      }
    };
  }, [authReady, user, profile, savedSplit]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY_THEME, next);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setGuestMode(false);
      setMobileMenuOpen(false);
      notify('Signed out of AKFitness');
    } catch {
      notify('Could not sign out right now');
    }
  };

  const handleAssessmentComplete = (
    nextProfile: AssessmentProfile,
    loadRecommendedSplit: boolean
  ) => {
    setProfile(nextProfile);
    try {
      localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(nextProfile));
    } catch {
      // Ignore storage errors
    }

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

    if (user && isUserVerifiedForFirestore(user)) {
      syncUserProfileToCloud(user, {
        assessment: nextProfile,
        savedSplit: nextSplit,
      }).catch((err) => {
        console.warn('Assessment cloud sync deferred:', err);
      });
    }

    setShowAssessment(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(`Matrix calibrated: ${nextProfile.tierTitle} (${nextProfile.overallScore}/100)`);
  };

  const handleToggleExercise = (exercise: ExerciseItem) => {
    setSavedSplit((prev) => {
      const exists = prev.some((item) => item.name === exercise.name);
      if (exists) {
        notify(`Removed ${exercise.name} from split`);
        return prev.filter((item) => item.name !== exercise.name);
      }
      notify(`Added ${exercise.name} to Today's Split`);
      return [
        ...prev,
        {
          id: exercise.id,
          name: exercise.name,
          setsReps: exercise.setsReps,
          cue: exercise.cue,
          restSeconds: exercise.restSeconds,
          done: false,
        },
      ];
    });
  };

  const handleLoadPresetSplit = (split: SignatureSplit) => {
    setSavedSplit(split.exercises.map((ex) => ({ ...ex, done: false })));
    setSplitOpen(true);
    notify(`Loaded ${split.title} into Today's Split`);
  };

  const handleToggleSplitDone = (index: number) => {
    setSavedSplit((prev) =>
      prev.map((item, i) => (i === index ? { ...item, done: !item.done } : item))
    );
  };

  const handleRemoveSplitItem = (index: number) => {
    setSavedSplit((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClearSplit = () => {
    setSavedSplit([]);
    notify("Cleared Today's Split");
  };

  const openTimerWithPreset = (preset: TimerPresetKey = 'hiit') => {
    setSplitOpen(false);
    setMobileMenuOpen(false);
    setTimerPreset(preset);
    setTimerOpen(true);
  };

  // 1. Auth Initialization Splash
  if (!authReady || loadingCloudData) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#090C11] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center gap-3 p-6">
        <span className="font-display text-3xl font-bold tracking-tight">
          AK<span className="text-[#4D7C0F] dark:text-[#B8F500]">Fitness</span>
        </span>
        <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>{loadingCloudData ? 'Syncing your athlete profile...' : 'Loading session...'}</span>
        </div>
      </div>
    );
  }

  // 2. Login Gate (Google, Email, Phone + OTP)
  if (!user && !guestMode) {
    return (
      <AuthGate
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={(signedInUser) => {
          setUser(signedInUser);
          notify(
            `Welcome back, ${
              signedInUser.displayName ||
              signedInUser.email?.split('@')[0] ||
              signedInUser.phoneNumber ||
              'Athlete'
            }`
          );
        }}
        onContinueAsGuest={() => {
          setGuestMode(true);
          if (!profile) {
            setShowAssessment(true);
          }
        }}
      />
    );
  }

  // 3. Pre-Landing Strength Assessment Gate
  if (showAssessment) {
    return (
      <AssessmentGate
        initialAnswers={profile?.answers}
        theme={theme}
        onToggleTheme={toggleTheme}
        onComplete={handleAssessmentComplete}
        onSkip={() => setShowAssessment(false)}
      />
    );
  }

  const recommendedSplitObj = profile
    ? SIGNATURE_SPLITS.find((s) => s.id === profile.recommendedSplitId)
    : null;

  const accountLabel =
    user?.displayName ||
    user?.email?.split('@')[0] ||
    user?.phoneNumber ||
    null;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 dark:bg-[#090C11] dark:text-slate-100 transition-colors duration-200">
      {/* TOP BAR — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#F6F7F9]/90 dark:bg-[#090C11]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single Wordmark */}
          <a
            href="#top"
            className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
          >
            AK<span className="text-[#4D7C0F] dark:text-[#B8F500]">Fitness</span>
          </a>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#muscle-lab"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Muscle Lab
            </a>
            <a
              href="#recovery"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Recovery
            </a>
            <a
              href="#macro-engine"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Macro Engine
            </a>
            <a
              href="#splits"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Splits
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action (Desktop) / Mobile Drawer Trigger */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => openTimerWithPreset('hiit')}
              className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              <Timer className="w-4 h-4" />
              <span>Start Timer</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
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
              {[
                { href: '#muscle-lab', label: 'Muscle Lab' },
                { href: '#recovery', label: 'Recovery Curve' },
                { href: '#macro-engine', label: 'Macro Engine' },
                { href: '#splits', label: 'Signature Splits' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                >
                  {link.label}
                </a>
              ))}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openTimerWithPreset('hiit')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#B8F500] text-slate-950 text-xs font-semibold"
                >
                  <Timer className="w-4 h-4" />
                  <span>Start Timer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSplitOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold"
                >
                  <ListChecks className="w-4 h-4" />
                  <span>Split ({savedSplit.length})</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowAssessment(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-2 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{profile ? 'Retake' : 'Test'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-2 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                </button>
                {user ? (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-2 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setGuestMode(false);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-2 py-2 rounded-xl text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="top">
        {/* HERO SECTION */}
        <section className="pt-10 pb-14 sm:pt-16 sm:pb-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Proposition */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6 flex flex-col justify-between py-2"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm mb-4">
                    <span className="font-medium text-[#4D7C0F] dark:text-[#B8F500]">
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
                          Signed in as {accountLabel}
                        </span>
                      </>
                    )}
                  </div>

                  <h1 className="font-display text-[clamp(2.85rem,5.4vw,4.75rem)] font-bold leading-[0.98] tracking-tight text-slate-950 dark:text-white text-balance">
                    {profile
                      ? 'Your baseline is set. Build from real numbers.'
                      : 'Train with precision. Measure every adaptation.'}
                  </h1>
                  <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                    {profile
                      ? `Your 6-axis matrix, target muscles (${profile.priorityMuscles
                          .slice(0, 2)
                          .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
                          .join(' & ')}), recovery curve (RPE ${profile.startingRpe.toFixed(1)}), and macro calculator are now calibrated to your test results.`
                      : 'Map target muscles across front and back anatomy, model your 7-day supercompensation wave, calculate daily macros, and time every rest interval from one responsive lab.'}
                  </p>

                  {/* Primary + Secondary Workspace Actions */}
                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <a
                      href="#muscle-lab"
                      className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
                    >
                      <span>Explore Muscle Lab</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>

                    <button
                      type="button"
                      onClick={() => setSplitOpen(true)}
                      className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11161F] text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-500 text-sm font-medium transition-colors whitespace-nowrap"
                    >
                      <ListChecks className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8F500]" />
                      <span>Today&apos;s Split</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        ({savedSplit.length})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowAssessment(true)}
                      className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11161F] text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-500 text-sm font-medium transition-colors whitespace-nowrap"
                    >
                      <ClipboardCheck className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                      <span>{profile ? 'Retake Test' : 'Strength Test'}</span>
                    </button>

                    {user ? (
                      <button
                        type="button"
                        onClick={() => void handleSignOut()}
                        title="Sign out"
                        aria-label="Sign out"
                        className="inline-flex items-center justify-center w-[46px] h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11161F] text-slate-700 dark:text-slate-300 hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setGuestMode(false)}
                        className="inline-flex items-center gap-1.5 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11161F] text-slate-900 dark:text-slate-100 hover:border-[#4D7C0F] dark:hover:border-[#B8F500] text-sm font-medium transition-colors whitespace-nowrap"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Sign In</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={toggleTheme}
                      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                      className="inline-flex items-center justify-center w-[46px] h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11161F] text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 transition-colors"
                    >
                      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Personalized Starting Roadmap or General Methodology */}
                {profile ? (
                  <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        Where to Start · Personal Roadmap
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {profile.answers.daysPerWeek} days / wk
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                      {profile.startingRoadmap.map((stepText, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="font-mono text-xs text-[#4D7C0F] dark:text-[#B8F500] font-semibold mt-0.5">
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
                        Method
                      </div>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
                        Stretch-mediated mechanical tension paired with Banister recovery timing.
                      </p>
                    </div>
                    <div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        Baseline Calibration
                      </div>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
                        Take the 45-second strength test anytime to compute your personal matrix.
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
                <PerformanceRadar profile={profile} />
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
                    { figure: '10 Zones', detail: 'Interactive front & back anatomical scan' },
                    { figure: '30 Movements', detail: 'Curated with torque profiles & rest times' },
                    { figure: '7-Day Wave', detail: 'Live Banister fitness–fatigue simulation' },
                    { figure: '5 Timers', detail: 'Web Audio HIIT, Tabata & rest presets' },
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

        {/* 01. INTERACTIVE MUSCLE LAB */}
        <MuscleLab
          savedSplit={savedSplit}
          priorityMuscles={profile?.priorityMuscles}
          onToggleExercise={handleToggleExercise}
          onOpenSplit={() => setSplitOpen(true)}
        />

        {/* 02. SUPERCOMPENSATION & RECOVERY SIMULATOR */}
        <SupercompensationLab
          initialRpe={profile?.startingRpe ?? 8.0}
          initialRecovery={profile?.answers.sleepHours ?? 'baseline'}
        />

        {/* 03. MACRO & TDEE ENGINE */}
        <MacroEngine profile={profile} />

        {/* 04. SIGNATURE SPLITS */}
        <SignatureSplits
          recommendedSplitId={profile?.recommendedSplitId}
          onLoadPreset={handleLoadPresetSplit}
        />
      </main>

      {/* QUIET FOOTER */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <a
              href="#top"
              className="font-display text-xl font-bold tracking-tight text-slate-950 dark:text-white"
            >
              AK<span className="text-[#4D7C0F] dark:text-[#B8F500]">Fitness</span>
            </a>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              © {new Date().getFullYear()} AKFitness Performance Lab
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
            <a href="#muscle-lab" className="hover:text-slate-950 dark:hover:text-white">
              Muscle Lab
            </a>
            <a href="#recovery" className="hover:text-slate-950 dark:hover:text-white">
              Recovery
            </a>
            <a href="#macro-engine" className="hover:text-slate-950 dark:hover:text-white">
              Macro Engine
            </a>
            <a href="#splits" className="hover:text-slate-950 dark:hover:text-white">
              Splits
            </a>
            <button
              type="button"
              onClick={() => setShowAssessment(true)}
              className="text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium"
            >
              {profile ? 'Retake Strength Test' : 'Strength Test'}
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 font-medium"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setGuestMode(false)}
                className="text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* MODALS & DRAWERS */}
      <KineticTimerModal
        isOpen={timerOpen}
        initialPreset={timerPreset}
        onClose={() => setTimerOpen(false)}
        onNotify={notify}
      />

      <SplitDrawerModal
        isOpen={splitOpen}
        items={savedSplit}
        onClose={() => setSplitOpen(false)}
        onToggleDone={handleToggleSplitDone}
        onRemoveItem={handleRemoveSplitItem}
        onClearAll={handleClearSplit}
        onOpenRestTimer={openTimerWithPreset}
      />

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
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold shadow-xl whitespace-nowrap"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
