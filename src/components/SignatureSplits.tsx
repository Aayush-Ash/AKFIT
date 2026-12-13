import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, ChevronDown, ChevronUp, Dumbbell } from 'lucide-react';
import { SIGNATURE_SPLITS, type SignatureSplit } from '../data/fitnessData';
import { Button, SectionHeader } from './ui';

interface SignatureSplitsProps {
  recommendedSplitId?: string;
  onLoadPreset: (split: SignatureSplit) => void;
}

export function SignatureSplits({
  recommendedSplitId,
  onLoadPreset,
}: SignatureSplitsProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section
      id="splits"
      className="py-16 sm:py-24 border-t border-[var(--akf-border)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeader
          kicker="04. Structured Training Architecture"
          title="Load a proven weekly split in one click"
          subtitle="Preview movements or load an entire training block directly into Today's Split."
          className="mb-12"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-stretch">
          {SIGNATURE_SPLITS.map((split, idx) => {
            const isExpanded = expandedId === split.id;
            const imgFailed = failedImages[split.id];
            const isRecommended = recommendedSplitId === split.id;

            return (
              <motion.article
                key={split.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.36,
                  delay: idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`group flex flex-col justify-between rounded-[var(--akf-radius-lg)] bg-[var(--akf-surface)] border overflow-hidden transition-colors ${
                  isRecommended
                    ? 'border-[var(--akf-accent-border)]'
                    : 'border-[var(--akf-border)] hover:border-[var(--akf-border-strong)]'
                }`}
              >
                <div>
                  {/* 4:3 Editorial Photograph with Zero-Broken-Image Fallback */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                    {!imgFailed ? (
                      <img
                        src={split.image}
                        alt={split.imageAlt}
                        width={1200}
                        height={900}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [split.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 to-slate-950 text-slate-400 p-6 text-center">
                        <Dumbbell className="w-8 h-8 text-[#B8F500]" />
                        <span className="font-display text-xl font-bold text-white">
                          {split.title}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none" />
                    <span className="absolute bottom-3 left-4 font-mono text-xs font-semibold text-white/95">
                      {split.index}. {split.category}
                      {isRecommended ? ' · Recommended Start' : ''}
                    </span>
                  </div>

                  {/* Editorial Card Body */}
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--akf-text-muted)]">
                      <span>{split.cadence}</span>
                      <span aria-hidden="true">·</span>
                      <span>{split.duration}</span>
                      <span aria-hidden="true">·</span>
                      <span>{split.level}</span>
                    </div>

                    <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--akf-text)] mt-2">
                      {split.title}
                    </h3>
                    <p className="text-sm text-[var(--akf-text-muted)] leading-relaxed mt-2">
                      {split.description}
                    </p>

                    {/* Expandable Exercise List Preview */}
                    <div className="mt-4 pt-2 border-t border-[var(--akf-border)]">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : split.id)}
                        aria-expanded={isExpanded}
                        className="w-full min-h-[44px] flex items-center justify-between text-xs font-medium text-[var(--akf-text-secondary)] hover:text-[var(--akf-text)] transition-colors cursor-pointer"
                      >
                        <span>
                          {isExpanded
                            ? 'Hide session movements'
                            : `Preview ${split.exercises.length} movements`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>

                      {isExpanded && (
                        <ul className="mt-1 pb-2 space-y-2 text-xs">
                          {split.exercises.map((ex) => (
                            <li
                              key={ex.id}
                              className="flex items-baseline justify-between gap-2 text-[var(--akf-text-secondary)]"
                            >
                              <span className="truncate">{ex.name}</span>
                              <span className="font-mono text-[11px] tabular-nums text-[var(--akf-text-muted)] shrink-0">
                                {ex.setsReps}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="px-5 pb-5 sm:px-6 sm:pb-6">
                  <Button
                    variant={isRecommended ? 'primary' : 'secondary'}
                    size="md"
                    fullWidth
                    onClick={() => onLoadPreset(split)}
                  >
                    <span>{split.actionLabel}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
