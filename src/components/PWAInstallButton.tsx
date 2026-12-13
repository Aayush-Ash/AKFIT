import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Button, Modal } from './ui';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Install AKFitness for offline gym access"
        className="inline-flex items-center gap-1.5 h-10 px-3 text-xs font-semibold rounded-xl border border-[var(--akf-accent-border)] text-[var(--akf-accent-text)] bg-[var(--akf-accent-soft)] hover:bg-[var(--akf-accent)] hover:text-[var(--akf-accent-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 h-10 px-3 text-xs font-semibold rounded-xl border border-[var(--akf-border-strong)] text-[var(--akf-text-secondary)] hover:border-[var(--akf-accent-border)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install</span>
        </button>

        <Modal
          isOpen={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          titleId="ios-pwa-guide-heading"
          title="Install AKFitness on iPhone / iPad"
          subtitle="Use calculators, workout log, and the HIIT timer offline right from your home screen."
          maxWidthClass="max-w-sm"
        >
          <ol className="mt-4 space-y-2.5 text-sm text-[var(--akf-text-secondary)] list-decimal list-inside">
            <li>
              Tap the <strong className="text-[var(--akf-text)]">Share</strong> icon in Safari&apos;s toolbar.
            </li>
            <li>
              Scroll down and tap{' '}
              <strong className="text-[var(--akf-text)]">Add to Home Screen</strong>.
            </li>
            <li>
              Tap <strong className="text-[var(--akf-text)]">Add</strong> to launch AKFitness in full-screen standalone mode.
            </li>
          </ol>
          <div className="mt-5">
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={() => setShowIOSGuide(false)}
            >
              Got it
            </Button>
          </div>
        </Modal>
      </>
    );
  }

  return null;
}
