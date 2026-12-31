import { useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface CollapsibleHudDrawerProps {
  children: ReactNode;
  accentClass?: string;
  defaultCollapsed?: boolean;
  className?: string;
  ariaLabel?: string;
}

const SWIPE_THRESHOLD_PX = 26;

/**
 * Sleek RPG-style collapsible top-center combat HUD drawer.
 * Players can swipe up on the panel (or tap ▲) to slide it cleanly off-screen,
 * leaving only an unobtrusive ▼ tab pinned at the top edge.
 * Tapping ▼ (or swiping down on it) smoothly slides the panel back into view.
 */
export function CollapsibleHudDrawer({
  children,
  accentClass = 'border-cyan-400/55 text-cyan-200',
  defaultCollapsed = false,
  className = '',
  ariaLabel = 'Zone HUD drawer',
}: CollapsibleHudDrawerProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const startYRef = useRef<number | null>(null);
  const swipedRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent) => {
    startYRef.current = e.clientY;
    swipedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (startYRef.current === null || swipedRef.current) return;
    const dy = e.clientY - startYRef.current;
    if (!collapsed && dy < -SWIPE_THRESHOLD_PX) {
      swipedRef.current = true;
      setCollapsed(true);
    } else if (collapsed && dy > SWIPE_THRESHOLD_PX) {
      swipedRef.current = true;
      setCollapsed(false);
    }
  };

  const handlePointerEnd = () => {
    startYRef.current = null;
  };

  return (
    <div
      className={`relative flex flex-col items-center pointer-events-none ${className}`}
      aria-label={ariaLabel}
    >
      {/* Expanded sliding panel */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className={`w-full flex flex-col items-center transition-all duration-250 ease-out origin-top touch-none select-none ${
          collapsed
            ? 'pointer-events-none opacity-0 -translate-y-full max-h-0 overflow-hidden'
            : 'pointer-events-auto opacity-100 translate-y-0 max-h-[160px]'
        }`}
      >
        {children}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (swipedRef.current) {
              swipedRef.current = false;
              return;
            }
            setCollapsed(true);
          }}
          aria-label="Collapse zone HUD"
          aria-expanded={!collapsed}
          className={`-mt-[1px] px-3.5 py-0.5 min-h-[18px] flex items-center justify-center bg-slate-950/92 border border-t-0 ${accentClass} hover:bg-slate-900 cursor-pointer transition-colors shadow-md`}
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Unobtrusive pinned ▼ tab when collapsed */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onClick={(e) => {
          e.stopPropagation();
          if (swipedRef.current) {
            swipedRef.current = false;
            return;
          }
          setCollapsed(false);
        }}
        aria-label="Expand zone HUD"
        aria-expanded={!collapsed}
        className={`flex items-center justify-center px-4 py-0.5 min-h-[22px] bg-slate-950/90 border border-t-0 ${accentClass} hover:bg-slate-900 cursor-pointer shadow-lg transition-all duration-200 touch-none select-none ${
          collapsed
            ? 'pointer-events-auto opacity-95 translate-y-0'
            : 'pointer-events-none opacity-0 -translate-y-2 h-0 py-0 min-h-0 overflow-hidden border-0'
        }`}
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
