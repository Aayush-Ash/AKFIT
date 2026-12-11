import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { auth, FIREBASE_PROJECT_ID, googleProvider } from '../lib/firebase';

type AuthTab = 'email' | 'phone';
type EmailMode = 'signin' | 'signup';

interface AuthGateProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onAuthenticated: (user: User) => void;
  onContinueAsGuest: () => void;
}

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+61', label: 'AU +61' },
  { code: '+49', label: 'DE +49' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
];

function formatFirebaseAuthError(err: unknown): {
  message: string;
  setupHint?: string;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return { message: 'Sign-in window was closed before completing.' };
    case 'auth/popup-blocked':
      return {
        message: 'Your browser blocked the sign-in popup. Allow popups for this site and try again.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'Invalid email or password. Double-check your credentials or create an account.' };
    case 'auth/email-already-in-use':
      return { message: 'An account with this email already exists. Try signing in instead.' };
    case 'auth/weak-password':
      return { message: 'Password must be at least 6 characters long.' };
    case 'auth/invalid-email':
      return { message: 'Please enter a valid email address.' };
    case 'auth/invalid-phone-number':
      return { message: 'Enter a valid phone number with country code (e.g. +91 9876543210).' };
    case 'auth/invalid-verification-code':
      return { message: 'That 6-digit OTP code is incorrect. Please check the SMS and try again.' };
    case 'auth/code-expired':
      return { message: 'This OTP code has expired. Request a fresh code below.' };
    case 'auth/too-many-requests':
      return { message: 'Too many attempts. Please wait a minute before trying again.' };
    case 'auth/operation-not-allowed':
      return {
        message: 'This sign-in provider is not enabled yet in Firebase Console.',
        setupHint: `Enable it in Firebase Console → Project ${FIREBASE_PROJECT_ID} → Authentication → Sign-in method, or use Google Sign-In now.`,
      };
    case 'auth/billing-not-enabled':
      return {
        message: 'SMS OTP requires Phone Auth enabled (or a Firebase test phone number configured) in Firebase Console.',
        setupHint: `Add a test phone number in Firebase Console → Project ${FIREBASE_PROJECT_ID} → Authentication → Sign-in method → Phone, or use Google Sign-In.`,
      };
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
      return {
        message: 'Phone verification check could not complete on this domain.',
        setupHint: `Make sure this domain is listed under Firebase Console → Authentication → Settings → Authorized domains, and Phone provider is enabled.`,
      };
    default: {
      const raw = err instanceof Error ? err.message : 'Authentication failed. Please try again.';
      return { message: raw.replace(/^Firebase:\s*/i, '') };
    }
  }
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.615 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.64 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthGate({
  theme,
  onToggleTheme,
  onAuthenticated,
  onContinueAsGuest,
}: AuthGateProps) {
  const [activeTab, setActiveTab] = useState<AuthTab>('phone');
  const [emailMode, setEmailMode] = useState<EmailMode>('signin');

  // Email states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pendingEmailUser, setPendingEmailUser] = useState<User | null>(null);
  const [resetSent, setResetSent] = useState(false);

  // Phone + OTP states
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);

  // UI states
  const [loadingMethod, setLoadingMethod] = useState<
    'google' | 'email' | 'phone' | 'otp' | 'verify-check' | null
  >(null);
  const [errorState, setErrorState] = useState<{
    message: string;
    setupHint?: string;
  } | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  // Clean up RecaptchaVerifier on unmount
  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore cleanup errors
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  // Resend OTP countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  const clearAlerts = () => {
    setErrorState(null);
    setInfoNotice(null);
    setResetSent(false);
  };

  // 1. GOOGLE SIGN-IN
  const handleGoogleSignIn = async () => {
    clearAlerts();
    setLoadingMethod('google');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      onAuthenticated(cred.user);
    } catch (err) {
      setErrorState(formatFirebaseAuthError(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  // 2. EMAIL SIGN-IN / SIGN-UP
  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearAlerts();

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorState({ message: 'Please enter both your email and password.' });
      return;
    }

    setLoadingMethod('email');
    try {
      if (emailMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (fullName.trim()) {
          await updateProfile(cred.user, {
            displayName: fullName.trim().slice(0, 80),
          });
        }
        try {
          await sendEmailVerification(cred.user);
          setPendingEmailUser(cred.user);
          setInfoNotice(
            `Verification link sent to ${cleanEmail}. Check your inbox to verify your account.`
          );
        } catch {
          // If verification email fails to send, still allow proceeding
          onAuthenticated(cred.user);
        }
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        onAuthenticated(cred.user);
      }
    } catch (err) {
      setErrorState(formatFirebaseAuthError(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!pendingEmailUser) return;
    clearAlerts();
    setLoadingMethod('verify-check');
    try {
      await pendingEmailUser.reload();
      const refreshed = auth.currentUser ?? pendingEmailUser;
      if (refreshed.emailVerified) {
        onAuthenticated(refreshed);
      } else {
        setInfoNotice(
          'Email not verified yet — click the link in your inbox, or continue now and verify later.'
        );
      }
    } catch (err) {
      setErrorState(formatFirebaseAuthError(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  const handlePasswordReset = async () => {
    clearAlerts();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorState({ message: 'Enter your email address first to receive a password reset link.' });
      return;
    }
    setLoadingMethod('email');
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setResetSent(true);
      setInfoNotice(`Password reset link sent to ${cleanEmail}.`);
    } catch (err) {
      setErrorState(formatFirebaseAuthError(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  // 3. PHONE + OTP VERIFICATION
  const getOrCreateRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore clear error
      }
      recaptchaRef.current = null;
    }
    const verifier = new RecaptchaVerifier(auth, 'akf-recaptcha-container', {
      size: 'invisible',
    });
    recaptchaRef.current = verifier;
    return verifier;
  };

  const formatE164Phone = () => {
    const cleaned = phoneInput.trim().replace(/[\s\-()]/g, '');
    if (cleaned.startsWith('+')) return cleaned;
    return `${countryCode}${cleaned.replace(/^0+/, '')}`;
  };

  const handleSendOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    clearAlerts();

    const fullNumber = formatE164Phone();
    if (!/^\+[1-9]\d{7,14}$/.test(fullNumber)) {
      setErrorState({
        message: 'Enter a valid phone number (8–15 digits) with your country code.',
      });
      return;
    }

    setLoadingMethod('phone');
    try {
      const verifier = getOrCreateRecaptcha();
      const result = await signInWithPhoneNumber(auth, fullNumber, verifier);
      setConfirmationResult(result);
      setOtpDigits(['', '', '', '', '', '']);
      setResendCooldown(30);
      setInfoNotice(`6-digit OTP sent to ${fullNumber}`);
      window.setTimeout(() => otpInputRefs.current[0]?.focus(), 120);
    } catch (err) {
      setErrorState(formatFirebaseAuthError(err));
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore
        }
        recaptchaRef.current = null;
      }
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(5, pasted.length);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    clearAlerts();

    const code = otpDigits.join('');
    if (code.length !== 6) {
      setErrorState({ message: 'Enter all 6 digits of your verification code.' });
      return;
    }

    setLoadingMethod('otp');
    try {
      const cred = await confirmationResult.confirm(code);
      onAuthenticated(cred.user);
    } catch (err) {
      setErrorState(formatFirebaseAuthError(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  const fullFormattedPhone = formatE164Phone();
  const isOtpReady = otpDigits.every((d) => d.length === 1);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 dark:bg-[#090C11] dark:text-slate-100 grid grid-cols-1 lg:grid-cols-12">
      {/* Hidden container for Firebase Invisible reCAPTCHA */}
      <div id="akf-recaptcha-container" className="hidden" />

      {/* LEFT EDITORIAL ATHLETIC STAGE (Desktop) */}
      <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-10 overflow-hidden bg-[#0A0E14] text-white border-r border-slate-800/80">
        {/* Background Editorial Barbell Photography + Contrast Scrim */}
        {!imgFailed && (
          <img
            src="/src/assets/images/split_strength_barbell_1796926107500.jpg"
            alt="Olympic barbell resting on an architectural strength platform"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090C11] via-[#090C11]/75 to-[#090C11]/55" />

        {/* Wordmark */}
        <div className="relative z-10">
          <span className="font-display text-3xl font-bold tracking-tight text-white">
            AK<span className="text-[#B8F500]">Fitness</span>
          </span>
        </div>

        {/* Center Geometric Matrix Preview */}
        <div className="relative z-10 my-auto py-8">
          <p className="font-mono text-xs text-[#B8F500] mb-3">
            Athlete Performance Account
          </p>
          <h1 className="font-display text-5xl xl:text-6xl font-bold leading-[0.98] tracking-tight text-balance">
            One account. Every lift, wave, and split synced.
          </h1>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
            Sign in with Google, Email, or Phone OTP to unlock your personalized 6-axis strength diagnostic and keep your baseline matrix synced across sessions.
          </p>

          {/* Animated Minimalist SVG Performance Wave */}
          <div className="mt-8 pt-6 border-t border-white/10">
            <svg
              viewBox="0 0 360 76"
              className="w-full max-w-sm h-auto block"
              aria-hidden="true"
            >
              <line
                x1="0"
                y1="44"
                x2="360"
                y2="44"
                stroke="rgba(255,255,255,0.18)"
                strokeDasharray="4 4"
              />
              <motion.path
                d="M 4 44 C 36 44, 54 66, 86 64 C 122 62, 166 12, 224 14 C 276 16, 314 38, 356 38"
                fill="none"
                stroke="#B8F500"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              />
              <circle cx="86" cy="64" r="4" fill="#FB7185" />
              <circle cx="224" cy="14" r="5" fill="#B8F500" />
              <text
                x="224"
                y="6"
                textAnchor="middle"
                fill="#B8F500"
                fontSize="9"
                fontFamily="IBM Plex Mono, monospace"
              >
                SUPERCOMPENSATION
              </text>
            </svg>
          </div>
        </div>

        {/* Numbered Value Points */}
        <div className="relative z-10 grid grid-cols-3 gap-4 pt-6 border-t border-white/10 text-xs">
          <div>
            <div className="font-mono text-[#B8F500] font-semibold">01</div>
            <div className="text-slate-300 mt-0.5">Strength Matrix</div>
          </div>
          <div>
            <div className="font-mono text-[#B8F500] font-semibold">02</div>
            <div className="text-slate-300 mt-0.5">Anatomy Lab</div>
          </div>
          <div>
            <div className="font-mono text-[#B8F500] font-semibold">03</div>
            <div className="text-slate-300 mt-0.5">Cloud Sync</div>
          </div>
        </div>
      </div>

      {/* RIGHT INTERACTIVE LOGIN WORKSPACE */}
      <div className="lg:col-span-7 flex flex-col justify-between p-5 sm:p-8 lg:p-12">
        {/* Top Utility Row */}
        <div className="w-full max-w-md mx-auto flex items-center justify-between gap-4">
          <span className="lg:hidden font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            AK<span className="text-[#4D7C0F] dark:text-[#B8F500]">Fitness</span>
          </span>
          <span className="hidden lg:inline text-xs text-slate-500 dark:text-slate-400">
            Secure Authentication
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onContinueAsGuest}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white whitespace-nowrap px-2 py-1.5"
            >
              Continue as Guest
            </button>
          </div>
        </div>

        {/* Center Auth Card */}
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800/90 p-6 sm:p-8"
          >
            {/* Pending Email Verification State */}
            {pendingEmailUser ? (
              <div className="space-y-5">
                <div className="w-11 h-11 rounded-xl bg-[#B8F500]/15 text-[#4D7C0F] dark:text-[#B8F500] flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-3xl font-bold text-slate-950 dark:text-white">
                    Verify your email
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    We sent a confirmation link to{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {pendingEmailUser.email}
                    </strong>
                    . Open the link in your inbox, then continue to your strength test.
                  </p>
                </div>

                {infoNotice && (
                  <p className="text-xs text-[#4D7C0F] dark:text-[#B8F500] bg-[#B8F500]/10 border border-[#4D7C0F]/25 dark:border-[#B8F500]/25 rounded-xl p-3">
                    {infoNotice}
                  </p>
                )}

                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleCheckEmailVerified}
                    disabled={loadingMethod === 'verify-check'}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors disabled:opacity-60"
                  >
                    {loadingMethod === 'verify-check' && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    <span>I&apos;ve Verified My Email</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onAuthenticated(pendingEmailUser)}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-slate-400"
                  >
                    Continue to Strength Test Now
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                    Sign in to AKFitness
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Access your strength matrix, recovery curves, and saved split.
                  </p>
                </div>

                {/* Primary One-Click Google Sign-In */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loadingMethod !== null}
                  className="mt-6 w-full inline-flex items-center justify-center gap-3 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 hover:opacity-92 font-semibold text-sm transition-opacity disabled:opacity-60"
                >
                  {loadingMethod === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <GoogleIcon />
                  )}
                  <span>Continue with Google</span>
                </button>

                {/* Hairline Divider */}
                <div className="relative my-6 flex items-center">
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                  <span className="px-3 text-xs text-slate-500 dark:text-slate-400">
                    or use phone OTP / email
                  </span>
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                </div>

                {/* Segmented Method Tabs: Phone OTP | Email */}
                <div
                  role="tablist"
                  aria-label="Sign-in method"
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800"
                >
                  {(
                    [
                      { key: 'phone', label: 'Phone + OTP', icon: Phone },
                      { key: 'email', label: 'Email', icon: Mail },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setActiveTab(tab.key);
                          clearAlerts();
                        }}
                        className={`relative inline-flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                          active
                            ? 'text-slate-950'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="auth-tab-bg"
                            transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                            className="absolute inset-0 rounded-lg bg-[#B8F500]"
                          />
                        )}
                        <Icon className="w-3.5 h-3.5 relative z-10" />
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Error & Info Alerts */}
                {errorState && (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs space-y-1.5"
                  >
                    <p className="font-medium text-rose-700 dark:text-rose-300">
                      {errorState.message}
                    </p>
                    {errorState.setupHint && (
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {errorState.setupHint}
                      </p>
                    )}
                  </div>
                )}

                {infoNotice && !errorState && (
                  <div
                    role="status"
                    className="mt-4 rounded-xl border border-[#4D7C0F]/30 dark:border-[#B8F500]/30 bg-[#B8F500]/10 p-3 text-xs text-slate-800 dark:text-slate-200"
                  >
                    {infoNotice}
                  </div>
                )}

                {/* TAB CONTENT */}
                <AnimatePresence mode="wait">
                  {activeTab === 'phone' ? (
                    <motion.div
                      key={confirmationResult ? 'otp-step' : 'phone-step'}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="mt-5"
                    >
                      {!confirmationResult ? (
                        /* PHONE INPUT STEP */
                        <form onSubmit={handleSendOtp} className="space-y-4">
                          <div>
                            <label
                              htmlFor="auth-phone"
                              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                            >
                              Mobile Number
                            </label>
                            <div className="flex gap-2">
                              <select
                                aria-label="Country calling code"
                                value={countryCode}
                                onChange={(e) => setCountryCode(e.target.value)}
                                className="w-24 shrink-0 min-h-[44px] px-2.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                              >
                                {COUNTRY_CODES.map((c) => (
                                  <option key={c.code} value={c.code}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                id="auth-phone"
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel"
                                placeholder="98765 43210"
                                value={phoneInput}
                                onChange={(e) => setPhoneInput(e.target.value)}
                                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 font-mono text-sm tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                              />
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                              We&apos;ll send a 6-digit one-time verification code via SMS.
                            </p>
                          </div>

                          <button
                            type="submit"
                            disabled={loadingMethod !== null}
                            className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors disabled:opacity-60"
                          >
                            {loadingMethod === 'phone' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <span>Send OTP Code</span>
                                <ArrowRight className="w-4 h-4" />
                              </>
                            )}
                          </button>
                        </form>
                      ) : (
                        /* 6-DIGIT OTP VERIFICATION STEP */
                        <form onSubmit={handleVerifyOtp} className="space-y-5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                              <ShieldCheck className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8F500]" />
                              <span>
                                Code sent to{' '}
                                <strong className="font-mono text-slate-900 dark:text-white">
                                  {fullFormattedPhone}
                                </strong>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmationResult(null);
                                setOtpDigits(['', '', '', '', '', '']);
                                clearAlerts();
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                            >
                              <ArrowLeft className="w-3 h-3" />
                              <span>Change</span>
                            </button>
                          </div>

                          {/* 6 Individual OTP Digit Inputs */}
                          <div>
                            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                              Enter 6-Digit Verification Code
                            </label>
                            <div
                              className="grid grid-cols-6 gap-2"
                              onPaste={handleOtpPaste}
                            >
                              {otpDigits.map((digit, idx) => (
                                <input
                                  key={idx}
                                  ref={(el) => {
                                    otpInputRefs.current[idx] = el;
                                  }}
                                  type="text"
                                  inputMode="numeric"
                                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                                  maxLength={1}
                                  aria-label={`OTP digit ${idx + 1}`}
                                  value={digit}
                                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                                  className="w-full h-12 sm:h-13 text-center rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-300 dark:border-slate-700 font-mono text-xl font-semibold tabular-nums text-slate-950 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500] focus:ring-2 focus:ring-[#B8F500]/25 transition-all"
                                />
                              ))}
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={loadingMethod !== null || !isOtpReady}
                            className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors disabled:opacity-50"
                          >
                            {loadingMethod === 'otp' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <span>Verify OTP &amp; Continue</span>
                                <ArrowRight className="w-4 h-4" />
                              </>
                            )}
                          </button>

                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>Didn&apos;t receive the SMS?</span>
                            {resendCooldown > 0 ? (
                              <span className="font-mono tabular-nums">
                                Resend in {resendCooldown}s
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleSendOtp()}
                                className="font-semibold text-[#4D7C0F] dark:text-[#B8F500] hover:underline"
                              >
                                Resend OTP
                              </button>
                            )}
                          </div>
                        </form>
                      )}
                    </motion.div>
                  ) : (
                    /* EMAIL + PASSWORD TAB */
                    <motion.form
                      key="email-form"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      onSubmit={handleEmailSubmit}
                      className="mt-5 space-y-4"
                    >
                      {emailMode === 'signup' && (
                        <div>
                          <label
                            htmlFor="auth-name"
                            className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                          >
                            Your Name
                          </label>
                          <input
                            id="auth-name"
                            type="text"
                            autoComplete="name"
                            maxLength={80}
                            placeholder="Aayush Kashyap"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                          />
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="auth-email"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                        >
                          Email Address
                        </label>
                        <input
                          id="auth-email"
                          type="email"
                          autoComplete="email"
                          required
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="auth-password"
                            className="text-xs font-medium text-slate-600 dark:text-slate-400"
                          >
                            Password
                          </label>
                          {emailMode === 'signin' && (
                            <button
                              type="button"
                              onClick={handlePasswordReset}
                              className="text-[11px] font-medium text-[#4D7C0F] dark:text-[#B8F500] hover:underline"
                            >
                              {resetSent ? 'Reset link sent' : 'Forgot password?'}
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            id="auth-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete={
                              emailMode === 'signup' ? 'new-password' : 'current-password'
                            }
                            required
                            minLength={6}
                            placeholder="Minimum 6 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl bg-slate-50 dark:bg-[#090C11] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4D7C0F] dark:focus:border-[#B8F500]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loadingMethod !== null}
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors disabled:opacity-60"
                      >
                        {loadingMethod === 'email' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <span>
                              {emailMode === 'signin'
                                ? 'Sign In with Email'
                                : 'Create Account'}
                            </span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>

                      <div className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                        {emailMode === 'signin' ? (
                          <>
                            New to AKFitness?{' '}
                            <button
                              type="button"
                              onClick={() => {
                                setEmailMode('signup');
                                clearAlerts();
                              }}
                              className="font-semibold text-slate-900 dark:text-white hover:underline"
                            >
                              Create an account
                            </button>
                          </>
                        ) : (
                          <>
                            Already have an account?{' '}
                            <button
                              type="button"
                              onClick={() => {
                                setEmailMode('signin');
                                clearAlerts();
                              }}
                              className="font-semibold text-slate-900 dark:text-white hover:underline"
                            >
                              Sign in
                            </button>
                          </>
                        )}
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>
              </>
            )}
          </motion.div>
        </div>

        {/* Quiet Bottom Note */}
        <div className="w-full max-w-md mx-auto text-center text-[11px] text-slate-500 dark:text-slate-400">
          Your strength assessment and saved workout split stay private to your account.
        </div>
      </div>
    </div>
  );
}
