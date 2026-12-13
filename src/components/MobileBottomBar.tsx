import {
  Activity,
  Calculator,
  ClipboardCheck,
  ListChecks,
  Timer,
} from 'lucide-react';

export type LabSectionId = 'muscle-lab' | 'recovery' | 'macro-engine' | 'splits';

interface MobileBottomBarProps {
  activeSection: LabSectionId | null;
  splitDone: number;
  splitTotal: number;
  onOpenSplit: () => void;
  onOpenTimer: () => void;
  onOpenAssessment: () => void;
}

export function MobileBottomBar({
  activeSection,
  splitDone,
  splitTotal,
  onOpenSplit,
  onOpenTimer,
  onOpenAssessment,
}: MobileBottomBarProps) {
  return (
    <nav
      aria-label="Mobile quick actions"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-[#F6F7F9]/95 dark:bg-[#090C11]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-15 px-1">
        <a
          href="#muscle-lab"
          aria-current={activeSection === 'muscle-lab' ? 'location' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
            activeSection === 'muscle-lab'
              ? 'text-[#4D7C0F] dark:text-[#B8F500]'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Muscles</span>
        </a>

        <a
          href="#macro-engine"
          aria-current={activeSection === 'macro-engine' ? 'location' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
            activeSection === 'macro-engine'
              ? 'text-[#4D7C0F] dark:text-[#B8F500]'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Calculator className="w-4 h-4" />
          <span>Macros</span>
        </a>

        <button
          type="button"
          onClick={onOpenSplit}
          className="relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium text-slate-700 dark:text-slate-300"
        >
          <span className="relative inline-flex">
            <ListChecks className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8F500]" />
            {splitTotal > 0 && (
              <span className="absolute -top-1.5 -right-3.5 px-1 rounded bg-[#B8F500] text-slate-950 font-mono text-[9px] font-bold leading-tight tabular-nums">
                {splitDone}/{splitTotal}
              </span>
            )}
          </span>
          <span>Split</span>
        </button>

        <button
          type="button"
          onClick={onOpenTimer}
          className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium text-slate-700 dark:text-slate-300"
        >
          <Timer className="w-4 h-4" />
          <span>Timer</span>
        </button>

        <button
          type="button"
          onClick={onOpenAssessment}
          className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium text-slate-700 dark:text-slate-300"
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Test</span>
        </button>
      </div>
    </nav>
  );
}
