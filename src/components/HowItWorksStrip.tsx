import { motion } from 'motion/react';
import { ArrowUpRight, ClipboardCheck, Flame, SlidersHorizontal } from 'lucide-react';

interface HowItWorksStripProps {
  hasProfile: boolean;
  onStartAssessment: () => void;
  onOpenSplit: () => void;
}

export function HowItWorksStrip({
  hasProfile,
  onStartAssessment,
  onOpenSplit,
}: HowItWorksStripProps) {
  const steps = [
    {
      num: '01',
      title: 'Calibrate or Explore',
      body: 'Take the 2-minute strength check to personalize every lab, or start exploring right away as a guest.',
      icon: ClipboardCheck,
      actionLabel: hasProfile ? 'Retake strength test' : 'Take 2-min test',
      onClick: onStartAssessment,
    },
    {
      num: '02',
      title: 'Map Anatomy & Load',
      body: 'Pick target muscle zones, simulate your 7-day recovery curve, and compute exact daily macro targets.',
      icon: SlidersHorizontal,
      actionLabel: 'Explore Muscle Lab',
      href: '#muscle-lab',
    },
    {
      num: '03',
      title: 'Execute & Sync',
      body: 'Queue exercises into Today\u2019s Split, time rest intervals with audio cues, and sign in anytime to sync across devices.',
      icon: Flame,
      actionLabel: 'Open Today\u2019s Split',
      onClick: onOpenSplit,
    },
  ];

  return (
    <section
      aria-label="How AKFitness works"
      className="border-y border-[var(--akf-border)] bg-white/60 dark:bg-[#0D1118]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-7">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--akf-accent-text)]">
              How it works
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--akf-text)] mt-1">
              Three steps from baseline to session
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--akf-text-muted)]">
            No account required to train — save locally or sync later.
          </p>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <motion.li
                key={step.num}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.34,
                  delay: idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="rounded-[var(--akf-radius-md)] border border-[var(--akf-border)] bg-[var(--akf-surface)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--akf-border-strong)] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className="font-mono text-xs font-semibold text-[var(--akf-accent-text)]">
                      STEP {step.num}
                    </span>
                    <span className="w-9 h-9 rounded-[var(--akf-radius-sm)] border border-[var(--akf-border)] bg-[var(--akf-surface-muted)] inline-flex items-center justify-center text-[var(--akf-text-secondary)]">
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[var(--akf-text)]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-[var(--akf-text-muted)] leading-relaxed">
                    {step.body}
                  </p>
                </div>

                <div>
                  {step.href ? (
                    <a
                      href={step.href}
                      className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-[var(--akf-accent-text)] hover:underline"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={step.onClick}
                      className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-[var(--akf-accent-text)] hover:underline cursor-pointer"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
