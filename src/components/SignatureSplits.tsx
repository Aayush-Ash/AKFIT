import { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, Dumbbell } from 'lucide-react';
import { SIGNATURE_SPLITS, type SignatureSplit } from '../data/fitnessData';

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
      className="py-16 sm:py-24 border-t border-slate-200 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8F500] mb-2">
            04. Structured Training Architecture
          </p>
          <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Load a proven weekly split in one click
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
            Each training block pairs compound mechanical tension with managed systemic fatigue. Preview the movements or send the full session straight to Today&apos;s Split.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-stretch">
          {SIGNATURE_SPLITS.map((split) => {
            const isExpanded = expandedId === split.id;
            const imgFailed = failedImages[split.id];
            const isRecommended = recommendedSplitId === split.id;

            return (
              <article
                key={split.id}
                className={`group flex flex-col justify-between rounded-2xl bg-white dark:bg-[#11161F] border overflow-hidden transition-colors ${
                  isRecommended
                    ? 'border-[#4D7C0F] dark:border-[#B8F500]'
                    : 'border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  {/* 4:3 Editorial Photograph with Zero-Broken-Image Fallback */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                    {!imgFailed ? (
                      <img
                        src={split.image}
                        alt={split.imageAlt}
                        referrerPolicy="no-referrer"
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
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{split.cadence}</span>
                      <span aria-hidden="true">·</span>
                      <span>{split.duration}</span>
                      <span aria-hidden="true">·</span>
                      <span>{split.level}</span>
                    </div>

                    <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">
                      {split.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mt-2">
                      {split.description}
                    </p>

                    {/* Expandable Exercise List Preview */}
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : split.id)}
                        className="w-full flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white py-1"
                      >
                        <span>
                          {isExpanded ? 'Hide session movements' : `Preview ${split.exercises.length} movements`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>

                      {isExpanded && (
                        <ul className="mt-3 space-y-2 text-xs">
                          {split.exercises.map((ex) => (
                            <li
                              key={ex.id}
                              className="flex items-baseline justify-between gap-2 text-slate-600 dark:text-slate-300"
                            >
                              <span className="truncate">{ex.name}</span>
                              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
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
                  <button
                    type="button"
                    onClick={() => onLoadPreset(split)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-[#B8F500] hover:border-[#B8F500] hover:text-slate-950 transition-colors whitespace-nowrap"
                  >
                    <span>{split.actionLabel}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
