export type GameScreen =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'EXTRACTION_CHOICE'
  | 'GAME_OVER';

export type GameMode = 'normal' | 'nightmare' | 'extraction';

export type BiomeId =
  | 'glacier'
  | 'obsidian'
  | 'solar'
  | 'necropolis'
  | 'astral'
  | 'infinity';

export type SkinId =
  | 'cryo'
  | 'glacier_paladin'
  | 'void_phantom'
  | 'solar_core'
  | 'cosmic_infinity'
  | 'lich_sovereign'
  | 'starforged_seraph';

export type WeaponId =
  | 'plasma_blade'
  | 'twin_daggers'
  | 'scatter_blaster'
  | 'solar_hammer'
  | 'soulreaper_scythe'
  | 'nova_starblade'
  | 'singularity_rail';

export interface WeaponMasteryEntry {
  masteryLevel: number; // 1 to 50
  masteryXP: number; // progress toward next level
  evolved: boolean;
}

export type WeaponMasteryMap = Record<WeaponId, WeaponMasteryEntry>;

export type UpgradeKey =
  | 'maxHp'
  | 'bladeDmg'
  | 'moveSpeed'
  | 'dashCd'
  | 'magnet'
  | 'critChance';

export interface UpgradeLevels {
  maxHp: number;
  bladeDmg: number;
  moveSpeed: number;
  dashCd: number;
  magnet: number;
  critChance: number;
}

export interface GameSettings {
  sfxEnabled: boolean;
  screenShake: boolean;
  damageNumbers: boolean;
  joystickOpacity: number;
  swapControls: boolean;
  controlScale: 'normal' | 'large';
}

export type DailyQuestId =
  | 'crystal_hunter'
  | 'blade_master'
  | 'risk_taker'
  | 'zone_pusher'
  | 'close_call';

export type AchievementId =
  | 'first_blood'
  | 'cryo_warlord'
  | 'void_walker'
  | 'solar_conqueror'
  | 'beyond_infinity'
  | 'master_extractor'
  | 'nightmare_slayer'
  | 'armory_collector';

export interface DailyQuestEntry {
  id: DailyQuestId;
  progress: number;
  claimed: boolean;
  notified: boolean;
}

export interface DailyQuestState {
  resetAt: number;
  quests: DailyQuestEntry[];
}

export interface SaveData {
  version: number;
  cryogons: number;
  highestZone: number;
  highestZoneNightmare: number;
  highestZoneExtraction: number;
  totalKills: number;
  totalRuns: number;
  maxExtractedHaul: number;
  nightmareBossKills: number;
  dailyQuests: DailyQuestState;
  claimedAchievements: AchievementId[];
  notifiedAchievements: AchievementId[];
  upgrades: UpgradeLevels;
  selectedSkin: SkinId;
  unlockedSkins: SkinId[];
  selectedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  weaponMastery: WeaponMasteryMap;
  redeemedCodes: string[];
  settings: GameSettings;
}

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  zoneLabel: string;
  bgVoid: string;
  borderColor: string;
  ambientTint: string;
  particleColor: string;
  particleAlt: string;
  accentColor: string;
  accentGlow: string;
  obstacleLabel: string;
}

export type BossId = 'kryos' | 'vexor' | 'helios' | 'malakor' | 'aurelion' | 'omega';

export interface BossHudSnapshot {
  id: BossId;
  name: string;
  title: string;
  form: 1 | 2;
  hp: number;
  maxHp: number;
  displayRatio: number;
  ghostRatio: number;
  transforming: boolean;
  accentHex: string;
  accentSecondaryHex: string;
  phaseLabel: string;
}

export interface BossCutsceneSnapshot {
  bossId: BossId;
  form2Name: string;
  form2Title: string;
  biomeName: string;
  accentHex: string;
  accentSecondaryHex: string;
  progress: number;
  id: number;
}

export interface BossDefeatSnapshot {
  bossName: string;
  payout: number;
  accentHex: string;
  id: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  mode: GameMode;
  zone: number;
  biomeId: BiomeId;
  biomeName: string;
  isInfinite: boolean;
  hp: number;
  maxHp: number;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  enemiesDefeatedRun: number;
  cryogonsTotal: number;
  cryogonsRun: number;
  cryogonsDropsRun: number;
  cryogonsBonusRun: number;
  unbankedCryogons: number;
  extractHoldProgress: number;
  dashCooldownRatio: number; // 0 = ready, 1 = full cooldown
  dashReady: boolean;
  comboCount: number;
  highestZone: number;
  highestZoneNightmare: number;
  highestZoneExtraction: number;
  newRecord: boolean;
  zoneBanner: {
    title: string;
    subtitle: string;
    accent: 'cyan' | 'purple' | 'amber' | 'emerald' | 'gold' | 'magenta' | 'crimson';
    id: number;
  } | null;
  eliteActive: boolean;
  overchargeTimer: number;
  boss: BossHudSnapshot | null;
  bossCutscene: BossCutsceneSnapshot | null;
  bossDefeat: BossDefeatSnapshot | null;
}

export interface EnemyArchetype {
  id:
    | 'frost_slime'
    | 'void_phantom'
    | 'solar_sentinel'
    | 'necromancer'
    | 'astral_sentinel'
    | 'astral_drone';
  name: string;
  baseHp: number;
  baseSpeed: number;
  baseDamage: number;
  baseDrop: number;
  radius: number;
  attackType:
    | 'lunge'
    | 'void_orb'
    | 'solar_bolt'
    | 'soul_bolt'
    | 'star_lance'
    | 'astral_laser';
  attackRange: number;
  attackCooldown: number;
}

// =============== MULTIPLAYER TYPES ===============

export type MpMode = 'duo_rift' | 'zone_rush' | 'bullet_hell' | 'duel_1v1';

export type DuoDifficulty = 'standard' | 'overdrive' | 'nightmare';

export type DuelPerkId = 'overcharged_blade' | 'phase_thrusters' | 'cryo_barrier';

export type MpPhase =
  | 'idle'
  | 'lobby'
  | 'perk_select'
  | 'countdown'
  | 'playing'
  | 'results';

export interface MpPlayerMeta {
  userId: string;
  username: string;
  skinId: SkinId;
  weaponId: WeaponId;
  weaponEvolved?: boolean;
  isHost: boolean;
  perk: DuelPerkId | null;
  ready: boolean;
  joinedAt: number;
}

export interface MpPlayerStatePayload {
  userId: string;
  username: string;
  skinId: SkinId;
  weaponId: WeaponId;
  weaponEvolved?: boolean;
  matchId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  aimAngle: number;
  moving: boolean;
  dashing: boolean;
  attacking?: boolean;
  comboStep?: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  alive: boolean;
  zone: number;
  enemiesDefeated: number;
  survivalTime: number;
  perk: DuelPerkId | null;
  dashBurstActive?: boolean;
  reviveProgress?: number;
  ts: number;
}

export interface MpSlashPayload {
  id: string;
  matchId: string;
  fromId: string;
  weaponId: WeaponId;
  weaponEvolved?: boolean;
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  comboStep: number;
  damage: number;
  color: string;
  coreColor: string;
  isShockwave?: boolean;
}

export interface MpHitPayload {
  eventId: string;
  matchId: string;
  attackerId: string;
  targetId: string;
  damage: number;
  shieldAbsorbed: number;
  remainingHp: number;
  remainingShield: number;
  knockX: number;
  knockY: number;
}

export interface MpCoopEnemySnap {
  id: number;
  biomeId: BiomeId;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  isElite: boolean;
  role: 'chaser' | 'sniper' | 'brute';
  weaponType: 'claws' | 'rifle' | 'hammer_shield' | 'greatswords' | 'tri_cannon';
  state: 'chase' | 'telegraph' | 'lunge' | 'recover';
  aimAngle: number;
  shieldAngle: number;
  weaponAngle: number;
  telegraphRatio: number;
  slamRadius: number;
  stunTimer: number;
  hitFlash: number;
  hitDirX: number;
  hitDirY: number;
  isBoss: boolean;
  bossId: BossId | null;
  bossForm: 1 | 2;
  bossTransforming: boolean;
  bossPattern: 'none' | 'frost_waves' | 'teleport_slash' | 'dual_beam' | 'bullet_ring';
  towerHp?: number;
  towerMaxHp?: number;
  towerCollapsed?: boolean;
  towerShake?: number;
}

export interface MpCoopProjectileSnap {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fromPlayer: boolean;
  color: string;
  coreColor: string;
}

export interface MpCoopPickupSnap {
  id: number;
  kind: 'cryogon' | 'med' | 'overcharge';
  x: number;
  y: number;
  z: number;
  value: number;
  magnetized: boolean;
}

export interface MpCoopShockwaveSnap {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  thickness: number;
  color: string;
  coreColor: string;
}

export interface MpCoopBeamSnap {
  bossEntityId: number;
  startAngle: number;
  elapsed: number;
  duration: number;
  sweepRad: number;
  length: number;
  width: number;
  color: string;
  coreColor: string;
}

export interface MpCoopVentSnap {
  x: number;
  y: number;
  state: 'idle' | 'warn' | 'erupt';
}

export interface MpWorldSyncPayload {
  matchId: string;
  hostId: string;
  zone: number;
  biomeId: BiomeId;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  enemiesDefeated: number;
  rawShardsEarned: number;
  zoneBanner: HudSnapshot['zoneBanner'];
  boss: BossHudSnapshot | null;
  bossCutscene: BossCutsceneSnapshot | null;
  bossDefeat: BossDefeatSnapshot | null;
  enemies: MpCoopEnemySnap[];
  projectiles: MpCoopProjectileSnap[];
  pickups: MpCoopPickupSnap[];
  shockwaves: MpCoopShockwaveSnap[];
  beams: MpCoopBeamSnap[];
  vents: MpCoopVentSnap[];
  wipeAlpha: number;
  ts: number;
}

export interface MpCoopEnemyDamagePayload {
  eventId: string;
  matchId: string;
  fromId: string;
  enemyId: number;
  damage: number;
  hitAngle: number;
  isCrit: boolean;
  knockback: number;
  stunDuration?: number;
}

export interface MpCoopProjectileSpawnPayload {
  eventId: string;
  matchId: string;
  fromId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  color: string;
  coreColor: string;
  pierce: number;
}

export interface MpCoopHitFxPayload {
  eventId: string;
  matchId: string;
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  burstColor?: string;
}

export interface MpCoopRevivePayload {
  eventId: string;
  matchId: string;
  targetId: string;
  hp: number;
}

export interface MpMatchResult {
  matchId: string;
  mode: MpMode;
  winnerId: string | null; // null = draw or co-op clear/run end
  winnerName: string;
  reason: string;
  rewardWinner: number;
  rewardRunnerUp: number;
  duoDifficulty?: DuoDifficulty;
  rawShardsEarned?: number;
  coopPayout?: number;
  stats: {
    userId: string;
    username: string;
    zone: number;
    enemiesDefeated: number;
    survivalTime: number;
    hp: number;
    perk: DuelPerkId | null;
  }[];
}

export interface DuoRiftHudSnapshot {
  zone: number;
  biomeId: BiomeId;
  biomeName: string;
  isInfinite: boolean;
  difficulty: DuoDifficulty;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  enemiesDefeated: number;
  rawShardsEarned: number;
  projectedPayout: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  reviveProgress: number;
  dashCooldownRatio: number;
  dashReady: boolean;
  comboCount: number;
  overchargeTimer: number;
  partner: {
    username: string;
    hp: number;
    maxHp: number;
    alive: boolean;
    reviveProgress: number;
    skinId: SkinId;
  } | null;
  zoneBanner: HudSnapshot['zoneBanner'];
  boss: BossHudSnapshot | null;
  bossCutscene: BossCutsceneSnapshot | null;
  bossDefeat: BossDefeatSnapshot | null;
  countdown: number;
}

export interface MpArenaHudSnapshot {
  mode: 'bullet_hell' | 'duel_1v1';
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  dashCooldownRatio: number;
  dashReady: boolean;
  survivalTime: number;
  waveTier: number;
  speedMult: number;
  alive: boolean;
  perk: DuelPerkId | null;
  rival: {
    username: string;
    hp: number;
    maxHp: number;
    shieldHp: number;
    maxShieldHp: number;
    alive: boolean;
    survivalTime: number;
    perk: DuelPerkId | null;
  } | null;
  countdown: number; // >0 before active fight
}

