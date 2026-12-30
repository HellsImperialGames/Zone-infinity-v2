import type { BiomeDefinition, BiomeId, EnemyArchetype } from './types';

export const BIOMES: Record<BiomeId, BiomeDefinition> = {
  glacier: {
    id: 'glacier',
    name: 'Glacier Outpost',
    zoneLabel: 'Zones 1–3',
    bgVoid: '#061523',
    borderColor: '#7dd3fc',
    ambientTint: 'rgba(56, 189, 248, 0.06)',
    particleColor: '#e0f2fe',
    particleAlt: '#67e8f9',
    accentColor: '#38bdf8',
    accentGlow: 'rgba(56, 189, 248, 0.35)',
    obstacleLabel: 'Frost Crystal',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Ruins',
    zoneLabel: 'Zones 4–6',
    bgVoid: '#0e071a',
    borderColor: '#c084fc',
    ambientTint: 'rgba(168, 85, 247, 0.09)',
    particleColor: '#d8b4fe',
    particleAlt: '#a855f7',
    accentColor: '#c084fc',
    accentGlow: 'rgba(192, 132, 252, 0.38)',
    obstacleLabel: 'Energy Pillar',
  },
  solar: {
    id: 'solar',
    name: 'Solar Core',
    zoneLabel: 'Zones 7–9',
    bgVoid: '#1a0a06',
    borderColor: '#fb923c',
    ambientTint: 'rgba(249, 115, 22, 0.09)',
    particleColor: '#fde047',
    particleAlt: '#fb923c',
    accentColor: '#f59e0b',
    accentGlow: 'rgba(245, 158, 11, 0.42)',
    obstacleLabel: 'Magma Vent',
  },
  necropolis: {
    id: 'necropolis',
    name: 'Necropolis Crypt',
    zoneLabel: 'Zone 10',
    bgVoid: '#050f0b',
    borderColor: '#34d399',
    ambientTint: 'rgba(16, 185, 129, 0.1)',
    particleColor: '#6ee7b7',
    particleAlt: '#10b981',
    accentColor: '#10b981',
    accentGlow: 'rgba(16, 185, 129, 0.45)',
    obstacleLabel: 'Soul Brazier',
  },
  astral: {
    id: 'astral',
    name: 'Astral Nexus',
    zoneLabel: 'Zone 11',
    bgVoid: '#05081d',
    borderColor: '#fde047',
    ambientTint: 'rgba(56, 189, 248, 0.09)',
    particleColor: '#fef08a',
    particleAlt: '#67e8f9',
    accentColor: '#facc15',
    accentGlow: 'rgba(250, 204, 21, 0.44)',
    obstacleLabel: 'Runic Ring',
  },
  infinity: {
    id: 'infinity',
    name: 'Infinity Space',
    zoneLabel: 'Zones 12+',
    bgVoid: '#050412',
    borderColor: '#e879f9',
    ambientTint: 'rgba(217, 70, 239, 0.09)',
    particleColor: '#f0abfc',
    particleAlt: '#67e8f9',
    accentColor: '#e879f9',
    accentGlow: 'rgba(232, 121, 249, 0.45)',
    obstacleLabel: 'Asteroid Platform',
  },
};

export const ENEMY_ARCHETYPES: Record<BiomeId, EnemyArchetype> = {
  glacier: {
    id: 'frost_slime',
    name: 'Frost Slime',
    baseHp: 38,
    baseSpeed: 76,
    baseDamage: 12,
    baseDrop: 4,
    radius: 17,
    attackType: 'lunge',
    attackRange: 170,
    attackCooldown: 2.1,
  },
  obsidian: {
    id: 'void_phantom',
    name: 'Void Phantom',
    baseHp: 46,
    baseSpeed: 88,
    baseDamage: 15,
    baseDrop: 6,
    radius: 18,
    attackType: 'void_orb',
    attackRange: 340,
    attackCooldown: 2.25,
  },
  solar: {
    id: 'solar_sentinel',
    name: 'Solar Sentinel',
    baseHp: 58,
    baseSpeed: 82,
    baseDamage: 18,
    baseDrop: 8,
    radius: 19,
    attackType: 'solar_bolt',
    attackRange: 360,
    attackCooldown: 1.95,
  },
  necropolis: {
    id: 'necromancer',
    name: 'Necromancer Sorcerer',
    baseHp: 62,
    baseSpeed: 86,
    baseDamage: 20,
    baseDrop: 10,
    radius: 19,
    attackType: 'soul_bolt',
    attackRange: 390,
    attackCooldown: 1.85,
  },
  astral: {
    id: 'astral_sentinel',
    name: 'Astral Sentinel',
    baseHp: 68,
    baseSpeed: 98,
    baseDamage: 22,
    baseDrop: 12,
    radius: 20,
    attackType: 'star_lance',
    attackRange: 400,
    attackCooldown: 1.75,
  },
  infinity: {
    id: 'astral_drone',
    name: 'Astral Drone',
    baseHp: 74,
    baseSpeed: 104,
    baseDamage: 24,
    baseDrop: 14,
    radius: 19,
    attackType: 'astral_laser',
    attackRange: 410,
    attackCooldown: 1.7,
  },
};

export function getBiomeForZone(zone: number): BiomeDefinition {
  if (zone <= 3) return BIOMES.glacier;
  if (zone <= 6) return BIOMES.obsidian;
  if (zone <= 9) return BIOMES.solar;
  if (zone === 10) return BIOMES.necropolis;
  if (zone === 11) return BIOMES.astral;
  return BIOMES.infinity;
}

export function getBiomeBannerAccent(
  biomeId: BiomeId
): 'cyan' | 'purple' | 'amber' | 'emerald' | 'gold' | 'magenta' {
  switch (biomeId) {
    case 'glacier':
      return 'cyan';
    case 'obsidian':
      return 'purple';
    case 'solar':
      return 'amber';
    case 'necropolis':
      return 'emerald';
    case 'astral':
      return 'gold';
    case 'infinity':
      return 'magenta';
  }
}
