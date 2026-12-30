import type { DuoDifficulty } from './types';

export const DUO_RIFT_REWARD_RATE = 0.75;
export const DUO_RIFT_REWARD_LABEL = 'Co-Op Reward Rate: 0.75x Cryogon Shards';

export interface DuoDifficultyDefinition {
  id: DuoDifficulty;
  title: string;
  shortLabel: string;
  subtitle: string;
  description: string;
  hpMult: number;
  speedMult: number;
  damageMult: number;
  extraProjectiles: boolean;
  aggressiveBosses: boolean;
  bossCooldownMult: number;
  accentHex: string;
  borderActiveClass: string;
  bgActiveClass: string;
  textClass: string;
}

export const DUO_DIFFICULTY_DEFINITIONS: DuoDifficultyDefinition[] = [
  {
    id: 'standard',
    title: 'Standard',
    shortLabel: '1.0x',
    subtitle: '1.0x Enemy Stats',
    description: 'Balanced 2-player run through Zones, sub-waves, and 2-form Bosses.',
    hpMult: 1.0,
    speedMult: 1.0,
    damageMult: 1.0,
    extraProjectiles: false,
    aggressiveBosses: false,
    bossCooldownMult: 1.0,
    accentHex: '#34d399',
    borderActiveClass: 'border-emerald-300',
    bgActiveClass: 'bg-emerald-950/85',
    textClass: 'text-emerald-200',
  },
  {
    id: 'overdrive',
    title: 'Overdrive',
    shortLabel: '1.4x',
    subtitle: '1.4x Enemy HP & Speed, Extra Projectiles',
    description: 'Faster swarms with denser volley spreads across every Zone.',
    hpMult: 1.4,
    speedMult: 1.4,
    damageMult: 1.15,
    extraProjectiles: true,
    aggressiveBosses: false,
    bossCooldownMult: 0.9,
    accentHex: '#fbbf24',
    borderActiveClass: 'border-amber-300',
    bgActiveClass: 'bg-amber-950/85',
    textClass: 'text-amber-200',
  },
  {
    id: 'nightmare',
    title: 'Nightmare',
    shortLabel: '2.0x',
    subtitle: '2.0x Enemy HP & Damage, Aggressive Bosses',
    description: 'Double-strength foes and relentless Form I & II Boss attack cycles.',
    hpMult: 2.0,
    speedMult: 1.18,
    damageMult: 2.0,
    extraProjectiles: true,
    aggressiveBosses: true,
    bossCooldownMult: 0.68,
    accentHex: '#fb7185',
    borderActiveClass: 'border-rose-400',
    bgActiveClass: 'bg-rose-950/85',
    textClass: 'text-rose-200',
  },
];

export function getDuoDifficultyDef(difficulty: DuoDifficulty): DuoDifficultyDefinition {
  return (
    DUO_DIFFICULTY_DEFINITIONS.find((d) => d.id === difficulty) ??
    DUO_DIFFICULTY_DEFINITIONS[0]
  );
}

/**
 * Computes the fixed Co-Op Cryogon shard payout.
 * Always multiplies raw earned shards by 0.75 and floors to an integer,
 * regardless of whether Standard, Overdrive, or Nightmare is chosen.
 */
export function calculateDuoRiftPayout(rawShards: number): number {
  if (!Number.isFinite(rawShards) || rawShards <= 0) return 0;
  return Math.floor(rawShards * DUO_RIFT_REWARD_RATE);
}

/**
 * Frame-rate independent exponential smoothing factor (0..1).
 */
export function expSmoothFactor(rate: number, dt: number): number {
  if (dt <= 0) return 0;
  return 1 - Math.exp(-rate * dt);
}

/**
 * Computes enemy scaled stats for Duo Rift based on difficulty choice.
 */
export function scaleDuoEnemyStats(
  baseHp: number,
  baseSpeed: number,
  baseDamage: number,
  difficulty: DuoDifficulty
): { hp: number; speed: number; damage: number } {
  const def = getDuoDifficultyDef(difficulty);
  return {
    hp: Math.max(1, Math.round(baseHp * def.hpMult)),
    speed: baseSpeed * def.speedMult,
    damage: Math.max(1, Math.round(baseDamage * def.damageMult)),
  };
}

/**
 * Returns projectile spread offsets for an enemy attack given Duo Rift difficulty.
 */
export function getDuoProjectileOffsets(
  baseOffsets: number[],
  difficulty: DuoDifficulty
): number[] {
  const def = getDuoDifficultyDef(difficulty);
  if (!def.extraProjectiles) return [...baseOffsets];
  if (baseOffsets.length === 1) {
    return [-0.18, 0, 0.18];
  }
  const min = Math.min(...baseOffsets);
  const max = Math.max(...baseOffsets);
  return [min - 0.16, ...baseOffsets, max + 0.16];
}
