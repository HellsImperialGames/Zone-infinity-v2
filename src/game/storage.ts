import {
  createDefaultMasteryMap,
  mergeWeaponMasteryMaps,
  sanitizeWeaponMasteryMap,
} from './mastery';
import {
  ACHIEVEMENT_DEFINITIONS,
  ensureFreshDailyQuests,
  rollDailyQuests,
} from './quests';
import type { AchievementId, SaveData, SkinId, UpgradeKey, WeaponId } from './types';

export const GUEST_SAVE_STORAGE_KEY = 'zone_infinity_guest_save';
export const SAVE_STORAGE_KEY = GUEST_SAVE_STORAGE_KEY;

export interface UpgradeDefinition {
  key: UpgradeKey;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  valueLabel: (level: number) => string;
}

export interface SkinPerks {
  maxHpMult: number;
  damageMult: number;
  moveSpeedMult: number;
  dashSpeedMult: number;
  magnetMult: number;
  cryogonBonusMult: number;
}

export interface SkinDefinition {
  id: SkinId;
  name: string;
  description: string;
  perkLabel: string;
  cost: number;
  perks: SkinPerks;
  armorDark: string;
  armorMid: string;
  armorLight: string;
  visor: string;
  bladeCore: string;
  bladeEdge: string;
  accent: string;
}

export interface PromoCodeDefinition {
  code: string;
  rewardCryogons: number;
  unlockSkin?: SkinId;
  label: string;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  tag: string;
  description: string;
  cost: number;
  accent: string;
  edgeColor: string;
  coreColor: string;
}

export const WEAPON_DEFINITIONS: WeaponDefinition[] = [
  {
    id: 'plasma_blade',
    name: 'Cryo Plasma Blade',
    tag: 'STARTER · BALANCED',
    description:
      'Balanced melee energy sword with clean reach, knockback, and a piercing wave finisher.',
    cost: 0,
    accent: '#38bdf8',
    edgeColor: '#38bdf8',
    coreColor: '#e0f2fe',
  },
  {
    id: 'twin_daggers',
    name: 'Twin Frost Daggers',
    tag: '+35% ATK SPD · DASH-STEP',
    description:
      'Rapid-fire dual-dagger combo strikes with +35% attack speed and a crisp forward dash-step on every slash.',
    cost: 1800,
    accent: '#67e8f9',
    edgeColor: '#22d3ee',
    coreColor: '#f0f9ff',
  },
  {
    id: 'scatter_blaster',
    name: 'Void Scatter Blaster',
    tag: 'RANGED · 3-BOLT SPREAD',
    description:
      'Energy shotgun firing a 3-bolt plasma spread so you can blast enemies safely from medium range.',
    cost: 6500,
    accent: '#c084fc',
    edgeColor: '#a855f7',
    coreColor: '#faf5ff',
  },
  {
    id: 'solar_hammer',
    name: 'Solar Gravity Hammer',
    tag: 'HEAVY AOE · STUN SLAM',
    description:
      'Massive warhammer that slams down a glowing shockwave, dealing huge damage and briefly stunning nearby enemies.',
    cost: 22000,
    accent: '#fb923c',
    edgeColor: '#f97316',
    coreColor: '#fef08a',
  },
  {
    id: 'soulreaper_scythe',
    name: 'Soulreaper Scythe',
    tag: 'NECROPOLIS · +5 HP LIFESTEAL',
    description:
      'Wide sweeping spectral emerald war-scythe forged in the Crypt. Steals +5 HP on every 3rd hit landed.',
    cost: 45000,
    accent: '#10b981',
    edgeColor: '#34d399',
    coreColor: '#ecfdf5',
  },
  {
    id: 'nova_starblade',
    name: 'Nova Starblade',
    tag: 'ASTRAL · CRESCENT WAVE',
    description:
      'Celestial greatsword that launches piercing golden crescent energy waves on every single swing.',
    cost: 85000,
    accent: '#facc15',
    edgeColor: '#fde047',
    coreColor: '#ffffff',
  },
  {
    id: 'singularity_rail',
    name: 'Singularity Rail-Cannon',
    tag: 'INFINITY · BLACK-HOLE BEAM',
    description:
      'Ultra-endgame rail-cannon firing a hyper-velocity cosmic beam that pierces every enemy in a line and triggers a mini black-hole pull.',
    cost: 160000,
    accent: '#e879f9',
    edgeColor: '#c084fc',
    coreColor: '#67e8f9',
  },
];

export function getWeaponById(weaponId: WeaponId): WeaponDefinition {
  return WEAPON_DEFINITIONS.find((w) => w.id === weaponId) ?? WEAPON_DEFINITIONS[0];
}

export const UPGRADE_DEFINITIONS: UpgradeDefinition[] = [
  {
    key: 'maxHp',
    name: 'Cryo Plating',
    description: 'Increases maximum armor health.',
    maxLevel: 12,
    baseCost: 200,
    costMultiplier: 1.6,
    valueLabel: (lvl) => `${100 + lvl * 20} HP`,
  },
  {
    key: 'bladeDmg',
    name: 'Plasma Blade',
    description: 'Boosts slash and shockwave damage.',
    maxLevel: 12,
    baseCost: 200,
    costMultiplier: 1.6,
    valueLabel: (lvl) => `${26 + lvl * 8} DMG`,
  },
  {
    key: 'moveSpeed',
    name: 'Thruster Move Speed',
    description: 'Increases movement speed in the arena.',
    maxLevel: 10,
    baseCost: 200,
    costMultiplier: 1.6,
    valueLabel: (lvl) => `+${lvl * 6}% SPD`,
  },
  {
    key: 'dashCd',
    name: 'Phase Capacitor',
    description: 'Reduces dash recharge cooldown.',
    maxLevel: 10,
    baseCost: 200,
    costMultiplier: 1.6,
    valueLabel: (lvl) => `${Math.max(0.45, 1.35 - lvl * 0.09).toFixed(2)}s CD`,
  },
  {
    key: 'magnet',
    name: 'Cryogon Magnet Range',
    description: 'Pulls nearby Cryogons from further away.',
    maxLevel: 10,
    baseCost: 200,
    costMultiplier: 1.6,
    valueLabel: (lvl) => `${95 + lvl * 32}px RNG`,
  },
  {
    key: 'critChance',
    name: 'Frost Core Edge',
    description: 'Chance to land 1.75x critical slashes.',
    maxLevel: 10,
    baseCost: 200,
    costMultiplier: 1.6,
    valueLabel: (lvl) => `${10 + lvl * 6}% CRIT`,
  },
];

export const SKIN_DEFINITIONS: SkinDefinition[] = [
  {
    id: 'cryo',
    name: 'Cryo-Ranger',
    description: 'Standard dark slate armor with glowing cyan visor and ice-blue blade.',
    perkLabel: 'Standard Issue (No Bonus)',
    cost: 0,
    perks: {
      maxHpMult: 1,
      damageMult: 1,
      moveSpeedMult: 1,
      dashSpeedMult: 1,
      magnetMult: 1,
      cryogonBonusMult: 1,
    },
    armorDark: '#1e293b',
    armorMid: '#334155',
    armorLight: '#64748b',
    visor: '#22d3ee',
    bladeCore: '#e0f2fe',
    bladeEdge: '#38bdf8',
    accent: '#38bdf8',
  },
  {
    id: 'glacier_paladin',
    name: 'Glacier Paladin',
    description: 'Reinforced frosted steel plate forged in the Glacier Outpost.',
    perkLabel: '+10% Max HP',
    cost: 2000,
    perks: {
      maxHpMult: 1.1,
      damageMult: 1,
      moveSpeedMult: 1,
      dashSpeedMult: 1,
      magnetMult: 1,
      cryogonBonusMult: 1,
    },
    armorDark: '#0f2f47',
    armorMid: '#1d5678',
    armorLight: '#67b7dc',
    visor: '#7dd3fc',
    bladeCore: '#f0f9ff',
    bladeEdge: '#22d3ee',
    accent: '#38bdf8',
  },
  {
    id: 'void_phantom',
    name: 'Void Phantom',
    description: 'Lightweight obsidian phase-weave tuned for swift dashes.',
    perkLabel: '+15% Move & Dash Speed',
    cost: 8000,
    perks: {
      maxHpMult: 1,
      damageMult: 1,
      moveSpeedMult: 1.15,
      dashSpeedMult: 1.15,
      magnetMult: 1,
      cryogonBonusMult: 1,
    },
    armorDark: '#1b102d',
    armorMid: '#3b1e63',
    armorLight: '#7c3aed',
    visor: '#d8b4fe',
    bladeCore: '#faf5ff',
    bladeEdge: '#a855f7',
    accent: '#c084fc',
  },
  {
    id: 'solar_core',
    name: 'Solar Core',
    description: 'Superheated volcanic armor channeling molten blade energy.',
    perkLabel: '+20% Plasma Blade Damage',
    cost: 25000,
    perks: {
      maxHpMult: 1,
      damageMult: 1.2,
      moveSpeedMult: 1,
      dashSpeedMult: 1,
      magnetMult: 1,
      cryogonBonusMult: 1,
    },
    armorDark: '#3b180c',
    armorMid: '#7c2d12',
    armorLight: '#d97706',
    visor: '#fde047',
    bladeCore: '#fef9c3',
    bladeEdge: '#f97316',
    accent: '#f59e0b',
  },
  {
    id: 'cosmic_infinity',
    name: 'Cosmic Infinity',
    description: 'Apex astral exosuit infused with endless nebula energy.',
    perkLabel: '+25% All Stats & +15% Bonus Cryogon Drops',
    cost: 85000,
    perks: {
      maxHpMult: 1.25,
      damageMult: 1.25,
      moveSpeedMult: 1.25,
      dashSpeedMult: 1.25,
      magnetMult: 1.25,
      cryogonBonusMult: 1.15,
    },
    armorDark: '#0f1035',
    armorMid: '#312e81',
    armorLight: '#c026d3',
    visor: '#67e8f9',
    bladeCore: '#fdf4ff',
    bladeEdge: '#e879f9',
    accent: '#e879f9',
  },
  {
    id: 'lich_sovereign',
    name: 'Lich Sovereign Suit',
    description: 'Dark bone-and-emerald crypt armor radiating a spectral necrotic aura.',
    perkLabel: '+28% DMG · +25% HP · +18% Cryogon Drops',
    cost: 130000,
    perks: {
      maxHpMult: 1.25,
      damageMult: 1.28,
      moveSpeedMult: 1.15,
      dashSpeedMult: 1.18,
      magnetMult: 1.25,
      cryogonBonusMult: 1.18,
    },
    armorDark: '#0b1a16',
    armorMid: '#1f3d33',
    armorLight: '#cbd5e1',
    visor: '#34d399',
    bladeCore: '#ecfdf5',
    bladeEdge: '#10b981',
    accent: '#34d399',
  },
  {
    id: 'starforged_seraph',
    name: 'Starforged Seraph Suit',
    description: 'Radiant gold-and-cyan celestial armor woven inside the Astral Nexus.',
    perkLabel: '+35% All Stats & +25% Bonus Cryogon Drops',
    cost: 210000,
    perks: {
      maxHpMult: 1.35,
      damageMult: 1.35,
      moveSpeedMult: 1.35,
      dashSpeedMult: 1.35,
      magnetMult: 1.35,
      cryogonBonusMult: 1.25,
    },
    armorDark: '#172554',
    armorMid: '#0284c7',
    armorLight: '#fde047',
    visor: '#fef9c3',
    bladeCore: '#ffffff',
    bladeEdge: '#facc15',
    accent: '#fde047',
  },
];

export const PROMO_CODES: PromoCodeDefinition[] = [
  {
    code: 'ZONEINFINITY',
    rewardCryogons: 250,
    label: '250 Cryogons launch bonus',
  },
  {
    code: 'CRYO100',
    rewardCryogons: 100,
    label: '100 Cryogons cache',
  },
  {
    code: 'FROSTBLADE',
    rewardCryogons: 150,
    label: '150 Cryogons blade grant',
  },
  {
    code: 'NIGHTMARE2X',
    rewardCryogons: 300,
    label: '300 Cryogons challenger reward',
  },
  {
    code: 'AURORA',
    rewardCryogons: 125,
    label: '125 Cryogons starter bonus',
  },
];

export function getUpgradeCost(
  _def: UpgradeDefinition,
  upgradeLevel: number,
  highestZone: number
): number {
  const effectiveZone = Math.max(1, highestZone);
  return Math.round(200 * Math.pow(1.6, upgradeLevel) * (1 + (effectiveZone - 1) * 0.08));
}

export function getSkinById(skinId: SkinId): SkinDefinition {
  return SKIN_DEFINITIONS.find((s) => s.id === skinId) ?? SKIN_DEFINITIONS[0];
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    cryogons: 0,
    highestZone: 0,
    highestZoneNightmare: 0,
    highestZoneExtraction: 0,
    totalKills: 0,
    totalRuns: 0,
    maxExtractedHaul: 0,
    nightmareBossKills: 0,
    dailyQuests: rollDailyQuests(),
    claimedAchievements: [],
    notifiedAchievements: [],
    upgrades: {
      maxHp: 0,
      bladeDmg: 0,
      moveSpeed: 0,
      dashCd: 0,
      magnet: 0,
      critChance: 0,
    },
    selectedSkin: 'cryo',
    unlockedSkins: ['cryo'],
    selectedWeapon: 'plasma_blade',
    unlockedWeapons: ['plasma_blade'],
    weaponMastery: createDefaultMasteryMap(),
    redeemedCodes: [],
    settings: {
      sfxEnabled: true,
      screenShake: true,
      damageNumbers: true,
      joystickOpacity: 0.78,
      swapControls: false,
      controlScale: 'normal',
    },
  };
}

export function sanitizeSaveData(parsed: Partial<SaveData> | null | undefined): SaveData {
  const defaults = createDefaultSave();
  if (!parsed || typeof parsed !== 'object') return defaults;

  const rawUnlocked = Array.isArray(parsed.unlockedSkins)
    ? parsed.unlockedSkins.filter(
        (id): id is SkinId =>
          typeof id === 'string' && SKIN_DEFINITIONS.some((s) => s.id === id)
      )
    : [];
  const unlockedSkins: SkinId[] = Array.from(new Set<SkinId>(['cryo', ...rawUnlocked]));
  const selectedSkin: SkinId =
    parsed.selectedSkin && unlockedSkins.includes(parsed.selectedSkin)
      ? parsed.selectedSkin
      : 'cryo';

  const rawUnlockedWeapons = Array.isArray(parsed.unlockedWeapons)
    ? parsed.unlockedWeapons.filter(
        (id): id is WeaponId =>
          typeof id === 'string' && WEAPON_DEFINITIONS.some((w) => w.id === id)
      )
    : [];
  const unlockedWeapons: WeaponId[] = Array.from(
    new Set<WeaponId>(['plasma_blade', ...rawUnlockedWeapons])
  );
  const selectedWeapon: WeaponId =
    parsed.selectedWeapon && unlockedWeapons.includes(parsed.selectedWeapon)
      ? parsed.selectedWeapon
      : 'plasma_blade';

  return {
    version: 1,
    cryogons:
      typeof parsed.cryogons === 'number' && Number.isFinite(parsed.cryogons)
        ? Math.max(0, Math.floor(parsed.cryogons))
        : 0,
    highestZone:
      typeof parsed.highestZone === 'number' && Number.isFinite(parsed.highestZone)
        ? Math.max(0, Math.floor(parsed.highestZone))
        : 0,
    highestZoneNightmare:
      typeof parsed.highestZoneNightmare === 'number' &&
      Number.isFinite(parsed.highestZoneNightmare)
        ? Math.max(0, Math.floor(parsed.highestZoneNightmare))
        : 0,
    highestZoneExtraction:
      typeof parsed.highestZoneExtraction === 'number' &&
      Number.isFinite(parsed.highestZoneExtraction)
        ? Math.max(0, Math.floor(parsed.highestZoneExtraction))
        : 0,
    totalKills:
      typeof parsed.totalKills === 'number' && Number.isFinite(parsed.totalKills)
        ? Math.max(0, Math.floor(parsed.totalKills))
        : 0,
    totalRuns:
      typeof parsed.totalRuns === 'number' && Number.isFinite(parsed.totalRuns)
        ? Math.max(0, Math.floor(parsed.totalRuns))
        : 0,
    maxExtractedHaul:
      typeof parsed.maxExtractedHaul === 'number' &&
      Number.isFinite(parsed.maxExtractedHaul)
        ? Math.max(0, Math.floor(parsed.maxExtractedHaul))
        : 0,
    nightmareBossKills:
      typeof parsed.nightmareBossKills === 'number' &&
      Number.isFinite(parsed.nightmareBossKills)
        ? Math.max(0, Math.floor(parsed.nightmareBossKills))
        : 0,
    dailyQuests: ensureFreshDailyQuests(parsed.dailyQuests),
    claimedAchievements: Array.isArray(parsed.claimedAchievements)
      ? parsed.claimedAchievements.filter(
          (id): id is AchievementId =>
            typeof id === 'string' && ACHIEVEMENT_DEFINITIONS.some((a) => a.id === id)
        )
      : [],
    notifiedAchievements: Array.isArray(parsed.notifiedAchievements)
      ? parsed.notifiedAchievements.filter(
          (id): id is AchievementId =>
            typeof id === 'string' && ACHIEVEMENT_DEFINITIONS.some((a) => a.id === id)
        )
      : [],
    upgrades: {
      maxHp: clampInt(parsed.upgrades?.maxHp, 0, 12),
      bladeDmg: clampInt(parsed.upgrades?.bladeDmg, 0, 12),
      moveSpeed: clampInt(parsed.upgrades?.moveSpeed, 0, 10),
      dashCd: clampInt(parsed.upgrades?.dashCd, 0, 10),
      magnet: clampInt(parsed.upgrades?.magnet, 0, 10),
      critChance: clampInt(parsed.upgrades?.critChance, 0, 10),
    },
    selectedSkin,
    unlockedSkins,
    selectedWeapon,
    unlockedWeapons,
    weaponMastery: sanitizeWeaponMasteryMap(parsed.weaponMastery),
    redeemedCodes: Array.isArray(parsed.redeemedCodes)
      ? parsed.redeemedCodes.filter((c): c is string => typeof c === 'string')
      : [],
    settings: {
      sfxEnabled:
        typeof parsed.settings?.sfxEnabled === 'boolean'
          ? parsed.settings.sfxEnabled
          : defaults.settings.sfxEnabled,
      screenShake:
        typeof parsed.settings?.screenShake === 'boolean'
          ? parsed.settings.screenShake
          : defaults.settings.screenShake,
      damageNumbers:
        typeof parsed.settings?.damageNumbers === 'boolean'
          ? parsed.settings.damageNumbers
          : defaults.settings.damageNumbers,
      joystickOpacity:
        typeof parsed.settings?.joystickOpacity === 'number'
          ? Math.min(1, Math.max(0.35, parsed.settings.joystickOpacity))
          : defaults.settings.joystickOpacity,
      swapControls:
        typeof parsed.settings?.swapControls === 'boolean'
          ? parsed.settings.swapControls
          : defaults.settings.swapControls,
      controlScale: parsed.settings?.controlScale === 'large' ? 'large' : 'normal',
    },
  };
}

export function hasGuestSaveData(): boolean {
  try {
    const raw = window.localStorage.getItem(GUEST_SAVE_STORAGE_KEY);
    return Boolean(raw && raw.trim().length > 0 && raw.trim() !== '{}');
  } catch {
    return false;
  }
}

export function loadGuestSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(GUEST_SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return sanitizeSaveData(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function saveGuestSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(GUEST_SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode failures silently
  }
}

export function clearGuestSaveData(): void {
  try {
    window.localStorage.removeItem(GUEST_SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage failures silently
  }
}

export function loadSaveData(): SaveData {
  return loadGuestSaveData();
}

export function saveSaveData(data: SaveData): void {
  saveGuestSaveData(data);
}

function clampInt(val: unknown, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.floor(val)));
}

export const GUEST_FRIENDS_STORAGE_KEY = 'zone_infinity_guest_friends';
export const FRIENDS_STORAGE_KEY = GUEST_FRIENDS_STORAGE_KEY;

export interface FriendEntry {
  username: string;
  addedAt: number;
}

export function sanitizeFriendsList(raw: unknown): FriendEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: FriendEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<FriendEntry>;
    if (typeof rec.username !== 'string') continue;
    const cleaned = rec.username.trim().slice(0, 20);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      username: cleaned,
      addedAt:
        typeof rec.addedAt === 'number' && Number.isFinite(rec.addedAt)
          ? rec.addedAt
          : Date.now(),
    });
    if (out.length >= 24) break;
  }
  return out;
}

export function loadGuestFriendsList(): FriendEntry[] {
  try {
    const raw = window.localStorage.getItem(GUEST_FRIENDS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeFriendsList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveGuestFriendsList(list: FriendEntry[]): void {
  try {
    window.localStorage.setItem(GUEST_FRIENDS_STORAGE_KEY, JSON.stringify(sanitizeFriendsList(list)));
  } catch {
    // ignore quota errors
  }
}

export function clearGuestFriendsList(): void {
  try {
    window.localStorage.removeItem(GUEST_FRIENDS_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadFriendsList(): FriendEntry[] {
  return loadGuestFriendsList();
}

export function saveFriendsList(list: FriendEntry[]): void {
  saveGuestFriendsList(list);
}

export function mergeFriendsLists(local: FriendEntry[], cloud: FriendEntry[]): FriendEntry[] {
  const byKey = new Map<string, FriendEntry>();
  for (const entry of [...sanitizeFriendsList(local), ...sanitizeFriendsList(cloud)]) {
    const key = entry.username.toLowerCase();
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, entry);
    } else if (entry.addedAt < existing.addedAt) {
      byKey.set(key, { ...existing, addedAt: entry.addedAt });
    }
  }
  return Array.from(byKey.values()).slice(0, 24);
}

/**
 * Returns true if a cloud `save_data` payload is null, undefined, non-object,
 * or an empty object with no meaningful game fields.
 */
export function isSaveDataEmpty(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return true;
  return Object.keys(raw as Record<string, unknown>).length === 0;
}

/**
 * Smart non-destructive merge of local and cloud saves.
 * Keeps higher currency, highest zone records, higher stat upgrade levels,
 * and the union of all unlocked suits, weapons, quests, achievements, and codes.
 */
export function mergeSaveData(localRaw: SaveData, cloudRaw: SaveData): SaveData {
  const local = sanitizeSaveData(localRaw);
  const cloud = sanitizeSaveData(cloudRaw);

  const unlockedSkins = Array.from(
    new Set<SkinId>(['cryo', ...local.unlockedSkins, ...cloud.unlockedSkins])
  );
  const selectedSkin: SkinId =
    local.selectedSkin !== 'cryo' && unlockedSkins.includes(local.selectedSkin)
      ? local.selectedSkin
      : unlockedSkins.includes(cloud.selectedSkin)
        ? cloud.selectedSkin
        : 'cryo';

  const unlockedWeapons = Array.from(
    new Set<WeaponId>(['plasma_blade', ...local.unlockedWeapons, ...cloud.unlockedWeapons])
  );
  const selectedWeapon: WeaponId =
    local.selectedWeapon !== 'plasma_blade' && unlockedWeapons.includes(local.selectedWeapon)
      ? local.selectedWeapon
      : unlockedWeapons.includes(cloud.selectedWeapon)
        ? cloud.selectedWeapon
        : 'plasma_blade';

  const claimedAchievements = Array.from(
    new Set<AchievementId>([...local.claimedAchievements, ...cloud.claimedAchievements])
  );
  const notifiedAchievements = Array.from(
    new Set<AchievementId>([...local.notifiedAchievements, ...cloud.notifiedAchievements])
  );
  const redeemedCodes = Array.from(
    new Set<string>([...local.redeemedCodes, ...cloud.redeemedCodes])
  );

  // Merge daily quests by keeping higher progress and OR-ing claimed/notified flags.
  // Pick exactly 3 quests (matching ensureFreshDailyQuests invariant) while
  // prioritizing any claimed or in-progress quests from either side so a fresh
  // cloud save with different random rolls can never wipe local progress.
  const localQuestOrder = new Map(local.dailyQuests.quests.map((q, i) => [q.id, i]));
  const questMap = new Map(local.dailyQuests.quests.map((q) => [q.id, { ...q }]));
  for (const q of cloud.dailyQuests.quests) {
    const existing = questMap.get(q.id);
    if (!existing) {
      questMap.set(q.id, { ...q });
    } else {
      questMap.set(q.id, {
        id: q.id,
        progress: Math.max(existing.progress, q.progress),
        claimed: existing.claimed || q.claimed,
        notified: existing.notified || q.notified,
      });
    }
  }
  const mergedQuests = Array.from(questMap.values())
    .sort((a, b) => {
      const aScore = a.claimed ? 2 : a.progress > 0 ? 1 : 0;
      const bScore = b.claimed ? 2 : b.progress > 0 ? 1 : 0;
      if (aScore !== bScore) return bScore - aScore;
      const aLocalIdx = localQuestOrder.get(a.id) ?? 99;
      const bLocalIdx = localQuestOrder.get(b.id) ?? 99;
      if (aLocalIdx !== bLocalIdx) return aLocalIdx - bLocalIdx;
      return b.progress - a.progress;
    })
    .slice(0, 3);
  const mergedResetAt = Math.max(local.dailyQuests.resetAt, cloud.dailyQuests.resetAt);

  return sanitizeSaveData({
    version: 1,
    cryogons: Math.max(local.cryogons, cloud.cryogons),
    highestZone: Math.max(local.highestZone, cloud.highestZone),
    highestZoneNightmare: Math.max(local.highestZoneNightmare, cloud.highestZoneNightmare),
    highestZoneExtraction: Math.max(local.highestZoneExtraction, cloud.highestZoneExtraction),
    totalKills: Math.max(local.totalKills, cloud.totalKills),
    totalRuns: Math.max(local.totalRuns, cloud.totalRuns),
    maxExtractedHaul: Math.max(local.maxExtractedHaul, cloud.maxExtractedHaul),
    nightmareBossKills: Math.max(local.nightmareBossKills, cloud.nightmareBossKills),
    dailyQuests: ensureFreshDailyQuests({
      resetAt: mergedResetAt,
      quests: mergedQuests,
    }),
    claimedAchievements,
    notifiedAchievements,
    upgrades: {
      maxHp: Math.max(local.upgrades.maxHp, cloud.upgrades.maxHp),
      bladeDmg: Math.max(local.upgrades.bladeDmg, cloud.upgrades.bladeDmg),
      moveSpeed: Math.max(local.upgrades.moveSpeed, cloud.upgrades.moveSpeed),
      dashCd: Math.max(local.upgrades.dashCd, cloud.upgrades.dashCd),
      magnet: Math.max(local.upgrades.magnet, cloud.upgrades.magnet),
      critChance: Math.max(local.upgrades.critChance, cloud.upgrades.critChance),
    },
    selectedSkin,
    unlockedSkins,
    selectedWeapon,
    unlockedWeapons,
    weaponMastery: mergeWeaponMasteryMaps(local.weaponMastery, cloud.weaponMastery),
    redeemedCodes,
    settings: local.settings,
  });
}

export interface ResolvedLoginState {
  save: SaveData;
  friends: FriendEntry[];
  shouldUploadToCloud: boolean;
  shouldClearGuestStorage: boolean;
}

/**
 * Strict account isolation resolver for Log In & Sign Up:
 * - Existing account with cloud save_data: load ONLY that account's exact cloud
 *   data (zero merging from any leftover account or guest state).
 * - Brand-new account (isNewSignup === true) with no cloud save yet: migrate
 *   separate guest storage ONCE, upload it, and clear guest storage immediately.
 * - Existing account with empty cloud row (!isNewSignup): start from clean defaults
 *   so nothing from another account or guest session ever duplicates into it.
 */
export function resolveAccountLoginState(params: {
  cloudSave: SaveData | null;
  cloudFriends: FriendEntry[];
  isNewSignup: boolean;
  guestSave: SaveData | null;
  guestFriends: FriendEntry[];
}): ResolvedLoginState {
  if (params.cloudSave) {
    return {
      save: sanitizeSaveData(params.cloudSave),
      friends: sanitizeFriendsList(params.cloudFriends),
      shouldUploadToCloud: false,
      shouldClearGuestStorage: false,
    };
  }

  if (params.isNewSignup) {
    return {
      save: params.guestSave ? sanitizeSaveData(params.guestSave) : createDefaultSave(),
      friends: sanitizeFriendsList(params.guestFriends),
      shouldUploadToCloud: true,
      shouldClearGuestStorage: Boolean(params.guestSave || params.guestFriends.length > 0),
    };
  }

  return {
    save: createDefaultSave(),
    friends: [],
    shouldUploadToCloud: true,
    shouldClearGuestStorage: false,
  };
}

