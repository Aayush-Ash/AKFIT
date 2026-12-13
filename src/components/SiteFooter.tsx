import { ExternalLink, Moon, Sun } from 'lucide-react';

interface SiteFooterProps {
  theme: 'dark' | 'light';
  hasProfile: boolean;
  isSignedIn: boolean;
  onToggleTheme: () => void;
  onOpenAssessment: () => void;
  onOpenTimer: () => void;
  onOpenSplit: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function SiteFooter({
  theme,
  hasProfile,
  isSignedIn,
  onToggleTheme,
  onOpenAssessment,
  onOpenTimer,
  onOpenSplit,
  onSignIn,
  onSignOut,
}: SiteFooterProps) {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white/50 dark:bg-[#0B0F15] pt-12 pb-24 md:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-slate-200 dark:border-slate-800/80">
          {/* Brand & Summary */}
          <div className="md:col-span-5 space-y-3">
            <a
              href="#top"
              className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white inline-block"
            >
              AK<span className="text-[#4D7C0F] dark:text-[#B8F500]">Fitness</span>
            </a>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm">
              Biomechanics &amp; Precision Training Lab. Interactive anatomy mapping, recovery curve modeling, macro calculation, and interval timing.
            </p>
            <a
              href="https://github.com/Aayush-Ash/AKFitness"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-[#4D7C0F] dark:hover:text-[#B8F500] transition-colors"
            >
              <span>View source on GitHub</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Labs Links */}
          <div className="md:col-span-3 space-y-3">
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Training Labs
            </div>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <a href="#muscle-lab" className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Anatomical Muscle Lab
                </a>
              </li>
              <li>
                <a href="#recovery" className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Recovery Simulator
                </a>
              </li>
              <li>
                <a href="#macro-engine" className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Macro &amp; TDEE Engine
                </a>
              </li>
              <li>
                <a href="#splits" className="hover:text-slate-950 dark:hover:text-white transition-colors">
                  Signature Splits
                </a>
              </li>
            </ul>
          </div>

          {/* Tools & Session */}
          <div className="md:col-span-4 space-y-3">
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tools &amp; Account
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <button
                type="button"
                onClick={onOpenAssessment}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {hasProfile ? 'Retake Strength Test' : '2-Min Strength Test'}
              </button>
              <button
                type="button"
                onClick={onOpenTimer}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Interval Timer
              </button>
              <button
                type="button"
                onClick={onOpenSplit}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Today&apos;s Split
              </button>
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="hover:text-[#4D7C0F] dark:hover:text-[#B8F500] transition-colors font-medium"
                >
                  Sign in to sync
                </button>
              )}
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Disclaimer & Copyright */}
        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p className="max-w-2xl leading-relaxed">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Disclaimer:</span>{' '}
            AKFitness provides general exercise science estimates for educational and training-planning purposes only and is not medical or nutritional advice. Consult a qualified physician before starting any new training or nutrition protocol.
          </p>
          <span className="whitespace-nowrap shrink-0 font-mono">
            © {new Date().getFullYear()} AKFitness Lab
          </span>
        </div>
      </div>
    </footer>
  );
}
