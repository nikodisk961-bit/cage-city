import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { canPrompt, isIOS, isInstalled, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!canPrompt && !isIOS)) return null;

  return (
    <>
      <button
        type="button"
        onClick={async () => {
          if (canPrompt) {
            await promptInstall();
          } else if (isIOS) {
            setShowIOSGuide((v) => !v);
          }
        }}
        className={`flex items-center justify-center gap-2 border border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/20 text-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-2 text-xs font-semibold' : 'px-4 py-2.5 text-xs font-semibold'
        }`}
      >
        {canPrompt ? <Download className="w-3.5 h-3.5" /> : <Share className="w-3.5 h-3.5" />}
        <span>Install App (Offline)</span>
      </button>

      {showIOSGuide && (
        <div className="bg-zinc-900/95 border border-zinc-700 rounded-lg p-3 text-xs text-zinc-200 flex items-start justify-between gap-3">
          <span>
            Tap <strong className="text-amber-300">Share</strong> in Safari, then choose{' '}
            <strong className="text-white">Add to Home Screen</strong> to install Nicholas Cages City offline.
          </span>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            aria-label="Close install instructions"
            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
