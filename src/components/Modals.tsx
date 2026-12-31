import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpFromLine,
  Check,
  Flame,
  Gift,
  Home,
  Play,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  canEvolveWeapon,
  getMasteryBonusPercent,
  getMasteryProgressRatio,
  getXpToNextLevel,
  MASTERY_MAX_LEVEL,
  WEAPON_EVOLUTIONS,
} from '../game/mastery';
import { getSpriteBank } from '../game/sprites';
import {
  getUpgradeCost,
  SKIN_DEFINITIONS,
  UPGRADE_DEFINITIONS,
  WEAPON_DEFINITIONS,
  type SkinDefinition,
} from '../game/storage';
import { drawWeaponPreview } from '../game/weaponSprites';
import type {
  GameMode,
  GameSettings,
  HudSnapshot,
  SaveData,
  SkinId,
  UpgradeKey,
  WeaponId,
} from '../game/types';
import { AnimatedNumber } from './AnimatedNumber';
import { CryogonIcon } from './CryogonIcon';

function ModalBackdrop({
  children,
  onClose,
  crimson = false,
  wide = false,
  panelClassName = 'modal-panel-enter',
}: {
  children: React.ReactNode;
  onClose?: () => void;
  crimson?: boolean;
  wide?: boolean;
  panelClassName?: string;
}) {
  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-6 bg-slate-950/78 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={`${panelClassName} ${
          crimson ? 'pixel-panel-crimson' : 'pixel-panel'
        } relative w-full ${wide ? 'max-w-4xl' : 'max-w-2xl'} max-h-[94dvh] flex flex-col overflow-hidden`}
      >
        {children}
      </div>
    </div>
  );
}

function ModalHeader({
  title,
  subtitle,
  icon,
  rightSlot,
  onClose,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  rightSlot?: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-sky-400/20 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="shrink-0">{icon}</div>
        <div className="min-w-0">
          <h2 className="font-pixel text-base sm:text-lg text-white tracking-wide truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-sky-200/75 truncate">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {rightSlot}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="pixel-btn min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-900 border-slate-500/60 text-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}

// =============== MODE SELECTION POP-UP ===============

export function ModeSelectModal({
  onClose,
  onSelectMode,
  highestZone,
  highestZoneNightmare,
  highestZoneExtraction,
}: {
  onClose: () => void;
  onSelectMode: (mode: GameMode) => void;
  highestZone: number;
  highestZoneNightmare: number;
  highestZoneExtraction: number;
}) {
  return (
    <ModalBackdrop onClose={onClose} wide>
      <ModalHeader
        title="SELECT MODE"
        subtitle="Choose your challenge before deploying"
        icon={<Play className="w-5 h-5 text-cyan-300" />}
        onClose={onClose}
      />

      <div className="p-3 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 modal-scroll">
        {/* Normal Mode */}
        <button
          type="button"
          onClick={() => onSelectMode('normal')}
          className="mode-select-card-normal pixel-btn text-left p-3.5 sm:p-5 bg-sky-950/75 border-cyan-300 flex flex-col justify-between gap-3 sm:gap-4 min-h-[168px] sm:min-h-[210px] cursor-pointer group"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <Shield className="mode-icon-shield w-8 h-8 text-cyan-300" />
              <span className="font-pixel text-[11px] text-cyan-200">1× CRYOGONS</span>
            </div>
            <h3 className="mt-3 font-pixel text-lg text-white">NORMAL MODE</h3>
            <p className="mt-2 text-xs sm:text-sm text-sky-100/85 leading-relaxed">
              Standard tactical difficulty. All collected Cryogons are saved even if you fall.
            </p>
          </div>

          <div className="pt-3 border-t border-cyan-300/25 flex items-center justify-between text-xs font-semibold text-cyan-200">
            <span>Best: {highestZone > 0 ? `Zone ${highestZone}` : '—'}</span>
            <span className="font-pixel text-xs text-white group-hover:translate-x-0.5 transition-transform">
              DEPLOY →
            </span>
          </div>
        </button>

        {/* Nightmare Mode */}
        <button
          type="button"
          onClick={() => onSelectMode('nightmare')}
          className="mode-select-card-nightmare pixel-btn text-left p-3.5 sm:p-5 bg-rose-950/75 border-rose-400 flex flex-col justify-between gap-3 sm:gap-4 min-h-[168px] sm:min-h-[210px] cursor-pointer group"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <Flame className="mode-icon-flame w-8 h-8 text-rose-400" />
              <span className="font-pixel text-[11px] text-rose-200">2× CRYOGONS</span>
            </div>
            <h3 className="mt-3 font-pixel text-lg text-rose-100">NIGHTMARE</h3>
            <p className="mt-2 text-xs sm:text-sm text-rose-100/85 leading-relaxed">
              Crimson atmosphere and harder enemies. All collected Cryogons are saved even if you fall.
            </p>
          </div>

          <div className="pt-3 border-t border-rose-400/25 flex items-center justify-between text-xs font-semibold text-rose-200">
            <span>
              Best: {highestZoneNightmare > 0 ? `Zone ${highestZoneNightmare}` : '—'}
            </span>
            <span className="font-pixel text-xs text-white group-hover:translate-x-0.5 transition-transform">
              DEPLOY →
            </span>
          </div>
        </button>

        {/* Extraction Mode */}
        <button
          type="button"
          onClick={() => onSelectMode('extraction')}
          className="mode-select-card-extraction pixel-btn text-left p-3.5 sm:p-5 bg-amber-950/80 border-amber-400 flex flex-col justify-between gap-3 sm:gap-4 min-h-[168px] sm:min-h-[210px] cursor-pointer group"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <ArrowUpFromLine className="mode-icon-extract w-8 h-8 text-amber-300" />
              <span className="font-pixel text-[11px] text-amber-200">2.5× HIGH RISK</span>
            </div>
            <h3 className="mt-3 font-pixel text-lg text-amber-100">EXTRACTION</h3>
            <p className="mt-2 text-xs sm:text-sm text-amber-100/85 leading-relaxed">
              Mid-hard (+20% enemy stats) with 2.5× Unbanked Cryogons. Extract alive to keep them—die and lose 100%.
            </p>
          </div>

          <div className="pt-3 border-t border-amber-400/25 flex items-center justify-between text-xs font-semibold text-amber-200">
            <span>
              Best: {highestZoneExtraction > 0 ? `Zone ${highestZoneExtraction}` : '—'}
            </span>
            <span className="font-pixel text-xs text-white group-hover:translate-x-0.5 transition-transform">
              DEPLOY →
            </span>
          </div>
        </button>
      </div>
    </ModalBackdrop>
  );
}

// =============== EXTRACTION CHOICE POP-UP ===============

export function ExtractionChoiceModal({
  zone,
  biomeName,
  unbankedCryogons,
  onExtract,
  onPushDeeper,
}: {
  zone: number;
  biomeName: string;
  unbankedCryogons: number;
  onExtract: () => void;
  onPushDeeper: () => void;
}) {
  return (
    <ModalBackdrop>
      <ModalHeader
        title={`ZONE ${zone} CLEARED`}
        subtitle={`${biomeName} · Extraction Window Open`}
        icon={<ArrowUpFromLine className="w-6 h-6 text-amber-300" />}
      />

      <div className="p-5 flex flex-col gap-5">
        <div className="p-4 bg-amber-950/75 border-2 border-amber-400/80 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-amber-200 uppercase tracking-wide">
              Unbanked Cryogons at Risk
            </div>
            <div className="mt-1 text-xs text-amber-100/80">
              Bank 100% now, or push into Zone {zone + 1} for bigger 2.5× drops.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <CryogonIcon className="w-7 h-7" />
            <span className="font-pixel text-2xl sm:text-3xl text-amber-300 tabular-nums">
              {unbankedCryogons.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={onExtract}
            className="pixel-btn min-h-[68px] px-5 py-3 flex flex-col items-center justify-center bg-emerald-400 border-emerald-100 text-slate-950 cursor-pointer"
          >
            <span className="font-pixel text-sm sm:text-base tracking-wide">
              EXTRACT & CLAIM
            </span>
            <span className="mt-0.5 text-xs font-bold">
              Keep 100% ({unbankedCryogons.toLocaleString()} Cryogons)
            </span>
          </button>

          <button
            type="button"
            onClick={onPushDeeper}
            className="pixel-btn min-h-[68px] px-5 py-3 flex flex-col items-center justify-center bg-amber-500 border-amber-100 text-slate-950 cursor-pointer"
          >
            <span className="font-pixel text-sm sm:text-base tracking-wide">
              PUSH DEEPER
            </span>
            <span className="mt-0.5 text-xs font-bold">
              Risk All · Enter Zone {zone + 1}
            </span>
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

// =============== SKIN PIXEL PREVIEW CANVAS ===============

function SkinPreview({ skin }: { skin: SkinDefinition }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const bank = getSpriteBank();
    const sprite = bank.heroBySkin[skin.id][0];
    ctx.drawImage(sprite, 6, 4, 52, 58);
  }, [skin]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      className="w-16 h-16 pixel-canvas shrink-0"
    />
  );
}

function WeaponPreview({
  weaponId,
  evolved = false,
  className = 'w-16 h-16 pixel-canvas shrink-0',
}: {
  weaponId: WeaponId;
  evolved?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawWeaponPreview(ctx, weaponId, canvas.width, canvas.height, evolved);
  }, [weaponId, evolved]);

  return <canvas ref={canvasRef} width={72} height={72} className={className} />;
}

// =============== SHOP MODAL ===============

export function ShopModal({
  save,
  onClose,
  onBuyUpgrade,
  onBuyOrEquipSkin,
  onBuyOrEquipWeapon,
  onEvolveWeapon,
}: {
  save: SaveData;
  onClose: () => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onBuyOrEquipSkin: (skinId: SkinId) => void;
  onBuyOrEquipWeapon: (weaponId: WeaponId) => void;
  onEvolveWeapon: (weaponId: WeaponId) => void;
}) {
  const [tab, setTab] = useState<'upgrades' | 'skins' | 'weapons'>('upgrades');
  const [sparkleId, setSparkleId] = useState<string | null>(null);
  const [forgingWeaponId, setForgingWeaponId] = useState<WeaponId | null>(null);

  const triggerSparkle = (id: string) => {
    setSparkleId(id);
    window.setTimeout(() => setSparkleId((prev) => (prev === id ? null : prev)), 480);
  };

  const triggerEvolveForge = (weaponId: WeaponId) => {
    if (forgingWeaponId) return;
    setForgingWeaponId(weaponId);
    onEvolveWeapon(weaponId);
    window.setTimeout(() => {
      setForgingWeaponId((prev) => (prev === weaponId ? null : prev));
    }, 1500);
  };

  return (
    <ModalBackdrop onClose={onClose} panelClassName="shop-blueprint-enter">
      <ModalHeader
        title="CRYOGON SHOP"
        subtitle="Upgrades, suits, and weapons save automatically"
        icon={<ShoppingBag className="w-5 h-5 text-cyan-300" />}
        rightSlot={
          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-950/90 border border-cyan-400/40">
            <CryogonIcon className="w-5 h-5" />
            <span className="font-pixel text-sm text-cyan-300 tabular-nums">
              <AnimatedNumber value={save.cryogons} durationMs={380} />
            </span>
          </div>
        }
        onClose={onClose}
      />

      {/* Interactive Tabs */}
      <div className="flex flex-wrap items-center gap-2 px-5 pt-3 pb-2 shrink-0">
        <button
          type="button"
          onClick={() => setTab('upgrades')}
          style={{ animationDelay: '40ms' }}
          className={`pixel-btn min-h-[44px] px-4 py-2 text-sm font-semibold cursor-pointer ${
            tab === 'upgrades'
              ? 'shop-tab-active bg-cyan-400 border-white text-slate-950'
              : 'shop-tab-enter bg-slate-900 border-slate-600 text-slate-200'
          }`}
        >
          Upgrades
        </button>
        <button
          type="button"
          onClick={() => setTab('skins')}
          style={{ animationDelay: '100ms' }}
          className={`pixel-btn min-h-[44px] px-4 py-2 text-sm font-semibold cursor-pointer ${
            tab === 'skins'
              ? 'shop-tab-active bg-fuchsia-400 border-white text-slate-950'
              : 'shop-tab-enter bg-slate-900 border-slate-600 text-slate-200'
          }`}
        >
          Armor Suits
        </button>
        <button
          type="button"
          onClick={() => setTab('weapons')}
          style={{ animationDelay: '160ms' }}
          className={`pixel-btn min-h-[44px] px-4 py-2 text-sm font-semibold cursor-pointer ${
            tab === 'weapons'
              ? 'shop-tab-active bg-amber-400 border-white text-slate-950'
              : 'shop-tab-enter bg-slate-900 border-slate-600 text-slate-200'
          }`}
        >
          Weapons
        </button>
      </div>

      <div className="p-5 pt-2 modal-scroll">
        {tab === 'upgrades' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {UPGRADE_DEFINITIONS.map((def, cardIdx) => {
              const level = save.upgrades[def.key];
              const isMax = level >= def.maxLevel;
              const cost = getUpgradeCost(def, level, save.highestZone);
              const canAfford = save.cryogons >= cost && !isMax;

              return (
                <div
                  key={def.key}
                  style={{ animationDelay: `${cardIdx * 50}ms` }}
                  className="shop-card-cascade relative p-4 bg-slate-900/85 border border-sky-400/30 flex flex-col justify-between gap-3"
                >
                  {sparkleId === def.key && <span aria-hidden="true" className="shop-sparkle-burst" />}
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-semibold text-base text-white">
                        {def.name}
                      </h3>
                      <span className="font-pixel text-[11px] text-cyan-300 tabular-nums whitespace-nowrap">
                        LV {level}/{def.maxLevel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      {def.description}
                    </p>
                    <div className="mt-2.5 flex items-center gap-1">
                      {Array.from({ length: def.maxLevel }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-2 flex-1 ${
                            idx < level ? 'bg-cyan-400' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-sky-200 tabular-nums">
                      {def.valueLabel(level)}
                      {!isMax && (
                        <span className="text-emerald-300">
                          {' '}
                          → {def.valueLabel(level + 1)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      triggerSparkle(def.key);
                      onBuyUpgrade(def.key);
                    }}
                    className={`pixel-btn w-full min-h-[44px] px-4 py-2 flex items-center justify-center gap-2 text-sm font-bold cursor-pointer ${
                      isMax
                        ? 'bg-emerald-950 border-emerald-500/60 text-emerald-300'
                        : canAfford
                          ? 'bg-cyan-400 border-sky-100 text-slate-950'
                          : 'bg-slate-800 border-slate-600 text-slate-300'
                    }`}
                  >
                    {isMax ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>MAXED</span>
                      </>
                    ) : (
                      <>
                        <CryogonIcon className="w-4 h-4" />
                        <span className="font-pixel text-xs tabular-nums">
                          {cost.toLocaleString()}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : tab === 'skins' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {SKIN_DEFINITIONS.map((skin, cardIdx) => {
              const unlocked = save.unlockedSkins.includes(skin.id);
              const selected = save.selectedSkin === skin.id;
              const canAfford = save.cryogons >= skin.cost;

              return (
                <div
                  key={skin.id}
                  style={{ animationDelay: `${cardIdx * 50}ms` }}
                  className={`shop-card-cascade relative p-4 border flex flex-col justify-between gap-3 ${
                    selected
                      ? 'bg-slate-800/90 border-cyan-300'
                      : 'bg-slate-900/85 border-slate-600/60'
                  }`}
                >
                  {sparkleId === skin.id && <span aria-hidden="true" className="shop-sparkle-burst" />}
                  <div className="flex items-center gap-3">
                    <div className="bg-slate-950/90 border border-slate-700 p-1">
                      <SkinPreview skin={skin} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-white">
                        {skin.name}
                      </h3>
                      <div
                        className="mt-0.5 text-xs font-semibold"
                        style={{ color: skin.accent }}
                      >
                        {skin.perkLabel}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-300 leading-snug">
                        {skin.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => {
                      triggerSparkle(skin.id);
                      onBuyOrEquipSkin(skin.id);
                    }}
                    className={`pixel-btn w-full min-h-[44px] px-4 py-2 flex items-center justify-center gap-2 text-sm font-bold cursor-pointer ${
                      selected
                        ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                        : unlocked
                          ? 'bg-sky-500 border-sky-200 text-slate-950'
                          : canAfford
                            ? 'bg-fuchsia-400 border-white text-slate-950'
                            : 'bg-slate-800 border-slate-600 text-slate-300'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Equipped</span>
                      </>
                    ) : unlocked ? (
                      <span>Equip</span>
                    ) : (
                      <>
                        <CryogonIcon className="w-4 h-4" />
                        <span className="font-pixel text-xs tabular-nums">
                          {skin.cost.toLocaleString()}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {WEAPON_DEFINITIONS.map((weapon, cardIdx) => {
              const unlocked = save.unlockedWeapons.includes(weapon.id);
              const selected = save.selectedWeapon === weapon.id;
              const canAfford = save.cryogons >= weapon.cost;
              const mastery = save.weaponMastery?.[weapon.id] ?? {
                masteryLevel: 1,
                masteryXP: 0,
                evolved: false,
              };
              const evoDef = WEAPON_EVOLUTIONS[weapon.id];
              const evolved = mastery.evolved;
              const readyToEvolve = unlocked && canEvolveWeapon(mastery);
              const xpNeeded = getXpToNextLevel(weapon.id, mastery.masteryLevel);
              const xpRatio = getMasteryProgressRatio(weapon.id, mastery);
              const dmgBonusPct = getMasteryBonusPercent(mastery);

              return (
                <div
                  key={weapon.id}
                  style={{ animationDelay: `${cardIdx * 50}ms` }}
                  className={`shop-card-cascade relative p-3.5 sm:p-4 border flex flex-col justify-between gap-2.5 ${
                    evolved
                      ? 'evolved-card-aura bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-amber-950/35 border-amber-300/85'
                      : selected
                        ? 'bg-slate-800/90 border-amber-300'
                        : 'bg-slate-900/85 border-slate-600/60'
                  }`}
                >
                  {sparkleId === weapon.id && <span aria-hidden="true" className="shop-sparkle-burst" />}
                  <div className="flex items-start gap-3">
                    <div
                      className={`bg-slate-950/90 border p-1 shrink-0 ${
                        evolved ? 'border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.35)]' : 'border-slate-700'
                      }`}
                    >
                      <WeaponPreview weaponId={weapon.id} evolved={evolved} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className={`font-semibold text-sm sm:text-base leading-tight ${evolved ? 'text-amber-200' : 'text-white'}`}>
                          {evolved ? evoDef.evolvedName : weapon.name}
                        </h3>
                        {evolved && (
                          <span className="px-1.5 py-0.5 bg-amber-400/20 border border-amber-300/75 font-pixel text-[9px] text-amber-200 whitespace-nowrap">
                            EVOLVED ★
                          </span>
                        )}
                      </div>
                      <div
                        className="mt-0.5 text-[10px] sm:text-[11px] font-pixel tracking-wide"
                        style={{ color: evolved ? evoDef.auraColor : weapon.accent }}
                      >
                        {evolved ? evoDef.evolvedTag : weapon.tag}
                      </div>
                      <p className="mt-1 text-[11px] sm:text-xs text-slate-300 leading-snug">
                        {evolved ? evoDef.evolvedSummary : weapon.description}
                      </p>
                    </div>
                  </div>

                  {/* Mastery Progress Bar (Unlocked) */}
                  {unlocked ? (
                    <div className="px-2.5 py-2 bg-slate-950/75 border border-slate-700/80 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
                        <span className="font-pixel text-cyan-200 whitespace-nowrap">
                          MASTERY LV. {mastery.masteryLevel} / {MASTERY_MAX_LEVEL}
                        </span>
                        <span className={`font-pixel tabular-nums whitespace-nowrap ${evolved ? 'text-amber-300' : 'text-emerald-300'}`}>
                          +{dmgBonusPct}% DMG
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-800 border border-slate-600/70 overflow-hidden">
                        <div
                          className={`smooth-bar h-full ${
                            evolved
                              ? 'mastery-bar-fill bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300'
                              : readyToEvolve
                                ? 'mastery-bar-fill bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-400'
                                : 'mastery-bar-fill bg-gradient-to-r from-cyan-400 via-sky-300 to-cyan-400'
                          }`}
                          style={{ width: `${Math.round(xpRatio * 100)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 tabular-nums">
                        <span>
                          {mastery.masteryLevel >= MASTERY_MAX_LEVEL
                            ? evolved
                              ? 'Max Evolution Active'
                              : 'READY TO EVOLVE!'
                            : `${mastery.masteryXP.toLocaleString()} / ${xpNeeded.toLocaleString()} XP`}
                        </span>
                        <span className="text-slate-300">
                          {evolved ? '★ Mastered' : `Lv. ${MASTERY_MAX_LEVEL} Evo`}
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {/* Mastery Info Preview */}
                  {!evolved && (
                    <div className="px-2.5 py-1.5 bg-amber-950/25 border border-amber-400/25 text-[10px] sm:text-[11px] leading-snug text-amber-100/85">
                      <span className="font-pixel text-[9px] text-amber-300 mr-1">
                        LV.50 EVO →
                      </span>
                      <strong className="text-amber-200">{evoDef.evolvedName}:</strong>{' '}
                      {evoDef.evolvedSummary}
                    </div>
                  )}

                  {/* Actions: EQUIP + EVOLVE side-by-side when unlocked, or BUY when locked */}
                  {unlocked ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          triggerSparkle(weapon.id);
                          onBuyOrEquipWeapon(weapon.id);
                        }}
                        className={`pixel-btn min-h-[44px] px-2.5 py-2 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold cursor-pointer ${
                          selected
                            ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                            : 'bg-sky-500 border-sky-200 text-slate-950'
                        }`}
                      >
                        {selected ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" />
                            <span>Equipped</span>
                          </>
                        ) : (
                          <span>Equip</span>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={!readyToEvolve}
                        onClick={() => triggerEvolveForge(weapon.id)}
                        className={`pixel-btn min-h-[44px] px-2 py-2 flex items-center justify-center gap-1.5 text-[10px] sm:text-xs font-pixel cursor-pointer ${
                          evolved
                            ? 'bg-amber-950/60 border-amber-300/60 text-amber-200'
                            : readyToEvolve
                              ? 'evolve-btn-ready'
                              : 'bg-slate-800/90 border-slate-600/75 text-slate-400'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {evolved
                            ? 'EVOLVED ★'
                            : readyToEvolve
                              ? 'EVOLVE'
                              : 'Lv. 50 Req'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        triggerSparkle(weapon.id);
                        onBuyOrEquipWeapon(weapon.id);
                      }}
                      className={`pixel-btn w-full min-h-[44px] px-4 py-2 flex items-center justify-center gap-2 text-sm font-bold cursor-pointer ${
                        canAfford
                          ? 'bg-amber-400 border-white text-slate-950'
                          : 'bg-slate-800 border-slate-600 text-slate-300'
                      }`}
                    >
                      <CryogonIcon className="w-4 h-4" />
                      <span className="font-pixel text-xs tabular-nums">
                        {weapon.cost.toLocaleString()}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dramatic Weapon Forging Evolution Overlay */}
      {forgingWeaponId && (
        <div
          aria-live="polite"
          className="forge-overlay absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-slate-950/90 backdrop-blur-sm pointer-events-none px-4 text-center"
        >
          <div className="relative flex items-center justify-center">
            <div className="forge-ring absolute w-40 h-40 rounded-full border-4 border-amber-300 shadow-[0_0_40px_rgba(250,204,21,0.9)]" />
            <div
              className="forge-ring absolute w-28 h-28 rounded-full border-4 border-cyan-300"
              style={{ animationDelay: '120ms' }}
            />
            <div className="forge-weapon-reveal p-3 bg-slate-900/90 border-2 border-amber-300 shadow-[0_0_45px_rgba(250,204,21,0.7)]">
              <WeaponPreview
                weaponId={forgingWeaponId}
                evolved
                className="w-24 h-24 pixel-canvas"
              />
            </div>
          </div>
          <div>
            <div className="font-pixel text-xs tracking-widest text-amber-300">
              EVOLUTION FORGED ★
            </div>
            <div className="mt-1 font-pixel text-lg sm:text-xl text-white">
              {WEAPON_EVOLUTIONS[forgingWeaponId].evolvedName}
            </div>
            <div className="mt-1 text-xs text-cyan-200 max-w-sm">
              {WEAPON_EVOLUTIONS[forgingWeaponId].evolvedSummary}
            </div>
          </div>
        </div>
      )}
    </ModalBackdrop>
  );
}

// =============== CODES MODAL ===============

export function CodesModal({
  onClose,
  onRedeemCode,
  redeemedCount,
}: {
  onClose: () => void;
  onRedeemCode: (code: string) => { ok: boolean; message: string };
  redeemedCount: number;
}) {
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string; key: number } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const res = onRedeemCode(input);
    setFeedback({ ...res, key: Date.now() });
    if (res.ok) setInput('');
  };

  return (
    <ModalBackdrop onClose={onClose} panelClassName="settings-gear-enter">
      <ModalHeader
        title="REDEEM CODES"
        subtitle="Enter a reward code to claim bonus Cryogons"
        icon={<Gift className="gear-spin-once w-5 h-5 text-purple-300" />}
        onClose={onClose}
      />

      <div className="p-5 flex flex-col gap-4 modal-scroll">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            placeholder="ENTER CODE"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="flex-1 min-h-[52px] px-4 bg-slate-950 border-2 border-purple-400/50 text-white font-pixel text-sm tracking-widest placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
          />
          <button
            type="submit"
            className="pixel-btn min-h-[52px] px-7 bg-purple-400 border-purple-100 text-slate-950 font-pixel text-sm tracking-wider cursor-pointer whitespace-nowrap"
          >
            Redeem
          </button>
        </form>

        {feedback && (
          <div
            key={feedback.key}
            className={`px-4 py-3 border text-sm font-semibold flex items-center gap-2 ${
              feedback.ok
                ? 'promo-feedback-ok bg-emerald-950/80 border-emerald-400 text-emerald-200'
                : 'promo-feedback-err bg-rose-950/80 border-rose-400 text-rose-200'
            }`}
          >
            {feedback.ok ? (
              <Sparkles className="w-4 h-4 shrink-0" />
            ) : (
              <X className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="pt-2 border-t border-slate-700/70 text-xs text-slate-300 space-y-1.5">
          <div className="font-semibold text-sky-200">
            Active starter codes ({redeemedCount} redeemed):
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-pixel text-[11px] text-purple-200">
            <span>ZONEINFINITY</span>
            <span>CRYO100</span>
            <span>FROSTBLADE</span>
            <span>AURORA</span>
          </div>
        </div>
      </div>
    </ModalBackdrop>
  );
}

// =============== SETTINGS MODAL ===============

export function SettingsModal({
  settings,
  onClose,
  onUpdateSettings,
  onResetSave,
  onRedeemCode,
}: {
  settings: GameSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetSave: () => void;
  onRedeemCode?: (code: string) => { ok: boolean; message: string };
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{
    ok: boolean;
    message: string;
    key: number;
  } | null>(null);

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRedeemCode || !promoInput.trim()) return;
    const res = onRedeemCode(promoInput);
    setPromoFeedback({ ...res, key: Date.now() });
    if (res.ok) setPromoInput('');
  };

  return (
    <ModalBackdrop onClose={onClose} panelClassName="settings-gear-enter">
      <ModalHeader
        title="SETTINGS"
        subtitle="Customize iPad touch controls and audio"
        icon={<Settings className="gear-spin-once w-5 h-5 text-cyan-300" />}
        onClose={onClose}
      />

      <div className="p-5 space-y-4 modal-scroll">
        <SettingToggle
          label="Sound Effects"
          description="Synthesized retro combat and Cryogon pickup SFX."
          checked={settings.sfxEnabled}
          onToggle={() => onUpdateSettings({ sfxEnabled: !settings.sfxEnabled })}
        />
        <SettingToggle
          label="Screen Shake"
          description="Punchy impact shake on critical hits and defeats."
          checked={settings.screenShake}
          onToggle={() => onUpdateSettings({ screenShake: !settings.screenShake })}
        />
        <SettingToggle
          label="Floating Damage Numbers"
          description="Display hit and critical numbers above enemies."
          checked={settings.damageNumbers}
          onToggle={() =>
            onUpdateSettings({ damageNumbers: !settings.damageNumbers })
          }
        />
        <SettingToggle
          label="Swap Joystick & Buttons"
          description="Place movement joystick on the bottom-right side."
          checked={settings.swapControls}
          onToggle={() =>
            onUpdateSettings({ swapControls: !settings.swapControls })
          }
        />

        {/* Button Size */}
        <div className="flex items-center justify-between gap-4 py-2 border-t border-slate-700/60">
          <div>
            <div className="font-semibold text-sm text-white">Touch Control Size</div>
            <div className="text-xs text-slate-400">
              Larger buttons for relaxed iPad grip.
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(['normal', 'large'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateSettings({ controlScale: sz })}
                className={`pixel-btn min-h-[44px] px-4 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                  settings.controlScale === sz
                    ? 'bg-cyan-400 border-white text-slate-950'
                    : 'bg-slate-900 border-slate-600 text-slate-200'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {/* Opacity Slider */}
        <div className="py-2 border-t border-slate-700/60">
          <div className="flex items-center justify-between text-sm font-semibold text-white mb-2">
            <span>Touch Control Opacity</span>
            <span className="font-pixel text-xs text-cyan-300 tabular-nums">
              {Math.round(settings.joystickOpacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.4}
            max={1}
            step={0.05}
            value={settings.joystickOpacity}
            onChange={(e) =>
              onUpdateSettings({ joystickOpacity: parseFloat(e.target.value) })
            }
            className="w-full h-3 accent-cyan-400 cursor-pointer"
          />
        </div>

        {/* Reset Save Data */}
        <div className="pt-3 border-t border-rose-500/30 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-sm text-rose-200">Reset Saved Data</div>
            <div className="text-xs text-slate-400">
              Clears Cryogons, upgrades, skins, and Highest Zone.
            </div>
          </div>
          {confirmReset ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="pixel-btn min-h-[44px] px-3 bg-slate-800 border-slate-500 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
                className="pixel-btn min-h-[44px] px-3 bg-rose-500 border-rose-200 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="pixel-btn min-h-[44px] px-4 flex items-center gap-2 bg-rose-950 border-rose-500/60 text-rose-200 text-xs font-semibold cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>Reset</span>
            </button>
          )}
        </div>
        {/* Integrated Promo Code Bar */}
        {onRedeemCode && (
          <div className="pt-3 border-t border-purple-400/30 space-y-2.5">
            <div className="flex items-center gap-2 font-pixel text-[11px] text-purple-200">
              <Gift className="w-4 h-4 text-purple-300" />
              <span>PROMO CODE</span>
            </div>
            <form onSubmit={handlePromoSubmit} className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="ENTER CODE"
                autoCapitalize="characters"
                spellCheck={false}
                className="flex-1 min-h-[44px] px-3.5 bg-slate-950 border-2 border-purple-400/50 text-white font-pixel text-xs tracking-widest placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
              />
              <button
                type="submit"
                className="pixel-btn min-h-[44px] px-5 bg-purple-400 border-purple-100 text-slate-950 font-pixel text-xs cursor-pointer"
              >
                Apply
              </button>
            </form>
            {promoFeedback && (
              <div
                key={promoFeedback.key}
                className={`px-3 py-2 border text-xs font-semibold flex items-center gap-2 ${
                  promoFeedback.ok
                    ? 'promo-feedback-ok bg-emerald-950/80 border-emerald-400 text-emerald-200'
                    : 'promo-feedback-err bg-rose-950/80 border-rose-400 text-rose-200'
                }`}
              >
                {promoFeedback.ok ? (
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <X className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{promoFeedback.message}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </ModalBackdrop>
  );
}

function SettingToggle({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <div className="font-semibold text-sm text-white">{label}</div>
        <div className="text-xs text-slate-400">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative w-[78px] h-[38px] border-2 transition-colors duration-200 cursor-pointer shrink-0 flex items-center px-1 ${
          checked
            ? 'bg-cyan-500/35 border-cyan-300'
            : 'bg-slate-950 border-slate-600'
        }`}
      >
        <span
          className={`w-[30px] h-[26px] flex items-center justify-center font-pixel text-[9px] transition-transform duration-200 ease-out ${
            checked
              ? 'translate-x-[36px] bg-cyan-300 text-slate-950 shadow-[0_0_10px_rgba(103,232,249,0.75)]'
              : 'translate-x-0 bg-slate-600 text-slate-200'
          }`}
        >
          {checked ? 'ON' : 'OFF'}
        </span>
      </button>
    </div>
  );
}

// =============== PAUSE MODAL ===============

export function PauseModal({
  zone,
  biomeName,
  mode,
  unbankedCryogons,
  sfxEnabled,
  onResume,
  onRestart,
  onToggleSfx,
  onHome,
}: {
  zone: number;
  biomeName: string;
  mode: GameMode;
  unbankedCryogons: number;
  sfxEnabled: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleSfx: () => void;
  onHome: () => void;
}) {
  const isExtraction = mode === 'extraction';

  return (
    <ModalBackdrop onClose={onResume} panelClassName="summary-panel-enter">
      <ModalHeader
        title="PAUSED"
        subtitle={`Zone ${zone} · ${biomeName}`}
        icon={<Play className="w-5 h-5 text-cyan-300" />}
        onClose={onResume}
      />

      <div className="p-5 flex flex-col gap-3">
        <button
          type="button"
          onClick={onResume}
          className="pixel-btn min-h-[54px] w-full flex items-center justify-center gap-2 bg-cyan-400 border-sky-100 text-slate-950 font-pixel text-base cursor-pointer"
        >
          <Play className="w-5 h-5 fill-slate-950" />
          <span>Resume</span>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="pixel-btn min-h-[50px] flex items-center justify-center gap-2 bg-slate-900 border-sky-400/50 text-sky-100 text-sm font-semibold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart</span>
          </button>

          <button
            type="button"
            onClick={onToggleSfx}
            className="pixel-btn min-h-[50px] flex items-center justify-center gap-2 bg-slate-900 border-slate-500/50 text-slate-100 text-sm font-semibold cursor-pointer"
          >
            {sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-cyan-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            <span>{sfxEnabled ? 'Sound On' : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={onHome}
            className="pixel-btn min-h-[50px] flex items-center justify-center gap-2 bg-slate-900 border-rose-400/50 text-rose-100 text-sm font-semibold cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </button>
        </div>
        <p
          className={`text-center text-xs pt-1 ${
            isExtraction ? 'text-amber-300 font-semibold' : 'text-slate-400'
          }`}
        >
          {isExtraction
            ? `Hold the top-right Extract button for 1.5s or clear the Zone to bank your ${unbankedCryogons.toLocaleString()} Unbanked Cryogons.`
            : 'All earned Cryogons are already saved to this device.'}
        </p>
      </div>
    </ModalBackdrop>
  );
}

// =============== GAME OVER SUMMARY MODAL ===============

export function GameOverModal({
  hud,
  onPlayAgain,
  onOpenShop,
  onHome,
}: {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onOpenShop: () => void;
  onHome: () => void;
}) {
  const isNightmare = hud.mode === 'nightmare';
  const isExtraction = hud.mode === 'extraction';

  return (
    <ModalBackdrop crimson={isNightmare || isExtraction} panelClassName="summary-panel-enter">
      <ModalHeader
        title={isExtraction ? 'EXTRACTION FAILED' : 'RUN COMPLETE'}
        subtitle={
          isExtraction
            ? 'Extraction 2.5× · Unbanked Cryogons Lost'
            : `${isNightmare ? 'Nightmare 2×' : 'Normal 1×'} · Progress Saved Automatically`
        }
        icon={<Skull className="w-6 h-6 text-rose-400" />}
      />

      <div className="p-5 flex flex-col gap-5 modal-scroll">
        {hud.newRecord && (
          <div className="px-4 py-2.5 bg-amber-950/80 border border-amber-300 flex items-center justify-center gap-2 text-amber-200 font-pixel text-xs sm:text-sm">
            <Trophy className="w-4 h-4 text-amber-300" />
            <span>NEW HIGHEST ZONE RECORD</span>
          </div>
        )}

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="p-3.5 bg-slate-950/80 border border-slate-700/80">
            <div className="text-xs font-semibold text-slate-400">Zone Reached</div>
            <div className="mt-1 font-pixel text-2xl text-white tabular-nums">
              <AnimatedNumber value={hud.zone} durationMs={650} startFromZero />
            </div>
            <div className="text-xs text-sky-200/80 truncate">{hud.biomeName}</div>
          </div>

          <div className="p-3.5 bg-slate-950/80 border border-slate-700/80">
            <div className="text-xs font-semibold text-slate-400">
              {isExtraction ? 'Unbanked Lost' : 'Cryogons Earned'}
            </div>
            <div
              className={`mt-1 flex items-center gap-1.5 font-pixel text-2xl tabular-nums ${
                isExtraction ? 'text-rose-400' : 'text-cyan-300'
              }`}
            >
              <CryogonIcon className="w-5 h-5 shrink-0" />
              <span>
                {isExtraction ? (
                  <AnimatedNumber value={hud.unbankedCryogons} prefix="-" durationMs={780} startFromZero />
                ) : (
                  <AnimatedNumber value={hud.cryogonsRun} durationMs={820} startFromZero />
                )}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              {isExtraction
                ? '0 banked from this run'
                : `${hud.cryogonsDropsRun} drops · ${hud.cryogonsBonusRun} bonus`}
            </div>
          </div>

          <div className="p-3.5 bg-slate-950/80 border border-slate-700/80 col-span-2 sm:col-span-1">
            <div className="text-xs font-semibold text-slate-400">Enemies Defeated</div>
            <div className="mt-1 font-pixel text-2xl text-amber-300 tabular-nums">
              <AnimatedNumber value={hud.enemiesDefeatedRun} durationMs={720} startFromZero />
            </div>
            <div className="text-xs text-slate-400 tabular-nums">
              Safe Bank: <AnimatedNumber value={hud.cryogonsTotal} durationMs={800} />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className={`pixel-btn flex-1 min-h-[54px] flex items-center justify-center gap-2 font-pixel text-sm sm:text-base cursor-pointer ${
              isNightmare
                ? 'bg-rose-400 border-rose-100 text-slate-950'
                : isExtraction
                  ? 'bg-amber-400 border-amber-100 text-slate-950'
                  : 'bg-cyan-400 border-sky-100 text-slate-950'
            }`}
          >
            <RotateCcw className="w-5 h-5" />
            <span>Play Again</span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="pixel-btn min-h-[54px] px-6 flex items-center justify-center gap-2 bg-slate-900 border-cyan-400/55 text-cyan-200 font-semibold text-sm cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" />
            <span>Shop</span>
          </button>

          <button
            type="button"
            onClick={onHome}
            className="pixel-btn min-h-[54px] px-6 flex items-center justify-center gap-2 bg-slate-900 border-slate-500/60 text-slate-100 font-semibold text-sm cursor-pointer"
          >
            <Home className="w-5 h-5" />
            <span>Home</span>
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
