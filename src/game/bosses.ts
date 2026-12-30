import type { BiomeId, BossId, GameMode } from './types';

export interface BossMinionSpec {
  role: 'chaser' | 'sniper' | 'brute';
  biomeId: BiomeId;
  isElite: boolean;
  label: string;
}

export interface BossFormSpec {
  name: string;
  title: string;
  accentHex: string;
  accentSecondaryHex: string;
  glowRgba: string;
  coreHex: string;
}

export interface BossDefinition {
  id: BossId;
  biomeId: BiomeId;
  form1: BossFormSpec;
  form2: BossFormSpec;
  form1BaseHp: number;
  form1Speed: number;
  form1Damage: number;
  radius: number;
  form2HpMult: number;
  transformDuration: number;
  basePayout: number;
  minions: BossMinionSpec[];
}

export const BOSS_TRANSFORM_DURATION = 2.5;
export const BOSS_FORM2_HP_MULT = 1.4;
export const BOSS_DEFEAT_SLOWMO_DURATION = 1.45;

export const BOSS_DEFINITIONS: Record<BossId, BossDefinition> = {
  kryos: {
    id: 'kryos',
    biomeId: 'glacier',
    form1: {
      name: 'KRYOS',
      title: 'The Glacier Warden',
      accentHex: '#38bdf8',
      accentSecondaryHex: '#bae6fd',
      glowRgba: 'rgba(56, 189, 248, 0.45)',
      coreHex: '#f0f9ff',
    },
    form2: {
      name: 'KRYOS, ABSOLUTE ZERO',
      title: 'Avatar of the Permafrost',
      accentHex: '#22d3ee',
      accentSecondaryHex: '#e0f2fe',
      glowRgba: 'rgba(34, 211, 238, 0.72)',
      coreHex: '#ffffff',
    },
    form1BaseHp: 460,
    form1Speed: 84,
    form1Damage: 19,
    radius: 30,
    form2HpMult: BOSS_FORM2_HP_MULT,
    transformDuration: BOSS_TRANSFORM_DURATION,
    basePayout: 140,
    minions: [
      { role: 'chaser', biomeId: 'glacier', isElite: false, label: 'Frost Raider' },
      { role: 'chaser', biomeId: 'glacier', isElite: false, label: 'Frost Raider' },
      { role: 'brute', biomeId: 'glacier', isElite: false, label: 'Frost Raider' },
    ],
  },
  vexor: {
    id: 'vexor',
    biomeId: 'obsidian',
    form1: {
      name: 'VEXOR',
      title: 'Warden of the Void Rift',
      accentHex: '#a855f7',
      accentSecondaryHex: '#e9d5ff',
      glowRgba: 'rgba(168, 85, 247, 0.48)',
      coreHex: '#faf5ff',
    },
    form2: {
      name: 'VEXOR, ABYSSAL OVERLORD',
      title: 'Lord of the Shattered Rift',
      accentHex: '#e879f9',
      accentSecondaryHex: '#fb7185',
      glowRgba: 'rgba(217, 70, 239, 0.72)',
      coreHex: '#fff1f2',
    },
    form1BaseHp: 560,
    form1Speed: 98,
    form1Damage: 22,
    radius: 31,
    form2HpMult: BOSS_FORM2_HP_MULT,
    transformDuration: BOSS_TRANSFORM_DURATION,
    basePayout: 185,
    minions: [
      { role: 'sniper', biomeId: 'obsidian', isElite: false, label: 'Void Sniper' },
      { role: 'chaser', biomeId: 'obsidian', isElite: false, label: 'Void Dagger' },
      { role: 'sniper', biomeId: 'obsidian', isElite: false, label: 'Void Sniper' },
    ],
  },
  helios: {
    id: 'helios',
    biomeId: 'solar',
    form1: {
      name: 'HELIOS',
      title: 'The Solar Sovereign',
      accentHex: '#f97316',
      accentSecondaryHex: '#fde047',
      glowRgba: 'rgba(249, 115, 22, 0.5)',
      coreHex: '#fef9c3',
    },
    form2: {
      name: 'HELIOS, SUPERNOVA PRIME',
      title: 'Heart of the Dying Star',
      accentHex: '#facc15',
      accentSecondaryHex: '#ef4444',
      glowRgba: 'rgba(250, 204, 21, 0.74)',
      coreHex: '#ffffff',
    },
    form1BaseHp: 680,
    form1Speed: 92,
    form1Damage: 25,
    radius: 32,
    form2HpMult: BOSS_FORM2_HP_MULT,
    transformDuration: BOSS_TRANSFORM_DURATION,
    basePayout: 235,
    minions: [
      { role: 'brute', biomeId: 'solar', isElite: false, label: 'Solar Plasma Guard' },
      { role: 'sniper', biomeId: 'solar', isElite: false, label: 'Solar Plasma Guard' },
    ],
  },
  malakor: {
    id: 'malakor',
    biomeId: 'necropolis',
    form1: {
      name: 'MALAKOR',
      title: 'The Undead Arch-Sorcerer',
      accentHex: '#10b981',
      accentSecondaryHex: '#a7f3d0',
      glowRgba: 'rgba(16, 185, 129, 0.5)',
      coreHex: '#ecfdf5',
    },
    form2: {
      name: 'MALAKOR, HARBINGER OF SOULS',
      title: 'Lord of the Eternal Crypt',
      accentHex: '#34d399',
      accentSecondaryHex: '#bef264',
      glowRgba: 'rgba(52, 211, 153, 0.78)',
      coreHex: '#ffffff',
    },
    form1BaseHp: 740,
    form1Speed: 94,
    form1Damage: 26,
    radius: 32,
    form2HpMult: BOSS_FORM2_HP_MULT,
    transformDuration: BOSS_TRANSFORM_DURATION,
    basePayout: 270,
    minions: [
      { role: 'sniper', biomeId: 'necropolis', isElite: false, label: 'Undead Sorcerer' },
      { role: 'brute', biomeId: 'necropolis', isElite: true, label: 'Cursed Knight' },
      { role: 'chaser', biomeId: 'necropolis', isElite: false, label: 'Skeletal Raider' },
    ],
  },
  aurelion: {
    id: 'aurelion',
    biomeId: 'astral',
    form1: {
      name: 'AURELION',
      title: 'The Astral Arbiter',
      accentHex: '#facc15',
      accentSecondaryHex: '#67e8f9',
      glowRgba: 'rgba(250, 204, 21, 0.52)',
      coreHex: '#fefce8',
    },
    form2: {
      name: 'AURELION, CELESTIAL ASCENDANT',
      title: 'Warden of the Starlight Rift',
      accentHex: '#38bdf8',
      accentSecondaryHex: '#fde047',
      glowRgba: 'rgba(56, 189, 248, 0.78)',
      coreHex: '#ffffff',
    },
    form1BaseHp: 820,
    form1Speed: 108,
    form1Damage: 29,
    radius: 33,
    form2HpMult: BOSS_FORM2_HP_MULT,
    transformDuration: BOSS_TRANSFORM_DURATION,
    basePayout: 320,
    minions: [
      { role: 'sniper', biomeId: 'astral', isElite: true, label: 'Astral Sentinel' },
      { role: 'chaser', biomeId: 'astral', isElite: false, label: 'Astral Sentinel' },
      { role: 'brute', biomeId: 'astral', isElite: true, label: 'Astral Sentinel' },
    ],
  },
  omega: {
    id: 'omega',
    biomeId: 'infinity',
    form1: {
      name: 'OMEGA',
      title: 'The Infinity Sovereign',
      accentHex: '#c084fc',
      accentSecondaryHex: '#67e8f9',
      glowRgba: 'rgba(192, 132, 252, 0.52)',
      coreHex: '#f0f9ff',
    },
    form2: {
      name: 'OMEGA, ETERNITY UNBOUND',
      title: 'Architect of Infinity',
      accentHex: '#f472b6',
      accentSecondaryHex: '#38bdf8',
      glowRgba: 'rgba(244, 114, 182, 0.76)',
      coreHex: '#ffffff',
    },
    form1BaseHp: 900,
    form1Speed: 112,
    form1Damage: 32,
    radius: 34,
    form2HpMult: BOSS_FORM2_HP_MULT,
    transformDuration: BOSS_TRANSFORM_DURATION,
    basePayout: 380,
    minions: [
      { role: 'chaser', biomeId: 'infinity', isElite: true, label: 'Cosmic Elite' },
      { role: 'sniper', biomeId: 'infinity', isElite: true, label: 'Cosmic Elite' },
    ],
  },
};

export function isBossZone(zone: number): boolean {
  if (zone <= 0) return false;
  if (zone === 3 || zone === 6 || zone === 9 || zone === 10 || zone === 11) return true;
  if (zone >= 12 && zone % 3 === 0) return true;
  return false;
}

export function getBossIdForZone(zone: number): BossId | null {
  if (!isBossZone(zone)) return null;
  if (zone <= 3) return 'kryos';
  if (zone <= 6) return 'vexor';
  if (zone <= 9) return 'helios';
  if (zone === 10) return 'malakor';
  if (zone === 11) return 'aurelion';
  return 'omega';
}

export function getBossDefForZone(zone: number): BossDefinition | null {
  const id = getBossIdForZone(zone);
  return id ? BOSS_DEFINITIONS[id] : null;
}

export function getBossFormSpec(bossId: BossId, form: 1 | 2): BossFormSpec {
  const def = BOSS_DEFINITIONS[bossId];
  return form === 2 ? def.form2 : def.form1;
}

export function getModeBossMultiplier(mode: GameMode): {
  hp: number;
  dmg: number;
  spd: number;
  payout: number;
} {
  if (mode === 'nightmare') {
    return { hp: 1.5, dmg: 1.35, spd: 1.15, payout: 2 };
  }
  if (mode === 'extraction') {
    return { hp: 1.2, dmg: 1.18, spd: 1.12, payout: 2.5 };
  }
  return { hp: 1, dmg: 1, spd: 1, payout: 1 };
}

export function getBossMaxHp(bossId: BossId, zone: number, mode: GameMode, form: 1 | 2): number {
  const def = BOSS_DEFINITIONS[bossId];
  const zoneScale = Math.pow(1.18, Math.max(0, zone - 1));
  const modeMult = getModeBossMultiplier(mode).hp;
  const form1Hp = Math.round(def.form1BaseHp * zoneScale * modeMult);
  if (form === 1) return form1Hp;
  return Math.round(form1Hp * def.form2HpMult);
}

export function getBossForm2HpFromForm1(form1MaxHp: number): number {
  return Math.round(form1MaxHp * BOSS_FORM2_HP_MULT);
}

export function getBossPayout(
  bossId: BossId,
  zone: number,
  mode: GameMode,
  cryogonBonusMult: number
): number {
  const def = BOSS_DEFINITIONS[bossId];
  const modeMult = getModeBossMultiplier(mode).payout;
  const zoneFactor = 1 + Math.max(0, zone - 3) * 0.14;
  return Math.max(100, Math.round(def.basePayout * zoneFactor * modeMult * cryogonBonusMult));
}

export function getBossMinionSpecs(bossId: BossId): BossMinionSpec[] {
  return BOSS_DEFINITIONS[bossId].minions.map((m) => ({ ...m }));
}

export function shouldTriggerTransformation(boss: {
  isBoss: boolean;
  bossForm: 1 | 2;
  bossTransforming: boolean;
  hp: number;
}): boolean {
  return boss.isBoss && boss.bossForm === 1 && !boss.bossTransforming && boss.hp <= 0;
}

export function shouldDefeatBoss(boss: {
  isBoss: boolean;
  bossForm: 1 | 2;
  bossTransforming: boolean;
  hp: number;
}): boolean {
  if (!boss.isBoss) return boss.hp <= 0;
  return boss.bossForm === 2 && !boss.bossTransforming && boss.hp <= 0;
}

/**
 * Returns the Top-Center Boss Health Bar fill ratio (0..1) during the 2.5s
 * mid-fight transformation cutscene: holds near 0 during the shatter beat,
 * then dramatically surges to 100% into the Overcharged Phase 2 bar.
 */
export function computeTransformFillRatio(elapsed: number, duration = BOSS_TRANSFORM_DURATION): number {
  if (duration <= 0) return 1;
  const t = Math.max(0, Math.min(1, elapsed / duration));
  const holdEnd = 0.24;
  if (t <= holdEnd) return 0;
  const fillT = (t - holdEnd) / (1 - holdEnd);
  // Crisp ease-out surge with tiny electric overshoot clamped to [0, 1]
  const eased = 1 - Math.pow(1 - fillT, 2.6);
  return Math.max(0, Math.min(1, eased));
}

/**
 * Computes the two opposing solar beam angles for Helios Form 2.
 */
export function computeDualBeamAngles(
  startAngle: number,
  elapsed: number,
  duration: number,
  totalSweepRad = Math.PI * 1.15
): [number, number] {
  const t = Math.max(0, Math.min(1, elapsed / Math.max(0.01, duration)));
  // Gentle ramp-in so players can read the sweep direction immediately
  const eased = t < 0.15 ? (t / 0.15) * (t / 0.15) * 0.15 : 0.15 + ((t - 0.15) / 0.85) * 0.85;
  const a1 = startAngle + eased * totalSweepRad;
  return [a1, a1 + Math.PI];
}

/**
 * Computes the shortest distance from a point (px, py) to segment (x1, y1)-(x2, y2).
 */
export function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Returns the camera zoom multiplier during the boss transformation cutscene.
 */
export function computeCutsceneCameraZoom(elapsed: number, duration = BOSS_TRANSFORM_DURATION): number {
  if (duration <= 0) return 1;
  const t = Math.max(0, Math.min(1, elapsed / duration));
  const peakZoom = 1.28;
  if (t < 0.22) {
    const p = t / 0.22;
    return 1 + (peakZoom - 1) * (1 - Math.pow(1 - p, 2));
  }
  if (t < 0.78) {
    // Subtle breathing tremor near max zoom
    return peakZoom + Math.sin((t - 0.22) * Math.PI * 6) * 0.025;
  }
  const p = (t - 0.78) / 0.22;
  return peakZoom + (1 - peakZoom) * (p * p);
}
