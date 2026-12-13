import { Cloud, GitMerge, Laptop } from 'lucide-react';
import type { SplitExercise } from '../data/fitnessData';
import type { AssessmentProfile } from '../utils/assessmentScoring';
import { Button, Card, Modal } from './ui';

export interface SyncSideSummary {
  assessment: AssessmentProfile | null;
  savedSplit: SplitExercise[];
}

export type SyncResolutionChoice = 'cloud' | 'local' | 'merge';

interface SyncConflictModalProps {
  isOpen: boolean;
  localData: SyncSideSummary;
  cloudData: SyncSideSummary;
  onResolve: (choice: SyncResolutionChoice) => void;
}

export function SyncConflictModal({
  isOpen,
  localData,
  cloudData,
  onResolve,
}: SyncConflictModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => onResolve('cloud')}
      titleId="sync-conflict-heading"
      title="Choose which data to keep"
      subtitle="We found training data both on this device and in your cloud account. Nothing has been overwritten yet."
    >
      {/* Side-by-side comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-5">
        <Card muted padding="sm" className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--akf-text)]">
            <Laptop className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
            <span>This Device</span>
          </div>
          <div className="text-xs text-[var(--akf-text-muted)] space-y-1">
            <div>
              Matrix:{' '}
              <strong className="font-mono text-[var(--akf-text)]">
                {localData.assessment
                  ? `${localData.assessment.tierTitle} (${localData.assessment.overallScore}/100)`
                  : 'Not taken'}
              </strong>
            </div>
            <div>
              Today&apos;s Split:{' '}
              <strong className="font-mono text-[var(--akf-text)] tabular-nums">
                {localData.savedSplit.length} movements
              </strong>
            </div>
          </div>
        </Card>

        <Card muted padding="sm" className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--akf-text)]">
            <Cloud className="w-4 h-4 text-[var(--akf-accent-text)]" />
            <span>Cloud Account</span>
          </div>
          <div className="text-xs text-[var(--akf-text-muted)] space-y-1">
            <div>
              Matrix:{' '}
              <strong className="font-mono text-[var(--akf-text)]">
                {cloudData.assessment
                  ? `${cloudData.assessment.tierTitle} (${cloudData.assessment.overallScore}/100)`
                  : 'Not taken'}
              </strong>
            </div>
            <div>
              Today&apos;s Split:{' '}
              <strong className="font-mono text-[var(--akf-text)] tabular-nums">
                {cloudData.savedSplit.length} movements
              </strong>
            </div>
          </div>
        </Card>
      </div>

      {/* Resolution Actions */}
      <div className="space-y-2.5">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={() => onResolve('merge')}
        >
          <GitMerge className="w-4 h-4" />
          <span>Merge Both (Keep Newest Matrix + Combine Splits)</span>
        </Button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => onResolve('cloud')}
          >
            Use Cloud Account
          </Button>
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => onResolve('local')}
          >
            Use This Device
          </Button>
        </div>
      </div>
    </Modal>
  );
}
