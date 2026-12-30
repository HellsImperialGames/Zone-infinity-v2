import {
  Gift,
  Play,
  ScrollText,
  Settings,
  ShoppingBag,
  Trophy,
  UserCircle2,
  WifiOff,
} from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';
import { CryogonIcon } from './CryogonIcon';

interface TitleScreenProps {
  cryogons: number;
  highestZone: number;
  highestZoneNightmare: number;
  highestZoneExtraction: number;
  hasQuestReward: boolean;
  username: string;
  isOnline: boolean;
  onStart: () => void;
  onOpenShop: () => void;
  onOpenQuests: () => void;
  onOpenCodes: () => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
}

export function TitleScreen({
  cryogons,
  highestZone,
  highestZoneNightmare,
  highestZoneExtraction,
  hasQuestReward,
  username,
  isOnline,
  onStart,
  onOpenShop,
  onOpenQuests,
  onOpenCodes,
  onOpenSettings,
  onOpenAuth,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none safe-top safe-bottom safe-left safe-right overflow-y-auto">
      {/* Top Corners: Top-Left Account + Highest Zone, Top-Right Cryogons */}
      <div className="flex items-start justify-between gap-2 px-1 sm:px-2 pt-0.5 sm:pt-1">
        <div className="flex flex-wrap items-start gap-1.5 sm:gap-2.5 pointer-events-auto min-w-0">
          <button
            type="button"
            onClick={onOpenAuth}
            className={`pixel-btn min-h-[42px] sm:min-h-[54px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-1.5 sm:gap-2 text-left max-w-[175px] sm:max-w-[260px] cursor-pointer ${
              !isOnline
                ? 'bg-slate-900/90 border-amber-400/60 text-amber-100'
                : 'bg-slate-900/90 border-cyan-400/55 text-sky-100'
            }`}
          >
            {!isOnline ? (
              <WifiOff className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
            ) : (
              <UserCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-300 shrink-0" />
            )}
            <div className="leading-tight min-w-0">
              <div className="text-[9px] sm:text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Account
              </div>
              <div className="font-semibold text-[11px] sm:text-sm truncate whitespace-nowrap">
                {!isOnline
                  ? 'Offline'
                  : username || 'Guest — Log In'}
              </div>
            </div>
          </button>

          <div className="pixel-panel px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-1.5 sm:gap-2.5 min-h-[42px] sm:min-h-[54px]">
            <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
            <div className="leading-tight">
              <div className="text-[9px] sm:text-[10px] font-semibold tracking-wider text-slate-300">
                Best
              </div>
              <div className="flex items-baseline gap-1.5 sm:gap-2 font-pixel text-[11px] sm:text-sm text-white tabular-nums">
                <span>{highestZone > 0 ? `Z${highestZone}` : '—'}</span>
                {highestZoneNightmare > 0 && (
                  <span className="text-[9px] sm:text-[10px] text-rose-400">
                    NM Z{highestZoneNightmare}
                  </span>
                )}
                {highestZoneExtraction > 0 && (
                  <span className="text-[9px] sm:text-[10px] text-amber-300">
                    EXT Z{highestZoneExtraction}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="pixel-panel px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center gap-1.5 sm:gap-2.5 min-h-[42px] sm:min-h-[54px] pointer-events-auto shrink-0">
          <CryogonIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
          <div className="leading-tight text-right">
            <div className="text-[9px] sm:text-[10px] font-semibold tracking-wider text-sky-200/80">
              Cryogons
            </div>
            <div className="font-pixel text-[12px] sm:text-base text-cyan-300 tabular-nums">
              <AnimatedNumber value={cryogons} durationMs={460} />
            </div>
          </div>
        </div>
      </div>

      {/* Center Hero Title Lockup */}
      <div className="flex flex-col items-center text-center px-3 py-2 my-auto">
        <div className="animate-float-slow">
          <h1 className="font-pixel title-pixel-glow text-[clamp(1.65rem,5.4vw,3.75rem)] tracking-wider text-sky-100 leading-tight text-balance">
            ZONE INFINITY
          </h1>
        </div>

        {/* Primary Touch-Friendly Menu Buttons */}
        <div className="mt-4 sm:mt-7 flex flex-col items-center gap-2.5 sm:gap-3.5 w-full max-w-xl pointer-events-auto">
          <button
            type="button"
            onClick={onStart}
            className="pixel-btn w-full max-w-md min-h-[clamp(46px,9vh,60px)] px-6 sm:px-8 py-2.5 sm:py-3.5 flex items-center justify-center gap-2.5 sm:gap-3 bg-cyan-400 border-sky-100 text-slate-950 font-pixel text-[clamp(0.95rem,2.6vw,1.25rem)] tracking-wider cursor-pointer"
          >
            <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-slate-950 shrink-0" />
            <span className="whitespace-nowrap">Start</span>
          </button>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 w-full">
            <button
              type="button"
              onClick={onOpenShop}
              className="pixel-btn min-h-[44px] sm:min-h-[54px] px-2.5 sm:px-3 py-2 sm:py-2.5 flex items-center justify-center gap-1.5 sm:gap-2 bg-slate-900/90 border-sky-400/55 text-sky-100 font-semibold text-xs sm:text-base cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-300 shrink-0" />
              <span className="whitespace-nowrap">Shop</span>
            </button>
            <button
              type="button"
              onClick={onOpenQuests}
              className="relative pixel-btn min-h-[44px] sm:min-h-[54px] px-2.5 sm:px-3 py-2 sm:py-2.5 flex items-center justify-center gap-1.5 sm:gap-2 bg-slate-900/90 border-amber-400/65 text-amber-100 font-semibold text-xs sm:text-base cursor-pointer"
            >
              <ScrollText className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
              <span className="whitespace-nowrap">Quests</span>
              {hasQuestReward && (
                <span
                  aria-label="Reward ready to claim"
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-amber-400 border-2 border-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.95)] animate-pulse"
                />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenCodes}
              className="pixel-btn min-h-[44px] sm:min-h-[54px] px-2.5 sm:px-3 py-2 sm:py-2.5 flex items-center justify-center gap-1.5 sm:gap-2 bg-slate-900/90 border-purple-400/55 text-purple-100 font-semibold text-xs sm:text-base cursor-pointer"
            >
              <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-purple-300 shrink-0" />
              <span className="whitespace-nowrap">Codes</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="pixel-btn min-h-[44px] sm:min-h-[54px] px-2.5 sm:px-3 py-2 sm:py-2.5 flex items-center justify-center gap-1.5 sm:gap-2 bg-slate-900/90 border-slate-400/50 text-slate-100 font-semibold text-xs sm:text-base cursor-pointer"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 shrink-0" />
              <span className="whitespace-nowrap">Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Subtle Control Hint Strip */}
      <div className="flex items-center justify-center px-2 pb-0.5 sm:pb-1">
        <div className="text-[10px] sm:text-sm font-medium text-sky-100/75 tracking-wide text-center leading-tight">
          Touch Joystick + Attack / Dash on Mobile · WASD / Arrows, Space, Shift on Keyboard
        </div>
      </div>
    </div>
  );
}
