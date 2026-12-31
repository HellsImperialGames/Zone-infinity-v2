import { ArrowUpFromLine, Heart, Home, Pause } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import { AnimatedNumber } from './AnimatedNumber';
import { CollapsibleHudDrawer } from './CollapsibleHudDrawer';
import { CryogonIcon } from './CryogonIcon';

interface HudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onHome: () => void;
  onExtractHoldChange: (held: boolean) => void;
}

const BANNER_COLORS = {
  cyan: 'border-cyan-300 text-cyan-200 bg-slate-950/88',
  purple: 'border-purple-400 text-purple-200 bg-purple-950/88',
  amber: 'border-amber-400 text-amber-200 bg-orange-950/90',
  emerald: 'border-emerald-400 text-emerald-200 bg-emerald-950/90',
  gold: 'border-yellow-300 text-yellow-100 bg-indigo-950/90',
  magenta: 'border-fuchsia-400 text-fuchsia-200 bg-indigo-950/90',
  crimson: 'border-rose-400 text-rose-200 bg-rose-950/90',
};

export function Hud({ hud, onPause, onHome, onExtractHoldChange }: HudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const waveProgressPct =
    hud.enemiesTotal > 0
      ? Math.max(
          0,
          Math.min(100, ((hud.enemiesTotal - hud.enemiesRemaining) / hud.enemiesTotal) * 100)
        )
      : 100;
  const isNightmare = hud.mode === 'nightmare';
  const isExtraction = hud.mode === 'extraction';
  const extractRingCircumference = 2 * Math.PI * 21;

  return (
    <div className="fixed inset-x-0 top-0 z-20 pointer-events-none safe-top safe-left safe-right">
      <div className="flex items-start justify-between gap-1.5 sm:gap-4 px-1.5 sm:px-2 pt-0.5 sm:pt-1">
        {/* Left: HP Bar, Combo & Overcharge */}
        <div className="flex flex-col gap-1 sm:gap-1.5 min-w-[104px] sm:min-w-[205px] shrink">
          <div
            className={`${
              isNightmare ? 'pixel-panel-crimson' : 'pixel-panel'
            } px-2 sm:px-3 py-1 sm:py-2 flex flex-col gap-0.5 sm:gap-1`}
          >
            <div className="flex items-center justify-between gap-1 sm:gap-2 text-[10px] sm:text-xs font-bold tabular-nums">
              <span className="flex items-center gap-1 sm:gap-1.5 text-slate-100">
                <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-400 fill-rose-400 shrink-0" />
                <span>HP</span>
              </span>
              <span className="font-pixel text-[9px] sm:text-[11px] text-white">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-2.5 sm:h-3 w-full bg-slate-950 border border-slate-700 overflow-hidden relative">
              <div
                className="smooth-bar-ghost absolute inset-y-0 left-0 bg-rose-300/65"
                style={{ width: `${hpPct}%` }}
              />
              <div
                className={`smooth-bar relative h-full ${
                  hpPct > 50
                    ? 'bg-gradient-to-r from-cyan-500 to-sky-300'
                    : hpPct > 25
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                      : 'bg-gradient-to-r from-rose-600 to-rose-400'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {hud.comboCount >= 3 && (
            <div className="px-1 font-pixel text-[11px] text-amber-300 drop-shadow-[0_2px_0_rgba(0,0,0,0.9)] tabular-nums">
              {hud.comboCount} HIT COMBO
            </div>
          )}

          {hud.overchargeTimer > 0 && (
            <div className="px-2.5 py-1 bg-amber-950/90 border border-amber-300 font-pixel text-[10px] text-amber-200 tabular-nums self-start shadow-md whitespace-nowrap">
              OVERCHARGE · {hud.overchargeTimer.toFixed(1)}S
            </div>
          )}
        </div>

        {/* Center: Collapsible Zone Tracker + Biome + Mode Badges */}
        <div className="flex flex-col items-center gap-1 max-w-[340px] flex-1 min-w-0">
          <CollapsibleHudDrawer
            className="w-full max-w-[270px]"
            accentClass={
              isNightmare
                ? 'border-rose-400/70 text-rose-200'
                : isExtraction
                  ? 'border-amber-400/70 text-amber-200'
                  : hud.isInfinite
                    ? 'border-fuchsia-400/70 text-fuchsia-200'
                    : 'border-cyan-400/60 text-cyan-200'
            }
            ariaLabel="Zone and wave tracker"
          >
            <div
              className={`${
                isNightmare ? 'pixel-panel-crimson' : 'pixel-panel'
              } px-2 sm:px-4 py-1 sm:py-1.5 flex flex-col items-center w-full`}
            >
              <div className="flex items-center gap-1 sm:gap-2 whitespace-nowrap max-w-full overflow-hidden">
                <span className="font-pixel text-[10px] sm:text-base text-white tabular-nums">
                  Z{hud.zone}
                </span>
                <span className="text-slate-500 hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`text-[10px] sm:text-sm font-semibold truncate ${
                    isNightmare
                      ? 'text-rose-200'
                      : isExtraction
                        ? 'text-amber-200'
                        : 'text-sky-200'
                  }`}
                >
                  {hud.biomeName}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-2 w-full">
                <span className="font-pixel text-[9px] sm:text-[10px] text-amber-200 tabular-nums whitespace-nowrap">
                  W{hud.wave}/{hud.totalWaves}
                </span>
                <div className="h-2 flex-1 bg-slate-950 border border-slate-700/80 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      isNightmare
                        ? 'bg-rose-400'
                        : isExtraction
                          ? 'bg-amber-400'
                          : hud.isInfinite
                            ? 'bg-fuchsia-400'
                            : 'bg-cyan-400'
                    }`}
                    style={{ width: `${waveProgressPct}%` }}
                  />
                </div>
                <span className="font-pixel text-[10px] text-slate-200 tabular-nums whitespace-nowrap">
                  {hud.enemiesRemaining} LEFT
                </span>
              </div>
            </div>

            <div className="mt-1 flex items-center gap-2 flex-wrap justify-center">
              {hud.isInfinite && (
                <div className="px-2.5 py-0.5 bg-indigo-950/92 border border-fuchsia-400 font-pixel text-[10px] tracking-wide text-fuchsia-200 shadow-md whitespace-nowrap">
                  ZONE 12+: INFINITE MODE
                </div>
              )}
              {isNightmare && (
                <div className="px-2.5 py-0.5 bg-rose-950/92 border border-rose-400 font-pixel text-[10px] tracking-wide text-rose-200 shadow-md whitespace-nowrap">
                  NIGHTMARE 2×
                </div>
              )}
              {isExtraction && (
                <div className="px-2.5 py-0.5 bg-amber-950/92 border border-amber-400 font-pixel text-[10px] tracking-wide text-amber-200 shadow-md whitespace-nowrap">
                  EXTRACTION 2.5×
                </div>
              )}
              {hud.eliteActive && !hud.boss && (
                <div className="px-2.5 py-0.5 bg-amber-950/92 border border-amber-400 font-pixel text-[10px] tracking-wide text-amber-200 shadow-md whitespace-nowrap">
                  ELITE
                </div>
              )}
            </div>
          </CollapsibleHudDrawer>

          {/* Top-Center Boss Health Bar (Form 1 / Overcharged Phase 2) */}
          {hud.boss && (
            <div className="mt-1 sm:mt-1.5 w-full max-w-[460px] min-w-[160px] sm:min-w-[340px] pointer-events-none px-0.5 sm:px-1">
              <div
                className="px-3 py-1.5 border-2"
                style={{
                  background:
                    hud.boss.form === 2 || hud.boss.transforming
                      ? 'rgba(10, 6, 22, 0.94)'
                      : 'rgba(6, 13, 26, 0.92)',
                  borderColor: hud.boss.accentHex,
                  boxShadow:
                    hud.boss.form === 2 || hud.boss.transforming
                      ? `0 0 22px ${hud.boss.accentHex}88, inset 0 1px 0 ${hud.boss.accentSecondaryHex}55`
                      : `0 6px 20px rgba(0,0,0,0.65), inset 0 1px 0 ${hud.boss.accentSecondaryHex}33`,
                }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0 truncate">
                    <span
                      className="font-pixel text-[11px] sm:text-xs tracking-wider"
                      style={{
                        color: hud.boss.form === 2 ? '#ffffff' : hud.boss.accentSecondaryHex,
                        textShadow: `0 2px 0 rgba(0,0,0,0.9), 0 0 10px ${hud.boss.accentHex}aa`,
                      }}
                    >
                      {hud.boss.name}
                    </span>
                    <span className="hidden sm:inline text-slate-400 mx-1.5" aria-hidden="true">
                      —
                    </span>
                    <span className="hidden sm:inline text-[11px] font-semibold text-slate-200/90">
                      {hud.boss.title}
                    </span>
                  </div>
                  <span
                    className="font-pixel text-[8px] sm:text-[9px] tracking-wider whitespace-nowrap shrink-0 px-1.5 py-0.5 border"
                    style={{
                      borderColor: hud.boss.accentHex,
                      color: hud.boss.form === 2 ? '#fef08a' : hud.boss.accentSecondaryHex,
                      background:
                        hud.boss.form === 2 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.85)',
                    }}
                  >
                    {hud.boss.phaseLabel}
                  </span>
                </div>

                <div className="mt-1 relative h-3 sm:h-3.5 w-full bg-slate-950 border border-slate-700/90 overflow-hidden">
                  {/* Trailing white damage ghost bar */}
                  <div
                    className="smooth-bar-ghost absolute inset-y-0 left-0 bg-white/75"
                    style={{ width: `${Math.max(0, Math.min(100, hud.boss.ghostRatio * 100))}%` }}
                  />
                  {/* Active HP bar */}
                  <div
                    className={`smooth-bar absolute inset-y-0 left-0 ${
                      hud.boss.form === 2 || hud.boss.transforming ? 'boss-bar-overcharge' : ''
                    }`}
                    style={{
                      width: `${Math.max(0, Math.min(100, hud.boss.displayRatio * 100))}%`,
                      backgroundImage:
                        hud.boss.form === 2 || hud.boss.transforming
                          ? `linear-gradient(90deg, ${hud.boss.accentHex}, ${hud.boss.accentSecondaryHex}, #ffffff, ${hud.boss.accentHex})`
                          : `linear-gradient(90deg, ${hud.boss.accentHex}, ${hud.boss.accentSecondaryHex})`,
                      boxShadow:
                        hud.boss.form === 2 || hud.boss.transforming
                          ? `0 0 14px ${hud.boss.accentHex}`
                          : 'none',
                    }}
                  />
                  <div className="absolute inset-0 flex items-center justify-end pr-1.5 font-pixel text-[8px] sm:text-[9px] text-white tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
                    {hud.boss.hp.toLocaleString()}/{hud.boss.maxHp.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Cryogons (Unbanked in Extraction!) + Extract Hold + Pause / Home */}
        <div className="flex items-start gap-1 sm:gap-2 pointer-events-auto shrink-0">
          <div
            className={`${
              isNightmare
                ? 'pixel-panel-crimson'
                : isExtraction
                  ? 'bg-amber-950/90 border-2 border-amber-400/80 shadow-lg'
                  : 'pixel-panel'
            } px-2 sm:px-3 py-1 sm:py-2 flex items-center gap-1.5 sm:gap-2`}
          >
            <CryogonIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <div className="leading-none text-right">
              {isExtraction ? (
                <>
                  <div className="font-pixel text-xs sm:text-sm text-amber-300 tabular-nums">
                    <AnimatedNumber value={hud.unbankedCryogons} durationMs={320} />
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold text-amber-200/85 uppercase tracking-wide whitespace-nowrap">
                    Unbanked
                  </div>
                </>
              ) : (
                <>
                  <div className="font-pixel text-xs sm:text-sm text-cyan-300 tabular-nums">
                    <AnimatedNumber value={hud.cryogonsTotal} durationMs={340} />
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold text-sky-200/80 tabular-nums">
                    +<AnimatedNumber value={hud.cryogonsRun} durationMs={280} /> run
                  </div>
                </>
              )}
            </div>
          </div>

          {isExtraction && hud.screen === 'PLAYING' && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                onExtractHoldChange(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onExtractHoldChange(false);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                onExtractHoldChange(false);
              }}
              onLostPointerCapture={() => onExtractHoldChange(false)}
              aria-label="Hold 1.5s to Extract"
              className={`relative min-w-[54px] min-h-[48px] px-2.5 flex items-center justify-center gap-1.5 border-2 font-pixel text-[10px] tracking-wider select-none touch-none cursor-pointer transition-colors ${
                hud.extractHoldProgress > 0
                  ? 'bg-amber-500/85 border-white text-slate-950'
                  : 'bg-amber-950/92 border-amber-400 text-amber-200'
              }`}
              style={{ touchAction: 'none' }}
            >
              <svg
                viewBox="0 0 48 48"
                className="w-7 h-7 -rotate-90 shrink-0 pointer-events-none"
              >
                <circle
                  cx="24"
                  cy="24"
                  r="21"
                  fill="none"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="4"
                />
                {hud.extractHoldProgress > 0 && (
                  <circle
                    cx="24"
                    cy="24"
                    r="21"
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="4"
                    strokeDasharray={extractRingCircumference}
                    strokeDashoffset={
                      extractRingCircumference * (1 - hud.extractHoldProgress)
                    }
                  />
                )}
              </svg>
              <div className="flex flex-col items-start leading-tight pr-0.5">
                <span className="flex items-center gap-1">
                  <ArrowUpFromLine className="w-3 h-3" />
                  <span>EXTRACT</span>
                </span>
                <span className="text-[8px] font-ui font-bold opacity-85">
                  HOLD 1.5S
                </span>
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause Game"
            className="pixel-btn min-w-[38px] min-h-[38px] sm:min-w-[48px] sm:min-h-[48px] flex items-center justify-center bg-slate-900/92 border-sky-400/55 text-sky-100 cursor-pointer"
          >
            <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={onHome}
            aria-label="Return Home"
            className="pixel-btn min-w-[48px] min-h-[48px] flex items-center justify-center bg-slate-900/92 border-slate-400/45 text-slate-100 cursor-pointer"
          >
            <Home className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Animated Zone Enter / Clear Banner */}
      {hud.zoneBanner && !hud.bossCutscene && !hud.bossDefeat && (
        <div
          key={hud.zoneBanner.id}
          className="mt-10 flex justify-center px-4 pointer-events-none"
        >
          <div
            className={`animate-banner-pop px-6 py-3 border-2 shadow-2xl text-center ${
              BANNER_COLORS[hud.zoneBanner.accent]
            }`}
          >
            <div className="font-pixel text-lg sm:text-2xl tracking-wider">
              {hud.zoneBanner.title}
            </div>
            <div className="mt-0.5 text-xs sm:text-sm font-semibold text-white/90">
              {hud.zoneBanner.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Mid-Fight 2.5s Boss Transformation Cutscene Overlay */}
      {hud.bossCutscene && (
        <div
          key={hud.bossCutscene.id}
          className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center"
        >
          <div className="boss-letterbox-top fixed inset-x-0 top-0 h-[10vh] max-h-16 bg-black/85 border-b border-white/15" />
          <div className="boss-letterbox-bottom fixed inset-x-0 bottom-0 h-[11vh] max-h-20 bg-black/85 border-t border-white/15" />

          <div
            className="boss-cutscene-banner relative w-full max-w-3xl mx-4 px-6 sm:px-10 py-5 sm:py-6 border-y-4 text-center"
            style={{
              background: 'rgba(6, 8, 18, 0.9)',
              borderColor: hud.bossCutscene.accentHex,
              boxShadow: `0 0 48px ${hud.bossCutscene.accentHex}77, 0 24px 60px rgba(0,0,0,0.85)`,
            }}
          >
            <div
              className="font-pixel text-[10px] sm:text-xs tracking-[0.26em] uppercase"
              style={{ color: hud.bossCutscene.accentSecondaryHex }}
            >
              AWAKENED · FORM II
            </div>
            <div
              className="mt-1.5 font-pixel text-xl sm:text-3xl md:text-4xl tracking-wider leading-tight text-white"
              style={{
                textShadow: `0 4px 0 #020617, 0 0 22px ${hud.bossCutscene.accentHex}`,
              }}
            >
              {hud.bossCutscene.form2Name}
            </div>
            <div
              className="mt-1.5 text-sm sm:text-lg font-bold tracking-wide"
              style={{ color: hud.bossCutscene.accentSecondaryHex }}
            >
              {hud.bossCutscene.form2Title}
            </div>
          </div>
        </div>
      )}

      {/* Boss Form 2 Defeated Slow-Motion Shatter Banner */}
      {hud.bossDefeat && (
        <div
          key={hud.bossDefeat.id}
          className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center px-4"
        >
          <div
            className="boss-defeat-pop px-8 py-5 border-2 text-center"
            style={{
              background: 'rgba(8, 12, 24, 0.92)',
              borderColor: '#facc15',
              boxShadow: `0 0 40px ${hud.bossDefeat.accentHex}88, 0 20px 50px rgba(0,0,0,0.85)`,
            }}
          >
            <div
              className="font-pixel text-2xl sm:text-4xl tracking-wider text-amber-300"
              style={{ textShadow: '0 4px 0 #020617, 0 0 20px rgba(250, 204, 21, 0.7)' }}
            >
              BOSS DEFEATED!
            </div>
            <div className="mt-1 font-pixel text-xs sm:text-sm text-white/95 tracking-wide">
              {hud.bossDefeat.bossName}
            </div>
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 bg-slate-950/90 border border-cyan-300/70">
              <CryogonIcon className="w-4 h-4 shrink-0" />
              <span className="font-pixel text-xs sm:text-sm text-cyan-200 tabular-nums">
                +{hud.bossDefeat.payout.toLocaleString()} CRYOGONS
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
