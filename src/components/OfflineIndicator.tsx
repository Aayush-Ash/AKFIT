import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 md:bottom-6 md:left-6 z-40 inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
      <span>Offline mode — Timer &amp; calculators active locally</span>
    </div>
  );
}
