import { Crosshair, Heart, Home, Shield, Skull, Swords, Timer, Users } from 'lucide-react';
import { getDuoDifficultyDef } from '../game/duoRift';
import { getDuelPerkDef } from '../game/multiplayer';
import type { DuoRiftHudSnapshot, MpArenaHudSnapshot } from '../game/types';
import { AnimatedNumber } from './AnimatedNumber';
import { CollapsibleHudDrawer } from './CollapsibleHudDrawer';
import { CryogonIcon } from './CryogonIcon';

// Live rival Zone & HP tracker shown at top during Zone Rush
export function ZoneRushRivalBar({
  localName,
  localZone,
  localHp,
  localMaxHp,
  localAlive,
  rivalName,
  rivalZone,
  rivalHp,
  rivalMaxHp,
  rivalAlive,
}: {
  localName: string;
  localZone: number;
  localHp: number;
  localMaxHp: number;
  localAlive: boolean;
  rivalName: string;
  rivalZone: number;
  rivalHp: number;
  rivalMaxHp: number;
  rivalAlive: boolean;
}) {
  const localPct = Math.max(0, Math.min(100, (localHp / Math.max(1, localMaxHp)) * 100));
  const rivalPct = Math.max(0, Math.min(100, (rivalHp / Math.max(1, rivalMaxHp)) * 100));

  return (
    <div className="fixed inset-x-0 top-[76px] sm:top-[84px] z-20 flex justify-center px-3 pointer-events-none">
      <div className="w-full max-w-2xl px-3.5 py-2 bg-slate-950/90 border-2 border-cyan-400/50 shadow-xl grid grid-cols-2 gap-3 sm:gap-5 items-center">
        {/* Local */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="truncate text-cyan-200">{localName} (You)</span>
            <span className="font-pixel text-[10px] text-white whitespace-nowrap">
              {localAlive ? `Z${localZone}` : `OUT · Z${localZone}`}
            </span>
          </div>
          <div className="mt-1 h-2 bg-slate-900 border border-slate-700 overflow-hidden relative">
            <div
              className="smooth-bar-ghost absolute inset-y-0 left-0 bg-rose-300/60"
              style={{ width: `${localPct}%` }}
            />
            <div
              className="smooth-bar relative h-full bg-gradient-to-r from-cyan-500 to-sky-300"
              style={{ width: `${localPct}%` }}
            />
          </div>
        </div>

        {/* Rival */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="truncate text-rose-200">{rivalName}</span>
            <span className="font-pixel text-[10px] text-white whitespace-nowrap">
              {rivalAlive ? `Z${rivalZone}` : `OUT · Z${rivalZone}`}
            </span>
          </div>
          <div className="mt-1 h-2 bg-slate-900 border border-slate-700 overflow-hidden relative">
            <div
              className="smooth-bar-ghost absolute inset-y-0 left-0 bg-amber-300/55"
              style={{ width: `${rivalPct}%` }}
            />
            <div
              className="smooth-bar relative h-full bg-gradient-to-r from-rose-600 to-rose-400"
              style={{ width: `${rivalPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// HUD overlay for 2-Player Co-Op DUO RIFT
export function DuoRiftHudOverlay({
  hud,
  localName,
  onLeave,
}: {
  hud: DuoRiftHudSnapshot;
  localName: string;
  onLeave: () => void;
}) {
  const localPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const partner = hud.partner;
  const partnerPct = partner
    ? Math.max(0, Math.min(100, (partner.hp / Math.max(1, partner.maxHp)) * 100))
    : 100;
  const diffDef = getDuoDifficultyDef(hud.difficulty);
  const wavePct =
    hud.enemiesTotal > 0
      ? Math.max(0, Math.min(100, ((hud.enemiesTotal - hud.enemiesRemaining) / hud.enemiesTotal) * 100))
      : 100;

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-20 pointer-events-none safe-top safe-left safe-right">
        <div className="flex items-start justify-between gap-1.5 sm:gap-3 px-1.5 sm:px-2 pt-1 sm:pt-1.5">
          {/* Left: Local + Partner HP */}
          <div className="flex flex-col gap-1 sm:gap-1.5 min-w-[104px] sm:min-w-[235px] shrink">
            <div className="pixel-panel px-2 sm:px-3 py-1 sm:py-1.5 flex flex-col gap-0.5 sm:gap-1">
              <div className="flex items-center justify-between gap-1 sm:gap-2 text-[10px] sm:text-xs font-bold">
                <span className="truncate text-cyan-200">{localName}</span>
                <span className="font-pixel text-[8px] sm:text-[10px] text-white tabular-nums flex items-center gap-0.5 sm:gap-1 whitespace-nowrap">
                  <Heart className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-cyan-300 fill-cyan-300 shrink-0" />
                  {hud.alive ? `${hud.hp}/${hud.maxHp}` : 'DOWN'}
                </span>
              </div>
              <div className="h-2.5 bg-slate-950 border border-slate-700 overflow-hidden relative">
                <div
                  className="smooth-bar-ghost absolute inset-y-0 left-0 bg-rose-400/65"
                  style={{ width: `${localPct}%` }}
                />
                <div
                  className={`smooth-bar relative h-full ${
                    hud.alive
                      ? 'bg-gradient-to-r from-cyan-500 to-sky-300'
                      : 'bg-rose-600'
                  }`}
                  style={{ width: `${localPct}%` }}
                />
              </div>
            </div>

            {partner && (
              <div className="px-3 py-1 bg-slate-950/88 border border-emerald-400/45 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="truncate text-emerald-200 flex items-center gap-1">
                    <Users className="w-3 h-3 shrink-0" />
                    {partner.username}
                  </span>
                  <span className="font-pixel text-[9px] text-white tabular-nums">
                    {partner.alive
                      ? `${partner.hp}/${partner.maxHp}`
                      : partner.reviveProgress > 0
                        ? `REV ${Math.round(partner.reviveProgress * 100)}%`
                        : 'DOWNED'}
                  </span>
                </div>
                <div className="h-2 bg-slate-950 border border-slate-700 overflow-hidden relative">
                  <div
                    className="smooth-bar-ghost absolute inset-y-0 left-0 bg-amber-300/55"
                    style={{ width: `${partner.alive ? partnerPct : partner.reviveProgress * 100}%` }}
                  />
                  <div
                    className={`smooth-bar relative h-full ${
                      partner.alive
                        ? 'bg-gradient-to-r from-emerald-500 to-emerald-300'
                        : 'bg-amber-400'
                    }`}
                    style={{ width: `${partner.alive ? partnerPct : partner.reviveProgress * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Center: Collapsible Zone / Wave / Enemies / Difficulty / 0.75x */}
          <CollapsibleHudDrawer
            className="min-w-[92px] sm:min-w-[215px]"
            accentClass="border-emerald-400/65 text-emerald-200"
            ariaLabel="Duo Rift zone and wave tracker"
          >
            <div className="pixel-panel px-2 sm:px-3.5 py-1 sm:py-1.5 flex flex-col items-center w-full">
              <div className="flex items-center gap-1 sm:gap-2 font-pixel text-[9px] sm:text-xs text-white whitespace-nowrap">
                <span>Z{hud.zone}</span>
                <span className="text-[7px] sm:text-[9px] px-1 sm:px-1.5 py-0.5 border" style={{ borderColor: diffDef.accentHex, color: diffDef.accentHex }}>
                  {diffDef.title.toUpperCase()}
                </span>
              </div>
              <div className="text-[9px] sm:text-[10px] font-semibold text-sky-200/85 truncate max-w-[140px] sm:max-w-none">
                {hud.biomeName} · W{hud.wave}/{hud.totalWaves}
              </div>
              <div className="mt-0.5 sm:mt-1 w-full flex items-center gap-1.5">
                <div className="flex-1 h-1.5 bg-slate-950 border border-slate-700 overflow-hidden">
                  <div
                    className="smooth-bar h-full bg-gradient-to-r from-emerald-400 to-cyan-300"
                    style={{ width: `${wavePct}%` }}
                  />
                </div>
                <span className="font-pixel text-[7px] sm:text-[8px] text-slate-200 tabular-nums whitespace-nowrap">
                  {hud.enemiesRemaining} LEFT
                </span>
              </div>
              <div className="mt-0.5 font-pixel text-[7px] sm:text-[8px] text-emerald-300/95 tracking-wide whitespace-nowrap">
                CO-OP · 0.75x SHARDS
              </div>
            </div>
          </CollapsibleHudDrawer>

          {/* Right: Shared Cryogons (0.75x rate) + Leave */}
          <div className="flex items-start gap-1 sm:gap-2 pointer-events-auto shrink-0">
            <div className="pixel-panel px-2 sm:px-3 py-1 sm:py-1.5 flex flex-col items-end min-w-[78px] sm:min-w-[110px]">
              <div className="flex items-center gap-1 sm:gap-1.5">
                <CryogonIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="font-pixel text-[10px] sm:text-sm text-cyan-300 tabular-nums">
                  <AnimatedNumber value={hud.projectedPayout} durationMs={320} />
                </span>
              </div>
              <div className="font-pixel text-[7px] sm:text-[8px] text-emerald-300 tracking-wide whitespace-nowrap">
                0.75x RATE
              </div>
            </div>

            <button
              type="button"
              onClick={onLeave}
              aria-label="Finish and Leave Duo Rift"
              className="pixel-btn min-w-[38px] min-h-[38px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center bg-slate-900/92 border-emerald-400/60 text-emerald-100 cursor-pointer"
            >
              <Home className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Top-Center Boss Health Bar */}
        {hud.boss && (
          <div className="mt-2 px-3 flex justify-center">
            <div className="w-full max-w-xl px-4 py-2 bg-slate-950/92 border-2 shadow-2xl" style={{ borderColor: hud.boss.accentHex }}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Skull className="w-4 h-4 shrink-0" style={{ color: hud.boss.accentHex }} />
                  <span className="font-pixel text-[11px] sm:text-xs text-white truncate">
                    {hud.boss.name}
                  </span>
                </div>
                <span className="font-pixel text-[9px] whitespace-nowrap" style={{ color: hud.boss.accentSecondaryHex }}>
                  {hud.boss.phaseLabel}
                </span>
              </div>
              <div className="mt-1.5 h-3 bg-slate-900 border border-slate-700 overflow-hidden relative">
                <div
                  className="smooth-bar-ghost absolute inset-y-0 left-0 bg-white/55"
                  style={{ width: `${hud.boss.ghostRatio * 100}%` }}
                />
                <div
                  className={`smooth-bar relative h-full ${hud.boss.form === 2 ? 'boss-bar-overcharge' : ''}`}
                  style={{
                    width: `${hud.boss.displayRatio * 100}%`,
                    background:
                      hud.boss.form === 2
                        ? `linear-gradient(90deg, ${hud.boss.accentHex}, ${hud.boss.accentSecondaryHex}, ${hud.boss.accentHex})`
                        : hud.boss.accentHex,
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Zone Banner */}
      {hud.zoneBanner && hud.countdown <= 0 && !hud.bossCutscene && (
        <div
          key={hud.zoneBanner.id}
          className="fixed inset-x-0 top-[110px] z-20 flex justify-center pointer-events-none px-4"
        >
          <div className="animate-banner-pop px-6 py-2 bg-slate-950/90 border-2 border-emerald-300/80 text-center">
            <div className="font-pixel text-base sm:text-lg text-white">{hud.zoneBanner.title}</div>
            <div className="text-xs font-semibold text-emerald-200">{hud.zoneBanner.subtitle}</div>
          </div>
        </div>
      )}

      {/* Boss 2.5s Transformation Cutscene Overlay */}
      {hud.bossCutscene && (
        <div key={hud.bossCutscene.id} className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between">
          <div className="boss-letterbox-top h-[13vh] bg-slate-950/95 border-b-2" style={{ borderColor: hud.bossCutscene.accentHex }} />
          <div className="boss-cutscene-banner text-center px-4">
            <div className="font-pixel text-xs tracking-[0.25em]" style={{ color: hud.bossCutscene.accentSecondaryHex }}>
              FORM II AWAKENING
            </div>
            <div className="mt-1 font-pixel text-2xl sm:text-4xl text-white drop-shadow-lg">
              {hud.bossCutscene.form2Name}
            </div>
            <div className="mt-1 text-sm font-semibold text-sky-100">{hud.bossCutscene.form2Title}</div>
          </div>
          <div className="boss-letterbox-bottom h-[13vh] bg-slate-950/95 border-t-2" style={{ borderColor: hud.bossCutscene.accentHex }} />
        </div>
      )}

      {/* Boss Defeat Pop */}
      {hud.bossDefeat && (
        <div key={hud.bossDefeat.id} className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none px-4">
          <div className="boss-defeat-pop pixel-panel px-8 py-5 text-center border-2" style={{ borderColor: hud.bossDefeat.accentHex }}>
            <div className="font-pixel text-lg sm:text-2xl text-white">{hud.bossDefeat.bossName} DEFEATED!</div>
            <div className="mt-1 font-pixel text-sm text-emerald-300">
              +{hud.bossDefeat.payout.toLocaleString()} RAW SHARDS
            </div>
          </div>
        </div>
      )}

      {/* Match Start Countdown */}
      {hud.countdown > 0 && (
        <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="pixel-panel px-10 py-6 text-center animate-banner-pop bg-slate-950/88 border-emerald-300">
            <div className="text-xs font-pixel text-emerald-200 tracking-widest">
              DUO RIFT BEGINS IN
            </div>
            <div className="mt-2 font-pixel text-6xl text-emerald-300 tabular-nums">
              {hud.countdown}
            </div>
          </div>
        </div>
      )}

      {/* Downed Notice */}
      {!hud.alive && (
        <div className="fixed inset-x-0 top-28 z-30 flex justify-center px-4 pointer-events-none">
          <div className="px-5 py-2.5 bg-rose-950/92 border-2 border-rose-400 font-pixel text-xs text-rose-100 shadow-xl">
            DOWNED — PARTNER CAN STAND NEAR YOU TO REVIVE!
          </div>
        </div>
      )}
    </>
  );
}

// Top HUD for shared-arena Bullet Hell Dodge & Fair 1v1 Arena
export function MpArenaHudOverlay({
  hud,
  localName,
  onLeave,
}: {
  hud: MpArenaHudSnapshot;
  localName: string;
  onLeave: () => void;
}) {
  const isDuel = hud.mode === 'duel_1v1';
  const localPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const localShieldPct =
    hud.maxShieldHp > 0
      ? Math.max(0, Math.min(100, (hud.shieldHp / hud.maxShieldHp) * 100))
      : 0;
  const rival = hud.rival;
  const rivalPct = rival
    ? Math.max(0, Math.min(100, (rival.hp / Math.max(1, rival.maxHp)) * 100))
    : 100;
  const rivalShieldPct =
    rival && rival.maxShieldHp > 0
      ? Math.max(0, Math.min(100, (rival.shieldHp / rival.maxShieldHp) * 100))
      : 0;

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-20 pointer-events-none safe-top safe-left safe-right">
        <div className="flex items-start justify-between gap-1.5 sm:gap-4 px-1.5 sm:px-2 pt-1 sm:pt-1.5">
          {/* Left: Local Player HP + Shield + Perk */}
          <div className="pixel-panel px-2 sm:px-3 py-1 sm:py-2 min-w-[98px] sm:min-w-[230px] flex flex-col gap-0.5 sm:gap-1 shrink">
            <div className="flex items-center justify-between gap-1 sm:gap-2 text-[10px] sm:text-xs font-bold">
              <span className="truncate text-cyan-200">{localName}</span>
              <span className="font-pixel text-[8px] sm:text-[10px] text-white tabular-nums whitespace-nowrap flex items-center gap-0.5 sm:gap-1">
                <Heart className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-cyan-300 fill-cyan-300 shrink-0" />
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-3 bg-slate-950 border border-slate-700 overflow-hidden relative">
              <div
                className="smooth-bar-ghost absolute inset-y-0 left-0 bg-rose-300/60"
                style={{ width: `${localPct}%` }}
              />
              <div
                className="smooth-bar relative h-full bg-gradient-to-r from-cyan-500 to-sky-300"
                style={{ width: `${localPct}%` }}
              />
            </div>
            {hud.maxShieldHp > 0 && (
              <div className="h-1.5 bg-slate-950 border border-purple-500/50 overflow-hidden">
                <div
                  className="smooth-bar h-full bg-purple-400"
                  style={{ width: `${localShieldPct}%` }}
                />
              </div>
            )}
            {isDuel && hud.perk && (
              <div className="flex items-center gap-1 text-[10px] font-semibold text-cyan-200/90">
                <Shield className="w-3 h-3 shrink-0" />
                <span className="truncate">{getDuelPerkDef(hud.perk).title}</span>
              </div>
            )}
          </div>

          {/* Center: Mode Info & Wave / Timer */}
          <div className="pixel-panel px-2 sm:px-4 py-1 sm:py-1.5 flex flex-col items-center min-w-[90px] sm:min-w-[190px]">
            <div className="flex items-center gap-1 sm:gap-1.5 font-pixel text-[9px] sm:text-xs text-white whitespace-nowrap">
              {isDuel ? (
                <>
                  <Swords className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-fuchsia-300" />
                  <span>FAIR 1V1</span>
                </>
              ) : (
                <>
                  <Crosshair className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300" />
                  <span>W{hud.waveTier}</span>
                </>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-semibold text-sky-200 tabular-nums whitespace-nowrap">
              <Timer className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              <span>{hud.survivalTime.toFixed(1)}s</span>
              {!isDuel && (
                <span className="text-amber-300 font-pixel text-[8px] sm:text-[9px]">
                  {hud.speedMult.toFixed(1)}×
                </span>
              )}
            </div>
            {!isDuel && (
              <div className="hidden sm:block text-[9px] font-pixel text-rose-300 tracking-wide">
                DASH ONLY · NO WEAPONS
              </div>
            )}
          </div>

          {/* Right: Rival HP + Leave Button */}
          <div className="flex items-start gap-1 sm:gap-2 pointer-events-auto shrink-0">
            {rival && (
              <div className="pixel-panel-crimson px-2 sm:px-3 py-1 sm:py-2 min-w-[94px] sm:min-w-[210px] flex flex-col gap-0.5 sm:gap-1">
                <div className="flex items-center justify-between gap-1 sm:gap-2 text-[10px] sm:text-xs font-bold">
                  <span className="truncate text-rose-200">{rival.username}</span>
                  <span className="font-pixel text-[8px] sm:text-[10px] text-white tabular-nums whitespace-nowrap">
                    {rival.alive ? `${rival.hp}/${rival.maxHp}` : 'KO'}
                  </span>
                </div>
                <div className="h-3 bg-slate-950 border border-slate-700 overflow-hidden relative">
                  <div
                    className="smooth-bar-ghost absolute inset-y-0 left-0 bg-amber-300/55"
                    style={{ width: `${rivalPct}%` }}
                  />
                  <div
                    className="smooth-bar relative h-full bg-gradient-to-r from-rose-600 to-rose-400"
                    style={{ width: `${rivalPct}%` }}
                  />
                </div>
                {rival.maxShieldHp > 0 && (
                  <div className="h-1.5 bg-slate-950 border border-purple-500/50 overflow-hidden">
                    <div
                      className="smooth-bar h-full bg-purple-400"
                      style={{ width: `${rivalShieldPct}%` }}
                    />
                  </div>
                )}
                {isDuel && rival.perk && (
                  <div className="text-[10px] font-semibold text-rose-200/90 truncate text-right">
                    {getDuelPerkDef(rival.perk).title}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onLeave}
              aria-label="Leave Match"
              className="pixel-btn min-w-[38px] min-h-[38px] sm:min-w-[46px] sm:min-h-[46px] flex items-center justify-center bg-slate-900/92 border-slate-400/55 text-slate-100 cursor-pointer"
            >
              <Home className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Countdown Banner (5s in Fair 1v1, 3s in Bullet Hell) */}
      {hud.countdown > 0 && (
        <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="pixel-panel px-10 py-6 text-center animate-banner-pop bg-slate-950/88 border-cyan-300">
            <div className="text-xs font-pixel text-sky-200 tracking-widest">
              {isDuel ? 'FAIR 1V1 BEGINS IN' : 'DODGE ARENA BEGINS IN'}
            </div>
            <div className="mt-2 font-pixel text-6xl text-cyan-300 tabular-nums">
              {hud.countdown}
            </div>
          </div>
        </div>
      )}

      {/* Eliminated / Waiting banner if local player fell first */}
      {!hud.alive && (
        <div className="fixed inset-x-0 top-24 z-30 flex justify-center px-4 pointer-events-none">
          <div className="px-5 py-2.5 bg-rose-950/92 border-2 border-rose-400 font-pixel text-xs text-rose-100 shadow-xl">
            ELIMINATED — FINALIZING MATCH...
          </div>
        </div>
      )}
    </>
  );
}
