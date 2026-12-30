import { useEffect, useState } from 'react';
import { RotateCw, X } from 'lucide-react';

function isPortraitPhoneViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth && window.innerWidth < 900;
}

export function RotatePrompt() {
  const [shouldShow, setShouldShow] = useState<boolean>(() => isPortraitPhoneViewport());
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const update = () => {
      const portraitPhone = isPortraitPhoneViewport();
      setShouldShow(portraitPhone);
      if (!portraitPhone) {
        setDismissed(false);
      }
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  if (!shouldShow || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-3 z-[60] flex justify-center px-3 pointer-events-none safe-bottom"
    >
      <div className="pointer-events-auto modal-panel-enter w-full max-w-sm px-3.5 py-2.5 bg-slate-950/94 border-2 border-cyan-300/75 shadow-[0_10px_32px_rgba(0,0,0,0.7)] flex items-center gap-3">
        <div className="w-9 h-9 shrink-0 flex items-center justify-center bg-cyan-500/15 border border-cyan-300/50 rounded-sm">
          <RotateCw className="w-5 h-5 text-cyan-300 rotate-hint-icon" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-pixel text-[10px] tracking-wide text-cyan-200 leading-tight">
            ROTATE TO LANDSCAPE
          </div>
          <div className="text-[11px] text-slate-200/90 leading-snug">
            Rotate to Landscape for Best View
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss rotate prompt"
          className="pixel-btn min-w-[36px] min-h-[36px] flex items-center justify-center bg-slate-900 border-slate-500/70 text-slate-200 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
