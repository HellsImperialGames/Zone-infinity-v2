import type { WeaponId, WeaponMasteryEntry, WeaponMasteryMap } from './types';

export const MASTERY_MAX_LEVEL = 50;
export const MASTERY_XP_ENEMY_KILL = 10;
export const MASTERY_XP_TOWER_BREAK = 25;
export const MASTERY_XP_BOSS_KILL = 150;
export const MASTERY_DMG_PER_LEVEL = 0.004; // +0.4% per level (up to +19.6% at Lv. 50)
export const EVOLVED_DMG_BONUS_MULT = 1.35; // +35% total damage boost once evolved

export const ALL_WEAPON_IDS: readonly WeaponId[] = [
  'plasma_blade',
  'twin_daggers',
  'scatter_blaster',
  'solar_hammer',
  'soulreaper_scythe',
  'nova_starblade',
  'singularity_rail',
] as const;

export interface WeaponEvolutionDef {
  weaponId: WeaponId;
  evolvedName: string;
  evolvedTag: string;
  evolvedSummary: string;
  auraColor: string;
  auraGlow: string;
  edgeColor: string;
  coreColor: string;
  xpBase: number;
  xpGrowth: number;
}

export const WEAPON_EVOLUTIONS: Record<WeaponId, WeaponEvolutionDef> = {
  plasma_blade: {
    weaponId: 'plasma_blade',
    evolvedName: 'Absolute Cryo Greatsword',
    evolvedTag: 'EVOLVED · FROSTBITE',
    evolvedSummary: '+35% DMG, wider crescent slash, and every 4th hit freezes enemies briefly.',
    auraColor: '#67e8f9',
    auraGlow: 'rgba(103, 232, 249, 0.72)',
    edgeColor: '#22d3ee',
    coreColor: '#ffffff',
    xpBase: 120,
    xpGrowth: 1.075,
  },
  twin_daggers: {
    weaponId: 'twin_daggers',
    evolvedName: 'Phantom Blizzard Fangs',
    evolvedTag: 'EVOLVED · SHADOW CLONE',
    evolvedSummary: '+35% DMG, +20% attack speed, and every 5th slash fires a piercing ice dagger.',
    auraColor: '#38bdf8',
    auraGlow: 'rgba(56, 189, 248, 0.75)',
    edgeColor: '#a5f3fc',
    coreColor: '#ffffff',
    xpBase: 180,
    xpGrowth: 1.08,
  },
  scatter_blaster: {
    weaponId: 'scatter_blaster',
    evolvedName: 'Abyssal Rift Cannon',
    evolvedTag: 'EVOLVED · 5-BOLT BURN',
    evolvedSummary: '+35% DMG, fires 5 plasma bolts instead of 3, and applies a void burn DoT.',
    auraColor: '#d946ef',
    auraGlow: 'rgba(217, 70, 239, 0.75)',
    edgeColor: '#e879f9',
    coreColor: '#fdf4ff',
    xpBase: 260,
    xpGrowth: 1.085,
  },
  solar_hammer: {
    weaponId: 'solar_hammer',
    evolvedName: 'Supernova Quake Maul',
    evolvedTag: 'EVOLVED · SOLAR ERUPTION',
    evolvedSummary: '+35% DMG, +30% shockwave radius, and slams trigger a secondary Solar Eruption ring.',
    auraColor: '#fb923c',
    auraGlow: 'rgba(251, 146, 60, 0.78)',
    edgeColor: '#facc15',
    coreColor: '#fffbeb',
    xpBase: 380,
    xpGrowth: 1.09,
  },
  soulreaper_scythe: {
    weaponId: 'soulreaper_scythe',
    evolvedName: 'Eternal Lich Harvester',
    evolvedTag: 'EVOLVED · +8 HP & WISP',
    evolvedSummary: '+35% DMG, lifesteal every 2nd hit (+8 HP), and kills spawn a homing emerald wisp.',
    auraColor: '#34d399',
    auraGlow: 'rgba(52, 211, 153, 0.78)',
    edgeColor: '#6ee7b7',
    coreColor: '#ecfdf5',
    xpBase: 520,
    xpGrowth: 1.095,
  },
  nova_starblade: {
    weaponId: 'nova_starblade',
    evolvedName: 'Celestial Zenith Saber',
    evolvedTag: 'EVOLVED · TRIPLE WAVE',
    evolvedSummary: '+35% DMG and fires triple golden crescent waves that pierce walls and towers.',
    auraColor: '#fde047',
    auraGlow: 'rgba(253, 224, 71, 0.82)',
    edgeColor: '#fef08a',
    coreColor: '#ffffff',
    xpBase: 720,
    xpGrowth: 1.1,
  },
  singularity_rail: {
    weaponId: 'singularity_rail',
    evolvedName: 'Infinity World-Splitter',
    evolvedTag: 'EVOLVED · IMPLOSION',
    evolvedSummary: '+35% DMG, wider prismatic beam with stronger pull and black-hole implosion on impact.',
    auraColor: '#f0abfc',
    auraGlow: 'rgba(240, 171, 252, 0.88)',
    edgeColor: '#67e8f9',
    coreColor: '#ffffff',
    xpBase: 1000,
    xpGrowth: 1.105,
  },
};

export function createDefaultWeaponMastery(): WeaponMasteryEntry {
  return { masteryLevel: 1, masteryXP: 0, evolved: false };
}

export function createDefaultMasteryMap(): WeaponMasteryMap {
  return {
    plasma_blade: createDefaultWeaponMastery(),
    twin_daggers: createDefaultWeaponMastery(),
    scatter_blaster: createDefaultWeaponMastery(),
    solar_hammer: createDefaultWeaponMastery(),
    soulreaper_scythe: createDefaultWeaponMastery(),
    nova_starblade: createDefaultWeaponMastery(),
    singularity_rail: createDefaultWeaponMastery(),
  };
}

/**
 * Tiered steep XP curve per weapon level.
 */
export function getXpToNextLevel(weaponId: WeaponId, level: number): number {
  const def = WEAPON_EVOLUTIONS[weaponId] ?? WEAPON_EVOLUTIONS.plasma_blade;
  const clampedLevel = Math.max(1, Math.min(MASTERY_MAX_LEVEL, Math.floor(level)));
  return Math.floor(def.xpBase * Math.pow(def.xpGrowth, clampedLevel));
}

export function sanitizeWeaponMasteryEntry(
  raw: Partial<WeaponMasteryEntry> | null | undefined
): WeaponMasteryEntry {
  if (!raw || typeof raw !== 'object') return createDefaultWeaponMastery();
  const evolved = Boolean(raw.evolved);
  const rawLevel =
    typeof raw.masteryLevel === 'number' && Number.isFinite(raw.masteryLevel)
      ? Math.floor(raw.masteryLevel)
      : 1;
  const masteryLevel = evolved
    ? MASTERY_MAX_LEVEL
    : Math.max(1, Math.min(MASTERY_MAX_LEVEL, rawLevel));
  const rawXp =
    typeof raw.masteryXP === 'number' && Number.isFinite(raw.masteryXP)
      ? Math.floor(raw.masteryXP)
      : 0;
  const masteryXP = masteryLevel >= MASTERY_MAX_LEVEL ? 0 : Math.max(0, rawXp);
  return { masteryLevel, masteryXP, evolved };
}

export function sanitizeWeaponMasteryMap(
  raw: Partial<Record<WeaponId, Partial<WeaponMasteryEntry>>> | null | undefined
): WeaponMasteryMap {
  const map = createDefaultMasteryMap();
  if (!raw || typeof raw !== 'object') return map;
  for (const id of ALL_WEAPON_IDS) {
    if (raw[id]) {
      map[id] = sanitizeWeaponMasteryEntry(raw[id]);
    }
  }
  return map;
}

export function addWeaponMasteryXp(
  entry: WeaponMasteryEntry,
  weaponId: WeaponId,
  xpGain: number
): { entry: WeaponMasteryEntry; levelsGained: number; reachedMax: boolean } {
  const current = sanitizeWeaponMasteryEntry(entry);
  if (current.masteryLevel >= MASTERY_MAX_LEVEL || xpGain <= 0 || !Number.isFinite(xpGain)) {
    return { entry: current, levelsGained: 0, reachedMax: false };
  }

  let level = current.masteryLevel;
  let xp = current.masteryXP + Math.floor(xpGain);
  let levelsGained = 0;

  while (level < MASTERY_MAX_LEVEL) {
    const needed = getXpToNextLevel(weaponId, level);
    if (xp >= needed) {
      xp -= needed;
      level += 1;
      levelsGained += 1;
    } else {
      break;
    }
  }

  if (level >= MASTERY_MAX_LEVEL) {
    level = MASTERY_MAX_LEVEL;
    xp = 0;
  }

  const reachedMax = current.masteryLevel < MASTERY_MAX_LEVEL && level >= MASTERY_MAX_LEVEL;
  return {
    entry: {
      masteryLevel: level,
      masteryXP: xp,
      evolved: current.evolved,
    },
    levelsGained,
    reachedMax,
  };
}

export function canEvolveWeapon(entry: WeaponMasteryEntry | undefined): boolean {
  if (!entry) return false;
  return entry.masteryLevel >= MASTERY_MAX_LEVEL && !entry.evolved;
}

export function getMasteryBonusPercent(entry: WeaponMasteryEntry | undefined): number {
  if (!entry) return 0;
  if (entry.evolved) return 35;
  const lvl = Math.max(1, Math.min(MASTERY_MAX_LEVEL, Math.floor(entry.masteryLevel)));
  return Number(((lvl - 1) * 0.4).toFixed(1));
}

/**
 * Computes weapon mastery damage multiplier.
 * - Fair 1v1 normalization forces 1.0x so skill wins duels.
 * - Levels 1–50 pre-evolution: +0.4% per level above 1 (up to +19.6% at Lv. 50).
 * - Evolved: +35% total damage boost (1.35x).
 */
export function getMasteryDamageMultiplier(
  entry: WeaponMasteryEntry | undefined,
  normalizeFor1v1 = false
): number {
  if (normalizeFor1v1 || !entry) return 1;
  if (entry.evolved) return EVOLVED_DMG_BONUS_MULT;
  const lvl = Math.max(1, Math.min(MASTERY_MAX_LEVEL, Math.floor(entry.masteryLevel)));
  return 1 + (lvl - 1) * MASTERY_DMG_PER_LEVEL;
}

export function getMasteryProgressRatio(
  weaponId: WeaponId,
  entry: WeaponMasteryEntry | undefined
): number {
  if (!entry) return 0;
  if (entry.masteryLevel >= MASTERY_MAX_LEVEL) return 1;
  const needed = getXpToNextLevel(weaponId, entry.masteryLevel);
  if (needed <= 0) return 0;
  return Math.max(0, Math.min(1, entry.masteryXP / needed));
}

export function mergeWeaponMasteryEntry(
  localRaw: WeaponMasteryEntry | undefined,
  cloudRaw: WeaponMasteryEntry | undefined
): WeaponMasteryEntry {
  const local = sanitizeWeaponMasteryEntry(localRaw);
  const cloud = sanitizeWeaponMasteryEntry(cloudRaw);
  const evolved = local.evolved || cloud.evolved;
  if (evolved) {
    return { masteryLevel: MASTERY_MAX_LEVEL, masteryXP: 0, evolved: true };
  }
  if (local.masteryLevel > cloud.masteryLevel) return local;
  if (cloud.masteryLevel > local.masteryLevel) return cloud;
  return {
    masteryLevel: local.masteryLevel,
    masteryXP: Math.max(local.masteryXP, cloud.masteryXP),
    evolved: false,
  };
}

export function mergeWeaponMasteryMaps(
  localRaw: WeaponMasteryMap | undefined,
  cloudRaw: WeaponMasteryMap | undefined
): WeaponMasteryMap {
  const out = createDefaultMasteryMap();
  for (const id of ALL_WEAPON_IDS) {
    out[id] = mergeWeaponMasteryEntry(localRaw?.[id], cloudRaw?.[id]);
  }
  return out;
}
