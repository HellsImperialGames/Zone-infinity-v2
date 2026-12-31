import { sound } from './audio';
import { BIOMES, ENEMY_ARCHETYPES, getBiomeBannerAccent, getBiomeForZone } from './biomes';
import {
  BOSS_DEFEAT_SLOWMO_DURATION,
  BOSS_TRANSFORM_DURATION,
  computeCutsceneCameraZoom,
  computeDualBeamAngles,
  computeTransformFillRatio,
  getBossDefForZone,
  getBossFormSpec,
  getBossMinionSpecs,
  isBossZone,
  pointToSegmentDistance,
  shouldDefeatBoss,
  shouldTriggerTransformation,
} from './bosses';
import {
  calculateDuoRiftPayout,
  expSmoothFactor,
  getDuoDifficultyDef,
  getDuoProjectileOffsets,
  scaleDuoEnemyStats,
} from './duoRift';
import {
  getMasteryDamageMultiplier,
  MASTERY_XP_BOSS_KILL,
  MASTERY_XP_ENEMY_KILL,
  MASTERY_XP_TOWER_BREAK,
  WEAPON_EVOLUTIONS,
} from './mastery';
import { createEventId, type ZoneMultiplayerSession } from './multiplayer';
import { getSpriteBank, type SpriteBank } from './sprites';
import { getSkinById, getWeaponById } from './storage';
import type {
  BiomeId,
  BossCutsceneSnapshot,
  BossDefeatSnapshot,
  BossHudSnapshot,
  BossId,
  DuoDifficulty,
  DuoRiftHudSnapshot,
  HudSnapshot,
  MpCoopBeamSnap,
  MpCoopEnemyDamagePayload,
  MpCoopEnemySnap,
  MpCoopHitFxPayload,
  MpCoopPickupSnap,
  MpCoopProjectileSnap,
  MpCoopProjectileSpawnPayload,
  MpCoopRevivePayload,
  MpCoopShockwaveSnap,
  MpCoopVentSnap,
  MpPlayerMeta,
  MpPlayerStatePayload,
  MpSlashPayload,
  MpWorldSyncPayload,
  SaveData,
  SkinId,
  WeaponId,
} from './types';
import { drawHeldWeapon } from './weaponSprites';

const ARENA_W = 1120;
const ARENA_H = 740;
const BASE_ZOOM = 1.05;
const REVIVE_RANGE = 76;
const REVIVE_DURATION = 1.8;

interface Obstacle {
  x: number;
  y: number;
  r: number;
}

interface MagmaVent {
  x: number;
  y: number;
  state: 'idle' | 'warn' | 'erupt';
  timer: number;
}

interface SlashArc {
  id: string;
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  life: number;
  maxLife: number;
  comboStep: number;
  color: string;
  coreColor: string;
  isShockwave?: boolean;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  thickness: number;
  color: string;
  coreColor: string;
  damage: number;
  fromPlayer: boolean;
  hitIds: Set<string>;
}

interface BossBeam {
  bossEntityId: number;
  startAngle: number;
  elapsed: number;
  duration: number;
  sweepRad: number;
  length: number;
  width: number;
  color: string;
  coreColor: string;
  tickCooldown: number;
}

interface Afterimage {
  x: number;
  y: number;
  facing: number;
  life: number;
  maxLife: number;
  color: string;
  skinId: SkinId;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
}

interface FloatingText {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface Pickup {
  id: number;
  kind: 'cryogon' | 'med' | 'overcharge';
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  value: number;
  magnetized: boolean;
  trail: { x: number; y: number }[];
}

interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  fromPlayer: boolean;
  ownerId: string;
  color: string;
  coreColor: string;
  pierce: number;
  hitIds: Set<number>;
}

interface Enemy {
  id: number;
  biomeId: BiomeId;
  x: number;
  y: number;
  renderX: number;
  renderY: number;
  vx: number;
  vy: number;
  knockVx: number;
  knockVy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  drop: number;
  isElite: boolean;
  role: 'chaser' | 'sniper' | 'brute';
  weaponType: 'claws' | 'rifle' | 'hammer_shield' | 'greatswords' | 'tri_cannon';
  state: 'chase' | 'telegraph' | 'lunge' | 'recover';
  stateTimer: number;
  attackCooldown: number;
  telegraphDuration: number;
  aimAngle: number;
  shieldAngle: number;
  weaponAngle: number;
  lungeDirX: number;
  lungeDirY: number;
  slamRadius: number;
  stunTimer: number;
  hitFlash: number;
  hitDirX: number;
  hitDirY: number;
  squashX: number;
  squashY: number;
  animOffset: number;
  isBoss: boolean;
  bossId: BossId | null;
  bossForm: 1 | 2;
  bossTransforming: boolean;
  bossTransformTimer: number;
  bossPattern: 'none' | 'frost_waves' | 'teleport_slash' | 'dual_beam' | 'bullet_ring';
  bossPatternCooldown: number;
  bossPatternStep: number;
  bossPatternTimer: number;
  bossGhostHp: number;
  bossTeleportTarget: { x: number; y: number } | null;
  bossMinionsSpawned: boolean;
  towerHp: number;
  towerMaxHp: number;
  towerCollapsed: boolean;
  towerShake: number;
  towerDropOffset: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface PlayerActor {
  userId: string;
  username: string;
  skinId: SkinId;
  weaponId: WeaponId;
  weaponEvolved: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  facing: number;
  aimAngle: number;
  moving: boolean;
  dashing: boolean;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  attackTimer: number;
  attackCooldown: number;
  comboStep: number;
  comboResetTimer: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  invulnTimer: number;
  hitFlash: number;
  hitDirX: number;
  hitDirY: number;
  squashX: number;
  squashY: number;
  walkCycle: number;
  reviveProgress: number;
  enemiesDefeated: number;
  afterimageTimer: number;
}

function seededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function angleDiff(a: number, b: number): number {
  return Math.abs(normalizeAngle(a - b));
}

export interface DuoRiftRunEndedPayload {
  zone: number;
  enemiesDefeated: number;
  rawShardsEarned: number;
  coopPayout: number;
  reason: string;
  stats: {
    userId: string;
    username: string;
    zone: number;
    enemiesDefeated: number;
    survivalTime: number;
    hp: number;
    perk: null;
  }[];
}

export interface DuoRiftEngineConfig {
  canvas: HTMLCanvasElement;
  session: ZoneMultiplayerSession;
  matchId: string;
  seed: number;
  startAt: number;
  isHost: boolean;
  difficulty: DuoDifficulty;
  localMeta: MpPlayerMeta;
  partnerMeta: MpPlayerMeta;
  save: SaveData;
  onHudUpdate: (hud: DuoRiftHudSnapshot) => void;
  onRunEnded: (payload: DuoRiftRunEndedPayload) => void;
  onMasteryXpGain?: (weaponId: WeaponId, xp: number) => void;
}

export class DuoRiftEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: SpriteBank;
  private session: ZoneMultiplayerSession;
  private config: DuoRiftEngineConfig;

  private rafId: number | null = null;
  private lastTime = 0;
  private clock = 0;
  private viewW = 1024;
  private viewH = 600;
  private dpr = 1;

  private matchEnded = false;
  private matchStartTime = 0;
  private runTime = 0;

  private zone = 1;
  private biomeId: BiomeId = 'glacier';
  private wave = 1;
  private totalWaves = 3;
  private enemiesTotal = 0;
  private enemiesDefeated = 0;
  private rawShardsEarned = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private overchargeTimer = 0;

  private zoneBanner: HudSnapshot['zoneBanner'] = null;
  private zoneBannerTimer = 0;
  private bannerId = 1;

  private wipeAlpha = 0;
  private wipeTimer = 0;
  private wipeTransitioned = false;
  private zoneClearPending = false;

  private nextEntityId = 1;
  private obstacles: Obstacle[] = [];
  private vents: MagmaVent[] = [];
  private ambient: AmbientMote[] = [];
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];
  private slashes: SlashArc[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private beams: BossBeam[] = [];
  private afterimages: Afterimage[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private local: PlayerActor;
  private partner: PlayerActor;

  private camX = ARENA_W / 2;
  private camY = ARENA_H / 2;
  private camZoom = BASE_ZOOM;
  private hitStopTimer = 0;
  private shakeMag = 0;
  private shakeTimer = 0;

  private bossDefeatSlowMoTimer = 0;
  private bossDefeatBanner: BossDefeatSnapshot | null = null;
  private bossDefeatBannerTimer = 0;
  private bossCutscene: BossCutsceneSnapshot | null = null;
  private bossCutsceneId = 1;
  private bossHud: BossHudSnapshot | null = null;
  private guestWipeAlpha = 0;
  private guestEnemiesRemaining = 0;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private attackHeld = false;
  private pointerAimAngle: number | null = null;

  // Sync timers
  private stateSendTimer = 0;
  private lastStateSignature = '';
  private timeSinceLastStateSend = 0;
  private worldSendTimer = 0;
  private hudEmitTimer = 0;

  // Local player stats (from their own upgrades + skin)
  private localDamage = 24;
  private localMoveSpeed = 235;
  private localDashCooldown = 0.85;
  private localMagnet = 100;
  private localCritChance = 0.08;
  private localCryogonMult = 1;
  private localDashSpeedMult = 1;
  private localWeaponEvolved = false;
  private masteryDamageXpBuffer = 0;
  private daggerSlashCount = 0;

  private partnerHasSeenState = false;

  constructor(config: DuoRiftEngineConfig) {
    this.config = config;
    this.canvas = config.canvas;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize Duo Rift 2D context');
    this.ctx = ctx;
    this.sprites = getSpriteBank();
    this.session = config.session;
    this.matchStartTime = config.startAt;

    // Derive local stats from upgrades & suit perks
    const save = config.save;
    const skin = getSkinById(config.localMeta.skinId);
    const maxHp = Math.round((100 + save.upgrades.maxHp * 20) * skin.perks.maxHpMult);
    const localMastery = save.weaponMastery?.[config.localMeta.weaponId];
    const masteryDmgMult = getMasteryDamageMultiplier(localMastery, false);
    this.localWeaponEvolved = Boolean(localMastery?.evolved || config.localMeta.weaponEvolved);
    this.localDamage = (22 + save.upgrades.bladeDmg * 5) * skin.perks.damageMult * masteryDmgMult;
    this.localMoveSpeed = (228 + save.upgrades.moveSpeed * 12) * skin.perks.moveSpeedMult;
    this.localDashCooldown = Math.max(0.32, 0.88 - save.upgrades.dashCd * 0.055);
    this.localMagnet = (98 + save.upgrades.magnet * 18) * skin.perks.magnetMult;
    this.localCritChance = Math.min(0.6, 0.08 + save.upgrades.critChance * 0.035);
    this.localCryogonMult = skin.perks.cryogonBonusMult;
    this.localDashSpeedMult = skin.perks.dashSpeedMult;

    const localSpawnX = config.isHost ? ARENA_W / 2 - 58 : ARENA_W / 2 + 58;
    const partnerSpawnX = config.isHost ? ARENA_W / 2 + 58 : ARENA_W / 2 - 58;
    const spawnY = ARENA_H / 2 + 40;

    this.local = {
      userId: config.localMeta.userId,
      username: config.localMeta.username,
      skinId: config.localMeta.skinId,
      weaponId: config.localMeta.weaponId,
      weaponEvolved: this.localWeaponEvolved,
      x: localSpawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      targetX: localSpawnX,
      targetY: spawnY,
      facing: 1,
      aimAngle: config.isHost ? 0 : Math.PI,
      moving: false,
      dashing: false,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 1,
      dashDirY: 0,
      attackTimer: 0,
      attackCooldown: 0,
      comboStep: 0,
      comboResetTimer: 0,
      hp: maxHp,
      maxHp,
      alive: true,
      invulnTimer: 0.6,
      hitFlash: 0,
      hitDirX: 0,
      hitDirY: 0,
      squashX: 1,
      squashY: 1,
      walkCycle: 0,
      reviveProgress: 0,
      enemiesDefeated: 0,
      afterimageTimer: 0,
    };

    this.partner = {
      userId: config.partnerMeta.userId,
      username: config.partnerMeta.username,
      skinId: config.partnerMeta.skinId,
      weaponId: config.partnerMeta.weaponId,
      weaponEvolved: Boolean(config.partnerMeta.weaponEvolved),
      x: partnerSpawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      targetX: partnerSpawnX,
      targetY: spawnY,
      facing: -1,
      aimAngle: 0,
      moving: false,
      dashing: false,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: -1,
      dashDirY: 0,
      attackTimer: 0,
      attackCooldown: 0,
      comboStep: 0,
      comboResetTimer: 0,
      hp: 100,
      maxHp: 100,
      alive: true,
      invulnTimer: 0,
      hitFlash: 0,
      hitDirX: 0,
      hitDirY: 0,
      squashX: 1,
      squashY: 1,
      walkCycle: 0,
      reviveProgress: 0,
      enemiesDefeated: 0,
      afterimageTimer: 0,
    };

    this.camX = this.local.x;
    this.camY = this.local.y;
    this.handleResize();
    this.setupZone(1, false);
    this.emitHud();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.keys.clear();
  }

  public markMatchEnded(): void {
    this.matchEnded = true;
  }

  public handleResize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.viewW = Math.max(320, w);
    this.viewH = Math.max(240, h);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  }

  public setJoystickInput(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public setAttackHeld(held: boolean): void {
    this.attackHeld = held;
  }

  public triggerDash(): void {
    if (this.matchEnded || !this.local.alive) return;
    if (Date.now() < this.matchStartTime) return;
    if (this.local.dashCooldown > 0 || this.local.dashing) return;

    let dx = this.joyX;
    let dy = this.joyY;
    if (Math.hypot(dx, dy) < 0.15) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    }
    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      dx /= len;
      dy /= len;
    } else {
      dx = Math.cos(this.local.aimAngle);
      dy = Math.sin(this.local.aimAngle);
    }

    this.local.dashing = true;
    this.local.dashTimer = 0.16;
    this.local.dashCooldown = this.localDashCooldown;
    this.local.dashDirX = dx;
    this.local.dashDirY = dy;
    this.local.invulnTimer = Math.max(this.local.invulnTimer, 0.22);
    this.local.squashX = 1.38;
    this.local.squashY = 0.68;
    this.local.facing = dx >= 0 ? 1 : -1;
    this.local.afterimageTimer = 0;
    sound.playDash();
    this.spawnBurst(this.local.x, this.local.y, getSkinById(this.local.skinId).bladeEdge, 7, 130);
  }

  public setKeyDown(code: string): void {
    this.keys.add(code);
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') {
      this.triggerDash();
    }
    if (code === 'Space' || code === 'KeyJ') {
      this.attackHeld = true;
    }
  }

  public setKeyUp(code: string): void {
    this.keys.delete(code);
    if (code === 'Space' || code === 'KeyJ') {
      this.attackHeld = false;
    }
  }

  public setPointerAim(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left - this.viewW / 2;
    const sy = clientY - rect.top - this.viewH / 2;
    const wx = this.camX + sx / this.camZoom;
    const wy = this.camY + sy / this.camZoom;
    this.pointerAimAngle = Math.atan2(wy - this.local.y, wx - this.local.x);
  }

  public clearInputs(): void {
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.attackHeld = false;
    this.pointerAimAngle = null;
  }

  public requestFinishAndBank(): void {
    if (this.matchEnded) return;
    this.finishRun(`Ended at Zone ${this.zone}`);
  }

  // =============== NETWORK INBOUND HANDLERS ===============

  public applyRemoteState(state: MpPlayerStatePayload): void {
    if (state.matchId !== this.config.matchId || state.userId === this.local.userId) return;
    this.partnerHasSeenState = true;
    this.partner.targetX = state.x;
    this.partner.targetY = state.y;
    if (Math.hypot(this.partner.x - state.x, this.partner.y - state.y) > 220) {
      this.partner.x = state.x;
      this.partner.y = state.y;
    }
    this.partner.vx = state.vx;
    this.partner.vy = state.vy;
    this.partner.facing = state.facing;
    this.partner.aimAngle = state.aimAngle;
    this.partner.moving = state.moving;
    this.partner.dashing = state.dashing;
    this.partner.skinId = state.skinId;
    this.partner.weaponId = state.weaponId;
    this.partner.weaponEvolved = Boolean(state.weaponEvolved);
    this.partner.username = state.username;
    this.partner.hp = state.hp;
    this.partner.maxHp = Math.max(1, state.maxHp);
    this.partner.alive = state.alive;
    this.partner.enemiesDefeated = state.enemiesDefeated;
    if (state.attacking) {
      this.partner.attackTimer = 0.14;
      this.partner.comboStep = state.comboStep ?? 0;
    }
    if (typeof state.reviveProgress === 'number') {
      this.partner.reviveProgress = state.reviveProgress;
    }
  }

  public applyRemoteSlash(slash: MpSlashPayload): void {
    if (slash.matchId !== this.config.matchId || slash.fromId === this.local.userId) return;
    this.slashes.push({
      id: slash.id,
      x: slash.x,
      y: slash.y,
      angle: slash.angle,
      arc: slash.arc,
      radius: slash.radius,
      life: slash.isShockwave ? 0.24 : 0.16,
      maxLife: slash.isShockwave ? 0.24 : 0.16,
      comboStep: slash.comboStep,
      color: slash.color,
      coreColor: slash.coreColor,
      isShockwave: slash.isShockwave,
    });
    if (slash.isShockwave) {
      this.shockwaves.push({
        x: slash.x,
        y: slash.y,
        radius: 16,
        maxRadius: slash.radius + 32,
        speed: 440,
        thickness: 14,
        color: slash.color,
        coreColor: slash.coreColor,
        damage: 0,
        fromPlayer: true,
        hitIds: new Set(),
      });
    }
    this.partner.attackTimer = 0.16;
    this.partner.comboStep = slash.comboStep;
    this.partner.squashX = 1.24;
    this.partner.squashY = 0.8;
  }

  public applyWorldSync(world: MpWorldSyncPayload): void {
    if (this.config.isHost || world.matchId !== this.config.matchId) return;

    if (world.zone !== this.zone) {
      this.setupZone(world.zone, true, Number.isFinite(world.wipeAlpha) && world.wipeAlpha > 0.01);
    }
    this.zone = world.zone;
    this.biomeId = world.biomeId;
    this.wave = world.wave;
    this.totalWaves = world.totalWaves;
    this.guestEnemiesRemaining = world.enemiesRemaining;
    this.enemiesTotal = world.enemiesTotal;
    this.enemiesDefeated = world.enemiesDefeated;
    this.rawShardsEarned = world.rawShardsEarned;
    this.zoneBanner = world.zoneBanner;
    this.bossHud = world.boss;
    this.bossCutscene = world.bossCutscene;
    this.bossDefeatBanner = world.bossDefeat;
    this.guestWipeAlpha = Number.isFinite(world.wipeAlpha) ? clamp(world.wipeAlpha, 0, 1) : 0;

    // Sync vents
    this.vents = world.vents.map((v) => ({
      x: v.x,
      y: v.y,
      state: v.state,
      timer: 0,
    }));

    // Sync enemies smoothly by ID
    const byId = new Map<number, Enemy>();
    for (const e of this.enemies) byId.set(e.id, e);
    const nextEnemies: Enemy[] = [];
    for (const s of world.enemies) {
      const prev = byId.get(s.id);
      if (prev) {
        if (s.hp < prev.hp) {
          prev.hitFlash = Math.max(prev.hitFlash, 0.14);
          prev.hitDirX = s.hitDirX;
          prev.hitDirY = s.hitDirY;
          prev.squashX = 1.24;
          prev.squashY = 0.78;
        }
        prev.x = s.x;
        prev.y = s.y;
        if (Math.hypot(s.x - prev.renderX, s.y - prev.renderY) > 220) {
          prev.renderX = s.x;
          prev.renderY = s.y;
        }
        prev.hp = s.hp;
        prev.maxHp = s.maxHp;
        prev.state = s.state;
        prev.aimAngle = s.aimAngle;
        prev.shieldAngle = s.shieldAngle;
        prev.weaponAngle = s.weaponAngle;
        prev.slamRadius = s.slamRadius;
        prev.stunTimer = s.stunTimer;
        if (s.isBoss && s.bossId) {
          if (!prev.bossTransforming && s.bossTransforming) {
            const f2 = getBossFormSpec(s.bossId, 2);
            sound.playBossTransformStart();
            this.addShake(9, 0.35);
            this.spawnBurst(s.x, s.y, f2.accentHex, 18, 220);
          } else if (prev.bossForm === 1 && s.bossForm === 2) {
            const f2 = getBossFormSpec(s.bossId, 2);
            sound.playBossTransformBurst();
            this.addShake(11, 0.35);
            this.spawnBurst(s.x, s.y, f2.accentHex, 28, 280);
          }
        }
        prev.bossForm = s.bossForm;
        prev.bossTransforming = s.bossTransforming;
        prev.bossPattern = s.bossPattern;
        prev.radius = s.radius;
        prev.isElite = s.isElite;
        prev.stateTimer = s.telegraphRatio;
        if (typeof s.towerHp === 'number') prev.towerHp = s.towerHp;
        if (typeof s.towerMaxHp === 'number') prev.towerMaxHp = s.towerMaxHp;
        if (typeof s.towerShake === 'number' && s.towerShake > prev.towerShake) {
          prev.towerShake = s.towerShake;
        }
        if (typeof s.towerCollapsed === 'boolean') {
          if (!prev.towerCollapsed && s.towerCollapsed) {
            // Trigger crumbling tower collapse VFX on Guest!
            const sparkColor = BIOMES[prev.biomeId].accentColor;
            this.spawnBurst(s.x, s.y - 10, '#cbd5e1', 16, 175);
            this.spawnBurst(s.x, s.y - 4, sparkColor, 14, 195);
            this.shockwaves.push({
              x: s.x,
              y: s.y + 4,
              radius: 10,
              maxRadius: 96,
              speed: 280,
              thickness: 6,
              color: 'rgba(203, 213, 225, 0.85)',
              coreColor: '#f8fafc',
              damage: 0,
              fromPlayer: false,
              hitIds: new Set(['guest_fx']),
            });
            this.addShake(7, 0.2);
            sound.playSlam();
            this.spawnFloatingText(s.x, s.y - 42, 'TOWER DOWN!', '#fde047', 1.05);
          }
          prev.towerCollapsed = s.towerCollapsed;
        }
        nextEnemies.push(prev);
      } else {
        nextEnemies.push({
          id: s.id,
          biomeId: s.biomeId,
          x: s.x,
          y: s.y,
          renderX: s.x,
          renderY: s.y,
          vx: 0,
          vy: 0,
          knockVx: 0,
          knockVy: 0,
          radius: s.radius,
          hp: s.hp,
          maxHp: s.maxHp,
          speed: 0,
          damage: 0,
          drop: 0,
          isElite: s.isElite,
          role: s.role,
          weaponType: s.weaponType,
          state: s.state,
          stateTimer: s.telegraphRatio,
          attackCooldown: 0,
          telegraphDuration: 1,
          aimAngle: s.aimAngle,
          shieldAngle: s.shieldAngle,
          weaponAngle: s.weaponAngle,
          lungeDirX: 1,
          lungeDirY: 0,
          slamRadius: s.slamRadius,
          stunTimer: s.stunTimer,
          hitFlash: s.hitFlash,
          hitDirX: s.hitDirX,
          hitDirY: s.hitDirY,
          squashX: 1,
          squashY: 1,
          animOffset: (s.id % 10) * 0.6,
          isBoss: s.isBoss,
          bossId: s.bossId,
          bossForm: s.bossForm,
          bossTransforming: s.bossTransforming,
          bossTransformTimer: 0,
          bossPattern: s.bossPattern,
          bossPatternCooldown: 0,
          bossPatternStep: 0,
          bossPatternTimer: 0,
          bossGhostHp: s.maxHp,
          bossTeleportTarget: null,
          bossMinionsSpawned: false,
          towerHp: s.towerHp ?? 0,
          towerMaxHp: s.towerMaxHp ?? 0,
          towerCollapsed: s.towerCollapsed ?? s.role !== 'sniper',
          towerShake: s.towerShake ?? 0,
          towerDropOffset: (s.towerCollapsed ?? s.role !== 'sniper') ? 0 : 34,
        });
      }
    }
    this.enemies = nextEnemies;

    // Sync projectiles (for visuals + local hit detection on guest)
    this.projectiles = world.projectiles.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      radius: p.radius,
      damage: 0,
      life: 1.5,
      fromPlayer: p.fromPlayer,
      ownerId: '',
      color: p.color,
      coreColor: p.coreColor,
      pierce: 0,
      hitIds: new Set(),
    }));

    // Sync pickups with trail persistence
    const prevPickups = new Map<number, Pickup>();
    for (const pk of this.pickups) prevPickups.set(pk.id, pk);
    this.pickups = world.pickups.map((p) => {
      const old = prevPickups.get(p.id);
      const trail = old ? old.trail.slice(-6) : [];
      if (p.magnetized) {
        trail.push({ x: p.x, y: p.y });
      }
      return {
        id: p.id,
        kind: p.kind,
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        z: p.z,
        vz: 0,
        value: p.value,
        magnetized: p.magnetized,
        trail,
      };
    });

    // Sync boss/enemy shockwaves
    this.shockwaves = world.shockwaves.map((sw) => ({
      x: sw.x,
      y: sw.y,
      radius: sw.radius,
      maxRadius: sw.maxRadius,
      speed: 0,
      thickness: sw.thickness,
      color: sw.color,
      coreColor: sw.coreColor,
      damage: 0,
      fromPlayer: false,
      hitIds: new Set(),
    }));

    this.beams = world.beams.map((b) => ({
      bossEntityId: b.bossEntityId,
      startAngle: b.startAngle,
      elapsed: b.elapsed,
      duration: b.duration,
      sweepRad: b.sweepRad,
      length: b.length,
      width: b.width,
      color: b.color,
      coreColor: b.coreColor,
      tickCooldown: 0,
    }));
  }

  public applyRemoteEnemyDamage(payload: MpCoopEnemyDamagePayload): void {
    if (!this.config.isHost || payload.matchId !== this.config.matchId) return;
    const enemy = this.enemies.find((e) => e.id === payload.enemyId);
    if (!enemy) return;
    this.damageEnemy(
      enemy,
      payload.damage,
      payload.hitAngle,
      payload.isCrit,
      payload.knockback,
      payload.fromId,
      payload.stunDuration ?? 0
    );
  }

  public applyRemoteProjectileSpawn(payload: MpCoopProjectileSpawnPayload): void {
    if (!this.config.isHost || payload.matchId !== this.config.matchId) return;
    this.projectiles.push({
      id: this.nextEntityId++,
      x: payload.x,
      y: payload.y,
      vx: payload.vx,
      vy: payload.vy,
      radius: payload.radius,
      damage: payload.damage,
      life: payload.life,
      fromPlayer: true,
      ownerId: payload.fromId,
      color: payload.color,
      coreColor: payload.coreColor,
      pierce: payload.pierce,
      hitIds: new Set(),
    });
  }

  public applyRemoteHitFx(fx: MpCoopHitFxPayload): void {
    if (fx.matchId !== this.config.matchId) return;
    if (this.config.save.settings.damageNumbers) {
      this.spawnFloatingText(fx.x, fx.y, fx.text, fx.color, fx.scale);
    }
    if (fx.burstColor) {
      this.spawnBurst(fx.x, fx.y, fx.burstColor, 6, 120);
    }
  }

  public applyRemoteRevive(rv: MpCoopRevivePayload): void {
    if (rv.matchId !== this.config.matchId) return;
    if (rv.targetId === this.local.userId) {
      this.local.alive = true;
      this.local.hp = Math.max(Math.round(this.local.maxHp * 0.45), Math.min(this.local.maxHp, rv.hp));
      this.local.invulnTimer = 2.0;
      this.local.reviveProgress = 0;
      this.spawnBurst(this.local.x, this.local.y, '#34d399', 16, 180);
      this.spawnFloatingText(this.local.x, this.local.y - 26, 'REVIVED!', '#6ee7b7', 1.25);
      sound.playHeal();
    } else if (rv.targetId === this.partner.userId) {
      this.partner.alive = true;
      this.partner.hp = rv.hp;
      this.partner.reviveProgress = 0;
      this.spawnBurst(this.partner.x, this.partner.y, '#34d399', 16, 180);
      this.spawnFloatingText(this.partner.x, this.partner.y - 26, 'REVIVED!', '#6ee7b7', 1.25);
    }
  }

  // =============== ZONE & WAVE MANAGEMENT ===============

  private setupZone(zoneNum: number, showBanner: boolean, preserveWipe = false): void {
    this.zone = zoneNum;
    const biome = getBiomeForZone(zoneNum);
    this.biomeId = biome.id;
    this.wave = 1;
    this.totalWaves = isBossZone(zoneNum) ? 1 : 3;
    this.enemies = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.beams = [];
    this.pickups = [];
    this.bossHud = null;
    this.bossCutscene = null;
    if (!preserveWipe) {
      this.zoneClearPending = false;
      this.wipeTimer = 0;
      this.wipeAlpha = 0;
      this.guestWipeAlpha = 0;
      this.wipeTransitioned = false;
    }

    // Deterministic obstacles per seed+zone
    const rng = seededRng(this.config.seed + zoneNum * 7919);
    this.obstacles = [];
    const obsCount = biome.id === 'infinity' ? 4 : 5;
    for (let i = 0; i < obsCount; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 25; attempt++) {
        const x = 150 + rng() * (ARENA_W - 300);
        const y = 140 + rng() * (ARENA_H - 280);
        if (Math.hypot(x - ARENA_W / 2, y - ARENA_H / 2) < 165) continue;
        if (this.obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < 150)) continue;
        this.obstacles.push({ x, y, r: biome.id === 'infinity' ? 30 : 25 });
        placed = true;
        break;
      }
      if (!placed) continue;
    }

    // Magma vents for Solar Core
    this.vents = [];
    if (biome.id === 'solar') {
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + 0.45;
        this.vents.push({
          x: ARENA_W / 2 + Math.cos(angle) * 240,
          y: ARENA_H / 2 + Math.sin(angle) * 165,
          state: 'idle',
          timer: 1.5 + rng() * 3.0,
        });
      }
    }

    // Ambient motes
    this.ambient = [];
    for (let i = 0; i < 34; i++) {
      this.ambient.push({
        x: Math.random() * ARENA_W,
        y: Math.random() * ARENA_H,
        vx: (Math.random() - 0.5) * 18,
        vy: biome.id === 'solar' ? -18 - Math.random() * 20 : 12 + Math.random() * 16,
        size: 2 + Math.floor(Math.random() * 2),
        alpha: 0.25 + Math.random() * 0.4,
      });
    }

    // Reposition players cleanly on zone transition
    if (zoneNum > 1) {
      const lx = this.config.isHost ? ARENA_W / 2 - 58 : ARENA_W / 2 + 58;
      this.local.x = lx;
      this.local.y = ARENA_H / 2 + 60;
      this.local.invulnTimer = Math.max(this.local.invulnTimer, 1.0);
      if (!this.local.alive) {
        this.local.alive = true;
        this.local.hp = Math.round(this.local.maxHp * 0.45);
        this.local.reviveProgress = 0;
        this.spawnFloatingText(this.local.x, this.local.y - 28, 'ZONE REVIVE!', '#6ee7b7', 1.2);
      }
      if (this.config.isHost && !this.partner.alive) {
        const revHp = Math.round(this.partner.maxHp * 0.45);
        this.partner.alive = true;
        this.partner.hp = revHp;
        this.partner.reviveProgress = 0;
        this.session.sendCoopRevive({
          eventId: createEventId('rev'),
          matchId: this.config.matchId,
          targetId: this.partner.userId,
          hp: revHp,
        });
      }
    }

    if (showBanner || zoneNum === 1) {
      const bossDef = getBossDefForZone(zoneNum);
      this.zoneBanner = {
        title: bossDef ? `BOSS ZONE ${zoneNum}` : `ZONE ${zoneNum}`,
        subtitle: bossDef ? `${bossDef.form1.name} · ${biome.name}` : biome.name,
        accent: bossDef ? 'crimson' : getBiomeBannerAccent(biome.id),
        id: this.bannerId++,
      };
      this.zoneBannerTimer = 2.6;
    }

    if (this.config.isHost) {
      this.spawnWave(1);
    }
  }

  private spawnWave(waveNum: number): void {
    this.wave = waveNum;
    if (!this.zoneClearPending) {
      this.wipeAlpha = 0;
      this.guestWipeAlpha = 0;
    }
    const bossDef = getBossDefForZone(this.zone);
    if (bossDef) {
      this.spawnBoss(bossDef.id);
      this.enemiesTotal = this.enemies.length;
      return;
    }

    const biome = getBiomeForZone(this.zone);
    const arch = ENEMY_ARCHETYPES[biome.id];
    const diffDef = getDuoDifficultyDef(this.config.difficulty);
    const zoneScale = Math.pow(1.16, Math.max(0, this.zone - 1));
    // Slight 2-player scaling so duo feels engaging
    const coopCount = Math.min(10, 4 + Math.floor(this.zone * 0.85) + (waveNum - 1));
    this.enemiesTotal = coopCount;

    for (let i = 0; i < coopCount; i++) {
      const angle = (i / coopCount) * Math.PI * 2 + Math.random() * 0.45;
      const dist = 280 + Math.random() * 170;
      const x = clamp(ARENA_W / 2 + Math.cos(angle) * dist, 70, ARENA_W - 70);
      const y = clamp(ARENA_H / 2 + Math.sin(angle) * dist, 70, ARENA_H - 70);

      const isElite = this.zone >= 2 && i === 0 && (waveNum === 3 || Math.random() < 0.35);
      const roll = Math.random();
      const role: Enemy['role'] =
        isElite && roll < 0.45 ? 'brute' : roll < 0.36 ? 'sniper' : roll < 0.62 ? 'brute' : 'chaser';

      const weaponType: Enemy['weaponType'] = isElite
        ? role === 'sniper'
          ? 'tri_cannon'
          : 'greatswords'
        : role === 'sniper'
          ? 'rifle'
          : role === 'brute'
            ? 'hammer_shield'
            : 'claws';

      const baseHp = arch.baseHp * zoneScale * (isElite ? 1.85 : role === 'brute' ? 1.3 : 1) * 1.18;
      const baseSpeed = arch.baseSpeed * (role === 'brute' ? 0.86 : role === 'sniper' ? 0.92 : 1.06);
      const baseDmg = arch.baseDamage * (1 + (this.zone - 1) * 0.08) * (isElite ? 1.25 : 1);
      const scaled = scaleDuoEnemyStats(baseHp, baseSpeed, baseDmg, this.config.difficulty);

      this.enemies.push({
        id: this.nextEntityId++,
        biomeId: biome.id,
        x,
        y,
        renderX: x,
        renderY: y,
        vx: 0,
        vy: 0,
        knockVx: 0,
        knockVy: 0,
        radius: arch.radius + (isElite ? 5 : role === 'brute' ? 3 : 0),
        hp: scaled.hp,
        maxHp: scaled.hp,
        speed: scaled.speed,
        damage: scaled.damage,
        drop: Math.max(2, Math.round(arch.baseDrop * (1 + (this.zone - 1) * 0.28) * (isElite ? 2.2 : 1))),
        isElite,
        role,
        weaponType,
        state: 'chase',
        stateTimer: 0,
        attackCooldown: 0.9 + Math.random() * 1.4,
        telegraphDuration: role === 'brute' ? 0.72 : 0.56,
        aimAngle: 0,
        shieldAngle: 0,
        weaponAngle: 0,
        lungeDirX: 1,
        lungeDirY: 0,
        slamRadius: role === 'brute' ? 86 : 64,
        stunTimer: 0,
        hitFlash: 0,
        hitDirX: 0,
        hitDirY: 0,
        squashX: 0.7,
        squashY: 1.3,
        animOffset: Math.random() * Math.PI * 2,
        isBoss: false,
        bossId: null,
        bossForm: 1,
        bossTransforming: false,
        bossTransformTimer: 0,
        bossPattern: 'none',
        bossPatternCooldown: 0,
        bossPatternStep: 0,
        bossPatternTimer: 0,
        bossGhostHp: scaled.hp,
        bossTeleportTarget: null,
        bossMinionsSpawned: false,
        towerHp: role === 'sniper' ? Math.round(scaled.hp * 0.9) : 0,
        towerMaxHp: role === 'sniper' ? Math.round(scaled.hp * 0.9) : 0,
        towerCollapsed: role !== 'sniper',
        towerShake: 0,
        towerDropOffset: role === 'sniper' ? 34 : 0,
      });
      this.spawnBurst(x, y, biome.accentColor, 6, 90);
    }

    // Small difficulty telegraph on wave 1 banner only
    if (waveNum === 1 && diffDef.extraProjectiles) {
      this.spawnFloatingText(ARENA_W / 2, ARENA_H / 2 - 90, `${diffDef.title.toUpperCase()} MODE`, diffDef.accentHex, 1.15);
    }
  }

  private spawnBoss(bossId: BossId): void {
    const def = getBossDefForZone(this.zone);
    if (!def) return;
    const diffDef = getDuoDifficultyDef(this.config.difficulty);
    const zoneScale = Math.pow(1.18, Math.max(0, this.zone - 1));
    // 2-player co-op baseline HP (1.25x solo) multiplied by Duo Difficulty
    const scaled = scaleDuoEnemyStats(
      def.form1BaseHp * zoneScale * 1.25,
      def.form1Speed,
      def.form1Damage,
      this.config.difficulty
    );

    const boss: Enemy = {
      id: this.nextEntityId++,
      biomeId: def.biomeId,
      x: ARENA_W / 2,
      y: 190,
      renderX: ARENA_W / 2,
      renderY: 190,
      vx: 0,
      vy: 0,
      knockVx: 0,
      knockVy: 0,
      radius: def.radius,
      hp: scaled.hp,
      maxHp: scaled.hp,
      speed: scaled.speed,
      damage: scaled.damage,
      drop: Math.round(def.basePayout * (1 + Math.max(0, this.zone - 3) * 0.14)),
      isElite: true,
      role: 'brute',
      weaponType: 'greatswords',
      state: 'chase',
      stateTimer: 0,
      attackCooldown: 1.4 * diffDef.bossCooldownMult,
      telegraphDuration: 0.72,
      aimAngle: Math.PI / 2,
      shieldAngle: Math.PI / 2,
      weaponAngle: Math.PI / 2,
      lungeDirX: 0,
      lungeDirY: 1,
      slamRadius: 118,
      stunTimer: 0,
      hitFlash: 0,
      hitDirX: 0,
      hitDirY: 0,
      squashX: 0.68,
      squashY: 1.35,
      animOffset: 0,
      isBoss: true,
      bossId,
      bossForm: 1,
      bossTransforming: false,
      bossTransformTimer: 0,
      bossPattern: 'none',
      bossPatternCooldown: 2.2 * diffDef.bossCooldownMult,
      bossPatternStep: 0,
      bossPatternTimer: 0,
      bossGhostHp: scaled.hp,
      bossTeleportTarget: null,
      bossMinionsSpawned: false,
      towerHp: 0,
      towerMaxHp: 0,
      towerCollapsed: true,
      towerShake: 0,
      towerDropOffset: 0,
    };
    this.enemies.push(boss);
    this.spawnBurst(boss.x, boss.y, def.form1.accentHex, 20, 220);
    sound.playBossTransformBurst();
  }

  private spawnBossMinions(boss: Enemy): void {
    if (!boss.bossId || boss.bossMinionsSpawned) return;
    boss.bossMinionsSpawned = true;
    const specs = getBossMinionSpecs(boss.bossId);
    specs.forEach((spec, idx) => {
      const arch = ENEMY_ARCHETYPES[spec.biomeId];
      const ang = (idx / specs.length) * Math.PI * 2 + 0.4;
      const x = clamp(boss.x + Math.cos(ang) * 140, 80, ARENA_W - 80);
      const y = clamp(boss.y + Math.sin(ang) * 140, 80, ARENA_H - 80);
      const zoneScale = Math.pow(1.15, Math.max(0, this.zone - 1));
      const scaled = scaleDuoEnemyStats(
        arch.baseHp * zoneScale * (spec.isElite ? 1.55 : 1.0),
        arch.baseSpeed,
        arch.baseDamage * (1 + (this.zone - 1) * 0.06),
        this.config.difficulty
      );
      this.enemies.push({
        id: this.nextEntityId++,
        biomeId: spec.biomeId,
        x,
        y,
        renderX: x,
        renderY: y,
        vx: 0,
        vy: 0,
        knockVx: 0,
        knockVy: 0,
        radius: arch.radius + (spec.isElite ? 4 : 0),
        hp: scaled.hp,
        maxHp: scaled.hp,
        speed: scaled.speed,
        damage: scaled.damage,
        drop: Math.max(3, Math.round(arch.baseDrop * 1.3)),
        isElite: spec.isElite,
        role: spec.role,
        weaponType: spec.role === 'sniper' ? 'rifle' : spec.role === 'brute' ? 'hammer_shield' : 'claws',
        state: 'chase',
        stateTimer: 0,
        attackCooldown: 1.0 + Math.random() * 1.1,
        telegraphDuration: 0.6,
        aimAngle: 0,
        shieldAngle: 0,
        weaponAngle: 0,
        lungeDirX: 1,
        lungeDirY: 0,
        slamRadius: 72,
        stunTimer: 0,
        hitFlash: 0,
        hitDirX: 0,
        hitDirY: 0,
        squashX: 0.72,
        squashY: 1.28,
        animOffset: idx,
        isBoss: false,
        bossId: null,
        bossForm: 1,
        bossTransforming: false,
        bossTransformTimer: 0,
        bossPattern: 'none',
        bossPatternCooldown: 0,
        bossPatternStep: 0,
        bossPatternTimer: 0,
        bossGhostHp: scaled.hp,
        bossTeleportTarget: null,
        bossMinionsSpawned: false,
        towerHp: spec.role === 'sniper' ? Math.round(scaled.hp * 0.9) : 0,
        towerMaxHp: spec.role === 'sniper' ? Math.round(scaled.hp * 0.9) : 0,
        towerCollapsed: spec.role !== 'sniper',
        towerShake: 0,
        towerDropOffset: spec.role === 'sniper' ? 34 : 0,
      });
      this.spawnBurst(x, y, getBiomeForZone(this.zone).accentColor, 10, 140);
    });
  }

  // =============== MAIN UPDATE ===============

  private update(dt: number): void {
    this.clock += dt;

    if (this.matchEnded) {
      this.updateFx(dt);
      return;
    }

    const countdownActive = Date.now() < this.matchStartTime;
    if (!countdownActive) {
      this.runTime += dt;
    }

    // Slow-mo scaling during boss defeat burst
    let worldDt = dt;
    if (this.bossDefeatSlowMoTimer > 0) {
      this.bossDefeatSlowMoTimer = Math.max(0, this.bossDefeatSlowMoTimer - dt);
      worldDt = dt * 0.28;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.updateCamera(dt);
      this.updateFx(dt * 0.4);
      this.hudEmitTimer -= dt;
      if (this.hudEmitTimer <= 0) {
        this.emitHud();
        this.hudEmitTimer = 0.06;
      }
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer = Math.max(0, this.zoneBannerTimer - dt);
      if (this.zoneBannerTimer <= 0) this.zoneBanner = null;
    }
    if (this.bossDefeatBannerTimer > 0) {
      this.bossDefeatBannerTimer = Math.max(0, this.bossDefeatBannerTimer - dt);
      if (this.bossDefeatBannerTimer <= 0) this.bossDefeatBanner = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.overchargeTimer > 0) {
      this.overchargeTimer = Math.max(0, this.overchargeTimer - dt);
    }

    // Update ambient motes
    for (const m of this.ambient) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < 0) m.x += ARENA_W;
      if (m.x > ARENA_W) m.x -= ARENA_W;
      if (m.y < 0) m.y += ARENA_H;
      if (m.y > ARENA_H) m.y -= ARENA_H;
    }

    if (!countdownActive) {
      this.updateLocalPlayer(dt);
      this.updatePartnerInterpolation(dt);
      this.updateReviveMechanic(dt);

      if (this.config.isHost) {
        this.updateHostSimulation(worldDt);
      } else {
        this.updateGuestSimulation(worldDt);
      }
    }

    this.updateCamera(dt);
    this.updateFx(dt);

    // Throttled local player state (~16.6Hz moving/changing, 260ms idle heartbeat)
    this.stateSendTimer -= dt;
    this.timeSinceLastStateSend += dt;
    if (this.stateSendTimer <= 0) {
      this.stateSendTimer = 0.06;
      const sig = `${Math.round(this.local.x)}|${Math.round(this.local.y)}|${this.local.facing}|${this.local.moving ? 1 : 0}|${this.local.dashing ? 1 : 0}|${this.local.attackTimer > 0 ? 1 : 0}|${Math.round(this.local.hp)}|${this.local.alive ? 1 : 0}|${Math.round(this.local.reviveProgress * 20)}`;
      if (sig !== this.lastStateSignature || this.timeSinceLastStateSend >= 0.26) {
        this.lastStateSignature = sig;
        this.timeSinceLastStateSend = 0;
        this.session.sendPlayerState({
          userId: this.local.userId,
          username: this.local.username,
          skinId: this.local.skinId,
          weaponId: this.local.weaponId,
          weaponEvolved: this.local.weaponEvolved,
          matchId: this.config.matchId,
          x: Math.round(this.local.x * 10) / 10,
          y: Math.round(this.local.y * 10) / 10,
          vx: Math.round(this.local.vx),
          vy: Math.round(this.local.vy),
          facing: this.local.facing,
          aimAngle: Math.round(this.local.aimAngle * 100) / 100,
          moving: this.local.moving,
          dashing: this.local.dashing,
          attacking: this.local.attackTimer > 0,
          comboStep: this.local.comboStep,
          hp: Math.round(this.local.hp),
          maxHp: Math.round(this.local.maxHp),
          shieldHp: 0,
          maxShieldHp: 0,
          alive: this.local.alive,
          zone: this.zone,
          enemiesDefeated: this.local.enemiesDefeated,
          survivalTime: this.runTime,
          perk: null,
          reviveProgress: Math.round(this.local.reviveProgress * 100) / 100,
          ts: Date.now(),
        });
      }
    }

    // Host broadcasts compact world snapshots at 15Hz
    if (this.config.isHost) {
      this.worldSendTimer -= dt;
      if (this.worldSendTimer <= 0) {
        this.worldSendTimer = 0.066;
        this.broadcastWorldSync();
      }
    }

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.06;
      this.emitHud();
    }
  }

  private updateLocalPlayer(dt: number): void {
    const p = this.local;
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.comboResetTimer = Math.max(0, p.comboResetTimer - dt);
    if (p.comboResetTimer <= 0) p.comboStep = 0;

    // Squash & stretch recovery spring
    const sqS = expSmoothFactor(16, dt);
    p.squashX += (1 - p.squashX) * sqS;
    p.squashY += (1 - p.squashY) * sqS;

    if (!p.alive) {
      p.vx = 0;
      p.vy = 0;
      p.moving = false;
      p.dashing = false;
      return;
    }

    let ix = this.joyX;
    let iy = this.joyY;
    if (Math.hypot(ix, iy) < 0.1) {
      ix = 0;
      iy = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    }
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    if (p.dashing) {
      p.dashTimer -= dt;
      const dashSpd = 760 * this.localDashSpeedMult;
      p.vx = p.dashDirX * dashSpd;
      p.vy = p.dashDirY * dashSpd;
      p.afterimageTimer -= dt;
      if (p.afterimageTimer <= 0) {
        p.afterimageTimer = 0.025;
        this.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          life: 0.24,
          maxLife: 0.24,
          color: getSkinById(p.skinId).bladeEdge,
          skinId: p.skinId,
        });
      }
      if (p.dashTimer <= 0) {
        p.dashing = false;
        p.squashX = 0.85;
        p.squashY = 1.18;
      }
    } else {
      const spd = this.localMoveSpeed * (this.overchargeTimer > 0 ? 1.25 : 1);
      const targetVx = ix * spd;
      const targetVy = iy * spd;
      const accel = expSmoothFactor(len > 0.08 ? 18 : 14, dt);
      p.vx += (targetVx - p.vx) * accel;
      p.vy += (targetVy - p.vy) * accel;
      p.moving = Math.hypot(p.vx, p.vy) > 25;
      if (p.moving) {
        p.walkCycle += dt * 11;
        // Subtle hop squash while running
        const bobSq = Math.sin(p.walkCycle * 2) * 0.05;
        p.squashX += (1 + bobSq - p.squashX) * expSmoothFactor(10, dt);
        p.squashY += (1 - bobSq - p.squashY) * expSmoothFactor(10, dt);
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    this.constrainToArena(p, 18);

    // Aim toward nearest enemy if attacking/idle, else pointer or move dir
    const nearest = this.findNearestEnemy(p.x, p.y, 440);
    if (nearest) {
      p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
    } else if (this.pointerAimAngle !== null) {
      p.aimAngle = this.pointerAimAngle;
    } else if (Math.hypot(ix, iy) > 0.15) {
      p.aimAngle = Math.atan2(iy, ix);
    }
    p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;

    if (this.attackHeld && p.attackCooldown <= 0 && !p.dashing) {
      this.performLocalAttack();
    }
  }

  private performLocalAttack(): void {
    const p = this.local;
    const weapon = getWeaponById(p.weaponId);
    const skin = getSkinById(p.skinId);
    const evolved = this.localWeaponEvolved;
    const evoDef = WEAPON_EVOLUTIONS[p.weaponId];
    const overchargeMult = this.overchargeTimer > 0 ? 1.5 : 1;

    const isCrit = Math.random() < this.localCritChance;
    const critMult = isCrit ? 1.8 : 1;
    const comboStep = p.comboStep;
    p.comboStep = (p.comboStep + 1) % 3;
    p.comboResetTimer = 0.72;

    if (p.weaponId === 'twin_daggers') {
      p.attackCooldown = evolved ? 0.144 : 0.18;
      p.attackTimer = 0.13;
      p.squashX = 1.28;
      p.squashY = 0.78;
      // Crisp dash-step forward
      p.x += Math.cos(p.aimAngle) * 14;
      p.y += Math.sin(p.aimAngle) * 14;
      this.constrainToArena(p, 18);
      const dmg = Math.round(this.localDamage * 0.78 * overchargeMult * critMult);
      this.executeMeleeArc(
        p.aimAngle,
        evolved ? 1.78 : 1.55,
        evolved ? 84 : 76,
        dmg,
        isCrit,
        120,
        evolved ? evoDef.edgeColor : weapon.edgeColor,
        evolved ? evoDef.coreColor : weapon.coreColor,
        comboStep,
        false
      );
      if (evolved) {
        this.daggerSlashCount++;
        if (this.daggerSlashCount % 5 === 0) {
          const speed = 780;
          const sx = p.x + Math.cos(p.aimAngle) * 20;
          const sy = p.y + Math.sin(p.aimAngle) * 20;
          const cloneDmg = Math.round(dmg * 1.45);
          if (this.config.isHost) {
            this.projectiles.push({
              id: this.nextEntityId++,
              x: sx,
              y: sy,
              vx: Math.cos(p.aimAngle) * speed,
              vy: Math.sin(p.aimAngle) * speed,
              radius: 10,
              damage: cloneDmg,
              life: 0.65,
              fromPlayer: true,
              ownerId: p.userId,
              color: evoDef.auraColor,
              coreColor: '#ffffff',
              pierce: 99,
              hitIds: new Set(),
            });
          } else {
            this.session.sendCoopProjectileSpawn({
              eventId: createEventId('proj'),
              matchId: this.config.matchId,
              fromId: p.userId,
              x: sx,
              y: sy,
              vx: Math.cos(p.aimAngle) * speed,
              vy: Math.sin(p.aimAngle) * speed,
              radius: 10,
              damage: cloneDmg,
              life: 0.65,
              color: evoDef.auraColor,
              coreColor: '#ffffff',
              pierce: 99,
            });
          }
        }
      }
      sound.playDaggerSlash(comboStep);
    } else if (p.weaponId === 'scatter_blaster') {
      p.attackCooldown = 0.36;
      p.attackTimer = 0.15;
      p.squashX = 0.82;
      p.squashY = 1.22;
      // Recoil micro-step
      p.x -= Math.cos(p.aimAngle) * 5;
      p.y -= Math.sin(p.aimAngle) * 5;
      this.constrainToArena(p, 18);
      const dmg = Math.round(this.localDamage * 0.68 * overchargeMult * critMult);
      const spreads = evolved ? [-0.32, -0.16, 0, 0.16, 0.32] : [-0.2, 0, 0.2];
      const pColor = evolved ? evoDef.edgeColor : weapon.edgeColor;
      const pCore = evolved ? evoDef.coreColor : weapon.coreColor;
      for (const off of spreads) {
        const ang = p.aimAngle + off;
        const speed = evolved ? 680 : 640;
        const sx = p.x + Math.cos(ang) * 20;
        const sy = p.y + Math.sin(ang) * 20;
        if (this.config.isHost) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: sx,
            y: sy,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: evolved ? 7 : 6,
            damage: dmg,
            life: 0.62,
            fromPlayer: true,
            ownerId: p.userId,
            color: pColor,
            coreColor: pCore,
            pierce: 0,
            hitIds: new Set(),
          });
        } else {
          this.session.sendCoopProjectileSpawn({
            eventId: createEventId('proj'),
            matchId: this.config.matchId,
            fromId: p.userId,
            x: sx,
            y: sy,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: evolved ? 7 : 6,
            damage: dmg,
            life: 0.62,
            color: pColor,
            coreColor: pCore,
            pierce: 0,
          });
        }
      }
      this.session.sendSlash({
        id: createEventId('blst'),
        matchId: this.config.matchId,
        fromId: p.userId,
        weaponId: p.weaponId,
        weaponEvolved: evolved,
        x: p.x,
        y: p.y,
        angle: p.aimAngle,
        arc: 0.9,
        radius: 42,
        comboStep,
        damage: dmg,
        color: pColor,
        coreColor: pCore,
      });
      sound.playBlasterShot();
    } else if (p.weaponId === 'solar_hammer') {
      p.attackCooldown = 0.56;
      p.attackTimer = 0.24;
      p.squashX = 1.32;
      p.squashY = 0.72;
      const dmg = Math.round(this.localDamage * 1.65 * overchargeMult * critMult);
      const hRad = evolved ? 146 : 112;
      const hEdge = evolved ? evoDef.edgeColor : weapon.edgeColor;
      const hCore = evolved ? evoDef.coreColor : weapon.coreColor;
      this.executeMeleeArc(p.aimAngle, Math.PI * 2, hRad, dmg, isCrit, 250, hEdge, hCore, comboStep, true, 0.75);
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 18,
        maxRadius: evolved ? 180 : 138,
        speed: 480,
        thickness: evolved ? 16 : 14,
        color: hEdge,
        coreColor: hCore,
        damage: 0,
        fromPlayer: true,
        hitIds: new Set(),
      });
      if (evolved) {
        this.shockwaves.push({
          x: p.x,
          y: p.y,
          radius: 8,
          maxRadius: 215,
          speed: 330,
          thickness: 10,
          color: '#fb923c',
          coreColor: '#fef08a',
          damage: 0,
          fromPlayer: true,
          hitIds: new Set(),
        });
      }
      this.addShake(evolved ? 9 : 7, 0.16);
      sound.playHammerSlam();
    } else if (p.weaponId === 'soulreaper_scythe') {
      p.attackCooldown = 0.32;
      p.attackTimer = 0.2;
      p.squashX = 1.26;
      p.squashY = 0.8;
      const dmg = Math.round(this.localDamage * 1.42 * overchargeMult * critMult);
      this.executeMeleeArc(
        p.aimAngle,
        evolved ? 2.85 : 2.55,
        evolved ? 128 : 114,
        dmg,
        isCrit,
        190,
        evolved ? evoDef.edgeColor : '#10b981',
        evolved ? evoDef.coreColor : '#a7f3d0',
        2,
        false
      );
      const shouldHeal = evolved ? comboStep % 2 === 1 : comboStep === 2;
      const healAmt = evolved ? 8 : 5;
      if (shouldHeal) {
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        this.spawnBurst(p.x, p.y, '#34d399', 8, 120);
        this.floatingTexts.push({
          x: p.x,
          y: p.y - 24,
          vx: 0,
          vy: -48,
          text: `+${healAmt} HP`,
          color: '#6ee7b7',
          life: 0.7,
          maxLife: 0.7,
          scale: 0.95,
        });
      }
      sound.playSlash(2);
    } else if (p.weaponId === 'nova_starblade') {
      p.attackCooldown = 0.28;
      p.attackTimer = 0.18;
      p.squashX = 1.25;
      p.squashY = 0.8;
      const dmg = Math.round(this.localDamage * 1.52 * overchargeMult * critMult);
      this.executeMeleeArc(
        p.aimAngle,
        evolved ? 2.45 : 2.2,
        evolved ? 122 : 110,
        dmg,
        isCrit,
        195,
        evolved ? evoDef.edgeColor : '#facc15',
        '#ffffff',
        comboStep,
        false
      );
      // Piercing golden crescent waves (triple wave when evolved!)
      const waveOffsets = evolved ? [-0.26, 0, 0.26] : [0];
      const speed = 580;
      for (const off of waveOffsets) {
        const ang = p.aimAngle + off;
        const sx = p.x + Math.cos(ang) * 26;
        const sy = p.y + Math.sin(ang) * 26;
        const waveDmg = Math.round(dmg * 0.78);
        if (this.config.isHost) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: sx,
            y: sy,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: 18,
            damage: waveDmg,
            life: 0.65,
            fromPlayer: true,
            ownerId: p.userId,
            color: '#facc15',
            coreColor: '#ffffff',
            pierce: 99,
            hitIds: new Set(),
          });
        } else {
          this.session.sendCoopProjectileSpawn({
            eventId: createEventId('proj'),
            matchId: this.config.matchId,
            fromId: p.userId,
            x: sx,
            y: sy,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: 18,
            damage: waveDmg,
            life: 0.65,
            color: '#facc15',
            coreColor: '#ffffff',
            pierce: 99,
          });
        }
      }
      sound.playSlash(2);
    } else if (p.weaponId === 'singularity_rail') {
      p.attackCooldown = 0.48;
      p.attackTimer = 0.22;
      p.squashX = 0.8;
      p.squashY = 1.24;
      const dmg = Math.round(this.localDamage * 2.1 * overchargeMult * critMult);
      const beamLen = 720;
      const x1 = p.x + Math.cos(p.aimAngle) * 24;
      const y1 = p.y + Math.sin(p.aimAngle) * 24;
      const x2 = x1 + Math.cos(p.aimAngle) * beamLen;
      const y2 = y1 + Math.sin(p.aimAngle) * beamLen;
      const speed = 1050;
      const rRad = evolved ? 22 : 16;
      const rColor = evolved ? evoDef.auraColor : '#e879f9';
      if (this.config.isHost) {
        this.projectiles.push({
          id: this.nextEntityId++,
          x: x1,
          y: y1,
          vx: Math.cos(p.aimAngle) * speed,
          vy: Math.sin(p.aimAngle) * speed,
          radius: rRad,
          damage: dmg,
          life: 0.72,
          fromPlayer: true,
          ownerId: p.userId,
          color: rColor,
          coreColor: '#ffffff',
          pierce: 99,
          hitIds: new Set(),
        });
        // Gently pull nearby grounded non-boss enemies toward the beam line
        const pullRadius = evolved ? 155 : 110;
        const pullStrength = evolved ? 0.24 : 0.14;
        for (const e of this.enemies) {
          if (e.isBoss || (e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0)) continue;
          const distToRay = Math.abs(
            (y2 - y1) * e.x - (x2 - x1) * e.y + x2 * y1 - y2 * x1
          ) / beamLen;
          if (distToRay < pullRadius) {
            e.x += (x1 + Math.cos(p.aimAngle) * 220 - e.x) * pullStrength;
            e.y += (y1 + Math.sin(p.aimAngle) * 220 - e.y) * pullStrength;
          }
        }
      } else {
        this.session.sendCoopProjectileSpawn({
          eventId: createEventId('proj'),
          matchId: this.config.matchId,
          fromId: p.userId,
          x: x1,
          y: y1,
          vx: Math.cos(p.aimAngle) * speed,
          vy: Math.sin(p.aimAngle) * speed,
          radius: rRad,
          damage: dmg,
          life: 0.72,
          color: rColor,
          coreColor: '#ffffff',
          pierce: 99,
        });
      }
      this.shockwaves.push({
        x: x1 + Math.cos(p.aimAngle) * 220,
        y: y1 + Math.sin(p.aimAngle) * 220,
        radius: evolved ? 92 : 68,
        maxRadius: 12,
        speed: -120,
        thickness: evolved ? 11 : 8,
        color: evolved ? '#67e8f9' : '#a855f7',
        coreColor: evolved ? '#f0abfc' : '#38bdf8',
        damage: 0,
        fromPlayer: true,
        hitIds: new Set(),
      });
      this.addShake(evolved ? 8 : 6, 0.14);
      sound.playBossSolarBeam();
    } else {
      // Cryo Plasma Blade
      p.attackCooldown = comboStep === 2 ? 0.34 : 0.26;
      p.attackTimer = 0.16;
      p.squashX = 1.24;
      p.squashY = 0.8;
      const isFinisher = comboStep === 2;
      const dmg = Math.round(this.localDamage * (isFinisher ? 1.35 : 1.0) * overchargeMult * critMult);
      this.executeMeleeArc(
        p.aimAngle,
        isFinisher ? (evolved ? 2.55 : 2.2) : (evolved ? 2.1 : 1.75),
        isFinisher ? (evolved ? 122 : 104) : (evolved ? 104 : 88),
        dmg,
        isCrit,
        isFinisher ? 210 : 145,
        evolved ? evoDef.edgeColor : skin.bladeEdge,
        evolved ? evoDef.coreColor : skin.bladeCore,
        comboStep,
        false
      );
      sound.playSlash(comboStep);
    }
  }

  private executeMeleeArc(
    angle: number,
    arc: number,
    radius: number,
    damage: number,
    isCrit: boolean,
    knockback: number,
    color: string,
    coreColor: string,
    comboStep: number,
    isShockwave: boolean,
    stunDuration = 0
  ): void {
    const p = this.local;
    const slashId = createEventId('sl');
    this.slashes.push({
      id: slashId,
      x: p.x,
      y: p.y,
      angle,
      arc,
      radius,
      life: isShockwave ? 0.24 : 0.16,
      maxLife: isShockwave ? 0.24 : 0.16,
      comboStep,
      color,
      coreColor,
      isShockwave,
    });
    this.session.sendSlash({
      id: slashId,
      matchId: this.config.matchId,
      fromId: p.userId,
      weaponId: p.weaponId,
      weaponEvolved: p.weaponEvolved,
      x: p.x,
      y: p.y,
      angle,
      arc,
      radius,
      comboStep,
      damage,
      color,
      coreColor,
      isShockwave,
    });

    let hitAny = false;
    for (const e of [...this.enemies]) {
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist > radius + e.radius) continue;
      const toE = Math.atan2(e.y - p.y, e.x - p.x);
      if (arc < Math.PI * 1.9 && angleDiff(toE, angle) > arc * 0.56) continue;
      hitAny = true;
      if (this.config.isHost) {
        this.damageEnemy(e, damage, toE, isCrit, knockback, p.userId, stunDuration);
      } else {
        // Immediate local visual feedback + authoritative damage claim to host
        e.hitFlash = 0.12;
        e.hitDirX = Math.cos(toE);
        e.hitDirY = Math.sin(toE);
        e.squashX = 1.25;
        e.squashY = 0.78;
        this.session.sendCoopEnemyDamage({
          eventId: createEventId('dmg'),
          matchId: this.config.matchId,
          fromId: p.userId,
          enemyId: e.id,
          damage,
          hitAngle: toE,
          isCrit,
          knockback,
          stunDuration,
        });
        // Guest awards local buffered mastery XP on hits
        if (this.config.onMasteryXpGain) {
          this.masteryDamageXpBuffer += damage * 0.05;
          if (this.masteryDamageXpBuffer >= 2) {
            const whole = Math.floor(this.masteryDamageXpBuffer);
            this.masteryDamageXpBuffer -= whole;
            this.config.onMasteryXpGain(this.local.weaponId, whole);
          }
        }
      }
    }
    if (hitAny) {
      this.hitStopTimer = Math.max(this.hitStopTimer, isCrit || isShockwave ? 0.045 : 0.025);
      this.addShake(isCrit || isShockwave ? 6.5 : 3.2, 0.11);
      sound.playHit(isCrit);
    }
  }

  private updatePartnerInterpolation(dt: number): void {
    const pt = this.partner;
    const s = expSmoothFactor(15, dt);
    pt.x += (pt.targetX - pt.x) * s;
    pt.y += (pt.targetY - pt.y) * s;
    pt.attackTimer = Math.max(0, pt.attackTimer - dt);
    pt.hitFlash = Math.max(0, pt.hitFlash - dt);
    const sqS = expSmoothFactor(16, dt);
    pt.squashX += (1 - pt.squashX) * sqS;
    pt.squashY += (1 - pt.squashY) * sqS;
    if (pt.moving && pt.alive) {
      pt.walkCycle += dt * 11;
    }
    if (pt.dashing && pt.alive) {
      pt.afterimageTimer -= dt;
      if (pt.afterimageTimer <= 0) {
        pt.afterimageTimer = 0.032;
        this.afterimages.push({
          x: pt.x,
          y: pt.y,
          facing: pt.facing,
          life: 0.22,
          maxLife: 0.22,
          color: getSkinById(pt.skinId).bladeEdge,
          skinId: pt.skinId,
        });
      }
    }
  }

  private updateReviveMechanic(dt: number): void {
    if (!this.partnerHasSeenState) return;
    if (this.local.alive && !this.partner.alive) {
      const dist = Math.hypot(this.local.x - this.partner.x, this.local.y - this.partner.y);
      if (dist <= REVIVE_RANGE) {
        this.partner.reviveProgress = Math.min(1, this.partner.reviveProgress + dt / REVIVE_DURATION);
        if (this.partner.reviveProgress >= 1) {
          const revHp = Math.round(this.partner.maxHp * 0.5);
          this.partner.alive = true;
          this.partner.hp = revHp;
          this.partner.reviveProgress = 0;
          this.spawnBurst(this.partner.x, this.partner.y, '#34d399', 18, 190);
          this.spawnFloatingText(this.partner.x, this.partner.y - 26, 'REVIVED!', '#6ee7b7', 1.25);
          sound.playHeal();
          this.session.sendCoopRevive({
            eventId: createEventId('rev'),
            matchId: this.config.matchId,
            targetId: this.partner.userId,
            hp: revHp,
          });
        }
      } else {
        this.partner.reviveProgress = Math.max(0, this.partner.reviveProgress - dt * 0.5);
      }
    } else if (this.partner.alive) {
      this.partner.reviveProgress = 0;
    }
  }

  // =============== HOST AUTHORITATIVE SIMULATION ===============

  private updateHostSimulation(dt: number): void {
    // Check total team wipe
    if (!this.local.alive && (!this.partnerHasSeenState || !this.partner.alive)) {
      this.finishRun(`Both Rangers fell in Zone ${this.zone}`);
      return;
    }

    // Zone transition wipe
    if (this.zoneClearPending) {
      this.wipeTimer += dt;
      if (this.wipeTimer < 0.45) {
        this.wipeAlpha = Math.min(1, this.wipeTimer / 0.45);
      } else if (!this.wipeTransitioned) {
        this.wipeTransitioned = true;
        this.wipeAlpha = 1;
        this.setupZone(this.zone + 1, true, true);
        this.broadcastWorldSync();
      } else if (this.wipeTimer < 0.9) {
        this.wipeAlpha = Math.max(0, 1 - (this.wipeTimer - 0.45) / 0.45);
      } else {
        this.wipeAlpha = 0;
        this.wipeTimer = 0;
        this.wipeTransitioned = false;
        this.zoneClearPending = false;
        this.broadcastWorldSync();
      }
      return;
    }

    // Update magma vents
    for (const v of this.vents) {
      v.timer -= dt;
      if (v.state === 'idle' && v.timer <= 0) {
        v.state = 'warn';
        v.timer = 1.1;
      } else if (v.state === 'warn' && v.timer <= 0) {
        v.state = 'erupt';
        v.timer = 0.55;
        this.spawnBurst(v.x, v.y, '#fb923c', 10, 120);
        if (this.local.alive && Math.hypot(this.local.x - v.x, this.local.y - v.y) < 48) {
          this.damageLocalPlayer(Math.round(14 * getDuoDifficultyDef(this.config.difficulty).damageMult), v.x, v.y);
        }
      } else if (v.state === 'erupt' && v.timer <= 0) {
        v.state = 'idle';
        v.timer = 3.2 + Math.random() * 2.4;
      }
    }

    this.updateEnemies(dt);
    this.updateProjectilesHost(dt);
    this.updateShockwavesHost(dt);
    this.updateBeamsHost(dt);
    this.updatePickupsHost(dt);

    // Wave / Zone completion check
    if (this.enemies.length === 0 && !this.zoneClearPending) {
      if (this.wave < this.totalWaves) {
        this.spawnWave(this.wave + 1);
        this.broadcastWorldSync();
      } else {
        // Zone cleared!
        const bonus = Math.round((22 + this.zone * 12) * this.localCryogonMult);
        this.rawShardsEarned += bonus;
        this.spawnFloatingText(this.local.x, this.local.y - 34, `+${bonus} ZONE BONUS`, '#fde047', 1.25);
        sound.playZoneClear();
        this.zoneClearPending = true;
        this.wipeTimer = 0;
        this.wipeTransitioned = false;
      }
    }
  }

  private updateGuestSimulation(dt: number): void {
    // Smooth enemy interpolation
    const es = expSmoothFactor(15, dt);
    for (const e of this.enemies) {
      e.renderX += (e.x - e.renderX) * es;
      e.renderY += (e.y - e.renderY) * es;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.towerShake = Math.max(0, e.towerShake - dt);
      if (e.towerCollapsed && e.towerDropOffset > 0) {
        e.towerDropOffset = Math.max(0, e.towerDropOffset - dt * 210);
      }
      const sqS = expSmoothFactor(14, dt);
      e.squashX += (1 - e.squashX) * sqS;
      e.squashY += (1 - e.squashY) * sqS;
    }

    // Smooth 60fps projectile extrapolation between 15Hz host snapshots
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;
      if (
        proj.life <= 0 ||
        proj.x < -40 ||
        proj.x > ARENA_W + 40 ||
        proj.y < -40 ||
        proj.y > ARENA_H + 40
      ) {
        this.projectiles.splice(i, 1);
      }
    }

    // Check enemy projectile collision against local guest player (client-side responsive dodging)
    if (this.local.alive && this.local.invulnTimer <= 0 && !this.local.dashing) {
      const diffDef = getDuoDifficultyDef(this.config.difficulty);
      for (const proj of this.projectiles) {
        if (proj.fromPlayer) continue;
        if (Math.hypot(proj.x - this.local.x, proj.y - this.local.y) < proj.radius + 14) {
          this.damageLocalPlayer(Math.round(14 * (1 + (this.zone - 1) * 0.08) * diffDef.damageMult), proj.x, proj.y);
          break;
        }
      }
      // Enemy contact damage on guest
      for (const e of this.enemies) {
        if (e.bossTransforming || e.stunTimer > 0) continue;
        if (e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0) continue;
        if (Math.hypot(e.x - this.local.x, e.y - this.local.y) < e.radius + 13) {
          this.damageLocalPlayer(Math.round(14 * (1 + (this.zone - 1) * 0.08) * diffDef.damageMult), e.x, e.y);
          break;
        }
      }
      // Magma vents on guest
      for (const v of this.vents) {
        if (v.state === 'erupt' && Math.hypot(this.local.x - v.x, this.local.y - v.y) < 46) {
          this.damageLocalPlayer(Math.round(14 * diffDef.damageMult), v.x, v.y);
          break;
        }
      }
    }

    // Guest beam hits
    if (this.local.alive && this.local.invulnTimer <= 0 && !this.local.dashing) {
      const diffDef = getDuoDifficultyDef(this.config.difficulty);
      for (const beam of this.beams) {
        const owner = this.enemies.find((e) => e.id === beam.bossEntityId);
        if (!owner) continue;
        const [a1, a2] = computeDualBeamAngles(beam.startAngle, beam.elapsed, beam.duration, beam.sweepRad);
        const d1 = pointToSegmentDistance(
          this.local.x,
          this.local.y,
          owner.x,
          owner.y,
          owner.x + Math.cos(a1) * beam.length,
          owner.y + Math.sin(a1) * beam.length
        );
        const d2 = pointToSegmentDistance(
          this.local.x,
          this.local.y,
          owner.x,
          owner.y,
          owner.x + Math.cos(a2) * beam.length,
          owner.y + Math.sin(a2) * beam.length
        );
        if (d1 < beam.width * 0.55 + 12 || d2 < beam.width * 0.55 + 12) {
          this.damageLocalPlayer(Math.round(20 * diffDef.damageMult), owner.x, owner.y);
          break;
        }
      }
    }
  }

  private pickTargetForEnemy(e: Enemy): PlayerActor | null {
    const candidates: PlayerActor[] = [];
    if (this.local.alive) candidates.push(this.local);
    if (this.partnerHasSeenState && this.partner.alive) candidates.push(this.partner);
    if (candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0];
    const d0 = Math.hypot(candidates[0].x - e.x, candidates[0].y - e.y);
    const d1 = Math.hypot(candidates[1].x - e.x, candidates[1].y - e.y);
    return d0 <= d1 ? candidates[0] : candidates[1];
  }

  private updateEnemies(dt: number): void {
    const diffDef = getDuoDifficultyDef(this.config.difficulty);
    let activeBoss: Enemy | null = null;

    for (const e of [...this.enemies]) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.towerShake = Math.max(0, e.towerShake - dt);
      if (e.towerCollapsed && e.towerDropOffset > 0) {
        e.towerDropOffset = Math.max(0, e.towerDropOffset - dt * 210);
      }

      // Squash & stretch recovery
      const sqS = expSmoothFactor(14, dt);
      e.squashX += (1 - e.squashX) * sqS;
      e.squashY += (1 - e.squashY) * sqS;

      const perchedOnTower = !e.isBoss && e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0;
      // Knockback damping (perched snipers stay rooted on their watchtower)
      if (!perchedOnTower) {
        e.x += e.knockVx * dt;
        e.y += e.knockVy * dt;
      } else {
        e.knockVx = 0;
        e.knockVy = 0;
      }
      const kd = Math.exp(-10 * dt);
      e.knockVx *= kd;
      e.knockVy *= kd;

      if (e.isBoss && e.bossId) {
        activeBoss = e;
        e.bossGhostHp += (e.hp - e.bossGhostHp) * expSmoothFactor(4.5, dt);

        if (e.bossTransforming) {
          e.bossTransformTimer += dt;
          const progress = clamp(e.bossTransformTimer / BOSS_TRANSFORM_DURATION, 0, 1);
          const f2 = getBossFormSpec(e.bossId, 2);
          this.bossCutscene = {
            bossId: e.bossId,
            form2Name: f2.name,
            form2Title: f2.title,
            biomeName: BIOMES[e.biomeId].name,
            accentHex: f2.accentHex,
            accentSecondaryHex: f2.accentSecondaryHex,
            progress,
            id: this.bossCutsceneId,
          };
          if (e.bossTransformTimer >= BOSS_TRANSFORM_DURATION) {
            e.bossTransforming = false;
            e.bossForm = 2;
            const form2Hp = Math.round(e.maxHp * 1.4);
            e.maxHp = form2Hp;
            e.hp = form2Hp;
            e.bossGhostHp = form2Hp;
            e.speed *= 1.18;
            e.squashX = 1.45;
            e.squashY = 0.65;
            this.bossCutscene = null;
            this.addShake(11, 0.35);
            this.spawnBurst(e.x, e.y, f2.accentHex, 28, 280);
            sound.playBossTransformBurst();
            this.spawnBossMinions(e);
            this.broadcastWorldSync();
          }
          e.renderX = e.x;
          e.renderY = e.y;
          continue;
        }
      }

      if (e.stunTimer > 0) {
        this.constrainToArena(e, e.radius);
        e.renderX = e.x;
        e.renderY = e.y;
        continue;
      }

      const target = this.pickTargetForEnemy(e);
      if (!target) continue;
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const angle = Math.atan2(dy, dx);
      e.aimAngle = angle;
      e.weaponAngle = angle;
      e.shieldAngle = angle;

      if (e.isBoss && e.bossId) {
        this.updateBossAI(e, target, dist, angle, dt, diffDef.bossCooldownMult);
      } else {
        this.updateRegularEnemyAI(e, target, dist, angle, dt);
      }

      // Soft separation between enemies
      for (const other of this.enemies) {
        if (other.id <= e.id) continue;
        const ox = other.x - e.x;
        const oy = other.y - e.y;
        const od = Math.hypot(ox, oy) || 1;
        const minD = e.radius + other.radius + 6;
        if (od < minD) {
          const push = (minD - od) * 0.35;
          const nx = ox / od;
          const ny = oy / od;
          e.x -= nx * push;
          e.y -= ny * push;
          other.x += nx * push;
          other.y += ny * push;
        }
      }

      this.constrainToArena(e, e.radius);
      e.renderX = e.x;
      e.renderY = e.y;

      // Contact damage on local host player (skip perched watchtower snipers)
      if (
        this.local.alive &&
        this.local.invulnTimer <= 0 &&
        !this.local.dashing &&
        !(e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0)
      ) {
        if (Math.hypot(e.x - this.local.x, e.y - this.local.y) < e.radius + 14) {
          this.damageLocalPlayer(e.damage, e.x, e.y);
        }
      }
    }

    // Update Boss HUD snapshot
    if (activeBoss && activeBoss.bossId) {
      const fSpec = getBossFormSpec(activeBoss.bossId, activeBoss.bossForm);
      const displayRatio = activeBoss.bossTransforming
        ? computeTransformFillRatio(activeBoss.bossTransformTimer, BOSS_TRANSFORM_DURATION)
        : clamp(activeBoss.hp / Math.max(1, activeBoss.maxHp), 0, 1);
      const ghostRatio = activeBoss.bossTransforming
        ? displayRatio
        : clamp(activeBoss.bossGhostHp / Math.max(1, activeBoss.maxHp), 0, 1);
      this.bossHud = {
        id: activeBoss.bossId,
        name: fSpec.name,
        title: fSpec.title,
        form: activeBoss.bossForm,
        hp: Math.max(0, Math.round(activeBoss.hp)),
        maxHp: activeBoss.maxHp,
        displayRatio,
        ghostRatio,
        transforming: activeBoss.bossTransforming,
        accentHex: fSpec.accentHex,
        accentSecondaryHex: fSpec.accentSecondaryHex,
        phaseLabel: activeBoss.bossTransforming
          ? 'TRANSFORMING...'
          : activeBoss.bossForm === 2
            ? 'FORM II · OVERCHARGED'
            : 'FORM I',
      };
    } else {
      this.bossHud = null;
    }
  }

  private updateRegularEnemyAI(e: Enemy, _target: PlayerActor, dist: number, angle: number, dt: number): void {
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    if (e.state === 'telegraph') {
      e.stateTimer += dt;
      e.squashX = 1.08 + Math.sin(this.clock * 28) * 0.06;
      e.squashY = 0.92;
      if (e.stateTimer >= e.telegraphDuration) {
        e.stateTimer = 0;
        if (e.role === 'sniper') {
          this.fireEnemyVolley(e, angle, e.isElite ? [-0.2, 0, 0.2] : [0], 310);
          e.state = 'recover';
          e.attackCooldown = 1.6;
        } else if (e.role === 'brute') {
          this.shockwaves.push({
            x: e.x,
            y: e.y,
            radius: 16,
            maxRadius: e.slamRadius,
            speed: 280,
            thickness: 12,
            color: BIOMES[e.biomeId].accentColor,
            coreColor: '#ffffff',
            damage: e.damage,
            fromPlayer: false,
            hitIds: new Set(),
          });
          e.squashX = 1.35;
          e.squashY = 0.72;
          sound.playSlam();
          e.state = 'recover';
          e.attackCooldown = 1.85;
        } else {
          e.state = 'lunge';
          e.lungeDirX = nx;
          e.lungeDirY = ny;
          e.squashX = 1.34;
          e.squashY = 0.72;
          e.attackCooldown = 1.5;
        }
      }
      return;
    }

    if (e.state === 'lunge') {
      e.stateTimer += dt;
      e.x += e.lungeDirX * e.speed * 3.1 * dt;
      e.y += e.lungeDirY * e.speed * 3.1 * dt;
      if (e.stateTimer >= 0.26) {
        e.state = 'recover';
        e.stateTimer = 0;
      }
      return;
    }

    if (e.state === 'recover') {
      e.stateTimer += dt;
      if (e.stateTimer >= 0.36) {
        e.state = 'chase';
        e.stateTimer = 0;
      }
      return;
    }

    const perchedOnTower = !e.isBoss && e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0;
    // Chase / kite (rooted if perched on watchtower)
    if (!perchedOnTower) {
      if (e.role === 'sniper' && dist < 210) {
        e.x -= nx * e.speed * 0.75 * dt;
        e.y -= ny * e.speed * 0.75 * dt;
      } else if (dist > 36) {
        e.x += nx * e.speed * dt;
        e.y += ny * e.speed * dt;
      }
    }

    const triggerDist = perchedOnTower ? 500 : e.role === 'sniper' ? 370 : e.role === 'brute' ? 115 : 170;
    if (e.attackCooldown <= 0 && dist <= triggerDist) {
      e.state = 'telegraph';
      e.stateTimer = 0;
    }
  }

  private updateBossAI(
    boss: Enemy,
    target: PlayerActor,
    dist: number,
    angle: number,
    dt: number,
    cdMult: number
  ): void {
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    boss.bossPatternCooldown = Math.max(0, boss.bossPatternCooldown - dt);

    // Move smoothly toward target when not executing a stationary beam
    if (boss.bossPattern !== 'dual_beam' && dist > 95) {
      boss.x += nx * boss.speed * dt;
      boss.y += ny * boss.speed * dt;
    }

    if (boss.bossPattern !== 'none') {
      boss.bossPatternTimer += dt;
      if (boss.bossPattern === 'frost_waves') {
        if (boss.bossPatternTimer >= 0.52) {
          boss.bossPatternTimer = 0;
          boss.bossPatternStep++;
          const baseOff = boss.bossPatternStep % 2 === 0 ? 0 : 0.25;
          const count = boss.bossForm === 2 ? 12 : 8;
          const offsets: number[] = [];
          for (let i = 0; i < count; i++) offsets.push((i / count) * Math.PI * 2 + baseOff);
          this.fireEnemyVolley(boss, 0, offsets, 275, '#38bdf8', '#e0f2fe');
          sound.playBossFrostWave();
          if (boss.bossPatternStep >= (boss.bossForm === 2 ? 3 : 2)) {
            boss.bossPattern = 'none';
            boss.bossPatternCooldown = 2.6 * cdMult;
          }
        }
      } else if (boss.bossPattern === 'teleport_slash') {
        if (boss.bossPatternStep === 0 && boss.bossPatternTimer >= 0.4) {
          const destX = clamp(target.x + Math.cos(angle + Math.PI) * 95, 90, ARENA_W - 90);
          const destY = clamp(target.y + Math.sin(angle + Math.PI) * 95, 90, ARENA_H - 90);
          this.spawnBurst(boss.x, boss.y, '#c084fc', 14, 180);
          boss.x = destX;
          boss.y = destY;
          this.spawnBurst(boss.x, boss.y, '#f472b6', 16, 190);
          sound.playBossTeleport();
          boss.bossPatternStep = 1;
          boss.bossPatternTimer = 0;
        } else if (boss.bossPatternStep === 1 && boss.bossPatternTimer >= 0.35) {
          this.shockwaves.push({
            x: boss.x,
            y: boss.y,
            radius: 20,
            maxRadius: 150,
            speed: 380,
            thickness: 14,
            color: '#e879f9',
            coreColor: '#ffffff',
            damage: boss.damage,
            fromPlayer: false,
            hitIds: new Set(),
          });
          boss.bossPattern = 'none';
          boss.bossPatternCooldown = 2.7 * cdMult;
        }
      } else if (boss.bossPattern === 'dual_beam') {
        if (boss.bossPatternTimer >= 2.2) {
          boss.bossPattern = 'none';
          boss.bossPatternCooldown = 3.2 * cdMult;
        }
      } else if (boss.bossPattern === 'bullet_ring') {
        if (boss.bossPatternTimer >= 0.42) {
          boss.bossPatternTimer = 0;
          boss.bossPatternStep++;
          const count = boss.bossForm === 2 ? 14 : 10;
          const offsets: number[] = [];
          for (let i = 0; i < count; i++) offsets.push((i / count) * Math.PI * 2 + boss.bossPatternStep * 0.22);
          this.fireEnemyVolley(boss, 0, offsets, 290, '#f472b6', '#e0f2fe');
          sound.playBossBulletRing();
          if (boss.bossPatternStep >= (boss.bossForm === 2 ? 4 : 2)) {
            boss.bossPattern = 'none';
            boss.bossPatternCooldown = 2.4 * cdMult;
          }
        }
      }
      return;
    }

    if (boss.bossPatternCooldown <= 0) {
      boss.bossPatternStep = 0;
      boss.bossPatternTimer = 0;
      if (boss.bossId === 'kryos') {
        boss.bossPattern = 'frost_waves';
      } else if (boss.bossId === 'vexor') {
        boss.bossPattern = 'teleport_slash';
      } else if (boss.bossId === 'helios') {
        boss.bossPattern = 'dual_beam';
        this.beams.push({
          bossEntityId: boss.id,
          startAngle: angle,
          elapsed: 0,
          duration: 2.1,
          sweepRad: Math.PI * 1.15,
          length: 480,
          width: 24,
          color: '#facc15',
          coreColor: '#ffffff',
          tickCooldown: 0,
        });
        sound.playBossSolarBeam();
      } else if (boss.bossId === 'malakor') {
        if (Math.random() < 0.5) {
          boss.bossPattern = 'dual_beam';
          this.beams.push({
            bossEntityId: boss.id,
            startAngle: angle - 0.5,
            elapsed: 0,
            duration: 2.0,
            sweepRad: Math.PI * 1.25,
            length: 490,
            width: 22,
            color: '#10b981',
            coreColor: '#d1fae5',
            tickCooldown: 0,
          });
          sound.playBossSolarBeam();
        } else {
          boss.bossPattern = 'bullet_ring';
        }
      } else if (boss.bossId === 'aurelion') {
        if (Math.random() < 0.5) {
          boss.bossPattern = 'dual_beam';
          this.beams.push({
            bossEntityId: boss.id,
            startAngle: angle - 0.4,
            elapsed: 0,
            duration: 1.95,
            sweepRad: Math.PI * 1.3,
            length: 510,
            width: 22,
            color: '#facc15',
            coreColor: '#67e8f9',
            tickCooldown: 0,
          });
          sound.playBossSolarBeam();
        } else {
          boss.bossPattern = 'teleport_slash';
        }
      } else {
        boss.bossPattern = Math.random() < 0.5 ? 'bullet_ring' : 'teleport_slash';
      }
    } else if (boss.attackCooldown <= 0) {
      boss.attackCooldown = (boss.bossForm === 2 ? 1.25 : 1.75) * cdMult;
      const spec = getBossFormSpec(boss.bossId!, boss.bossForm);
      this.fireEnemyVolley(boss, angle, [-0.26, 0, 0.26], 320, spec.accentHex, spec.coreHex);
    }
  }

  private fireEnemyVolley(
    source: Enemy,
    baseAngle: number,
    baseOffsets: number[],
    speed: number,
    color?: string,
    coreColor?: string
  ): void {
    const offsets = getDuoProjectileOffsets(baseOffsets, this.config.difficulty);
    const col = color ?? BIOMES[source.biomeId].accentColor;
    const core = coreColor ?? '#ffffff';
    for (const off of offsets) {
      const ang = baseAngle + off;
      this.projectiles.push({
        id: this.nextEntityId++,
        x: source.x + Math.cos(ang) * (source.radius + 6),
        y: source.y + Math.sin(ang) * (source.radius + 6),
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        radius: source.isBoss ? 8 : 6,
        damage: source.damage,
        life: 2.8,
        fromPlayer: false,
        ownerId: String(source.id),
        color: col,
        coreColor: core,
        pierce: 0,
        hitIds: new Set(),
      });
    }
  }

  private updateProjectilesHost(dt: number): void {
    const next: Projectile[] = [];
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0 || p.x < 16 || p.x > ARENA_W - 16 || p.y < 16 || p.y > ARENA_H - 16) continue;

      // Obstacle hit
      if (this.obstacles.some((o) => Math.hypot(p.x - o.x, p.y - o.y) < o.r + p.radius)) {
        this.spawnBurst(p.x, p.y, p.color, 4, 80);
        continue;
      }

      if (p.fromPlayer) {
        let consumed = false;
        for (const e of [...this.enemies]) {
          if (p.hitIds.has(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.radius) {
            p.hitIds.add(e.id);
            this.damageEnemy(e, p.damage, Math.atan2(p.vy, p.vx), false, 90, p.ownerId, 0);
            if (p.pierce <= 0) {
              consumed = true;
              break;
            }
            p.pierce--;
          }
        }
        if (consumed) continue;
      } else {
        if (this.local.alive && this.local.invulnTimer <= 0 && !this.local.dashing) {
          if (Math.hypot(p.x - this.local.x, p.y - this.local.y) < p.radius + 14) {
            this.damageLocalPlayer(p.damage, p.x, p.y);
            continue;
          }
        }
      }
      next.push(p);
    }
    this.projectiles = next;
  }

  private updateShockwavesHost(dt: number): void {
    const next: ShockwaveRing[] = [];
    for (const sw of this.shockwaves) {
      sw.radius += sw.speed * dt;
      if (!sw.fromPlayer && this.local.alive && this.local.invulnTimer <= 0 && !this.local.dashing) {
        const d = Math.hypot(this.local.x - sw.x, this.local.y - sw.y);
        if (Math.abs(d - sw.radius) < sw.thickness * 0.7 + 12 && !sw.hitIds.has(this.local.userId)) {
          sw.hitIds.add(this.local.userId);
          this.damageLocalPlayer(sw.damage, sw.x, sw.y);
        }
      }
      if (sw.speed < 0 ? sw.radius > sw.maxRadius : sw.radius < sw.maxRadius) next.push(sw);
    }
    this.shockwaves = next;
  }

  private updateBeamsHost(dt: number): void {
    const next: BossBeam[] = [];
    for (const b of this.beams) {
      b.elapsed += dt;
      b.tickCooldown = Math.max(0, b.tickCooldown - dt);
      const owner = this.enemies.find((e) => e.id === b.bossEntityId);
      if (!owner || b.elapsed >= b.duration) continue;

      if (b.tickCooldown <= 0 && this.local.alive && this.local.invulnTimer <= 0 && !this.local.dashing) {
        const [a1, a2] = computeDualBeamAngles(b.startAngle, b.elapsed, b.duration, b.sweepRad);
        const d1 = pointToSegmentDistance(
          this.local.x,
          this.local.y,
          owner.x,
          owner.y,
          owner.x + Math.cos(a1) * b.length,
          owner.y + Math.sin(a1) * b.length
        );
        const d2 = pointToSegmentDistance(
          this.local.x,
          this.local.y,
          owner.x,
          owner.y,
          owner.x + Math.cos(a2) * b.length,
          owner.y + Math.sin(a2) * b.length
        );
        if (d1 < b.width * 0.55 + 12 || d2 < b.width * 0.55 + 12) {
          this.damageLocalPlayer(owner.damage, owner.x, owner.y);
          b.tickCooldown = 0.45;
        }
      }
      next.push(b);
    }
    this.beams = next;
  }

  private updatePickupsHost(dt: number): void {
    const next: Pickup[] = [];
    for (const pk of this.pickups) {
      if (pk.z > 0 || pk.vz !== 0) {
        pk.z += pk.vz * dt;
        pk.vz -= 420 * dt;
        if (pk.z < 0) {
          pk.z = 0;
          pk.vz = -pk.vz * 0.35;
          if (Math.abs(pk.vz) < 25) pk.vz = 0;
        }
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= Math.exp(-6 * dt);
      pk.vy *= Math.exp(-6 * dt);

      // Magnetize toward nearest alive player
      let nearestP: PlayerActor | null = null;
      let nearestD = Infinity;
      if (this.local.alive) {
        const d = Math.hypot(this.local.x - pk.x, this.local.y - pk.y);
        if (d < nearestD) {
          nearestD = d;
          nearestP = this.local;
        }
      }
      if (this.partnerHasSeenState && this.partner.alive) {
        const d = Math.hypot(this.partner.x - pk.x, this.partner.y - pk.y);
        if (d < nearestD) {
          nearestD = d;
          nearestP = this.partner;
        }
      }

      if (nearestP && nearestD < Math.max(125, this.localMagnet)) {
        pk.magnetized = true;
        const pull = 390 + (1 - clamp(nearestD / 180, 0, 1)) * 280;
        const ang = Math.atan2(nearestP.y - pk.y, nearestP.x - pk.x);
        pk.x += Math.cos(ang) * pull * dt;
        pk.y += Math.sin(ang) * pull * dt;
        pk.trail.push({ x: pk.x, y: pk.y });
        if (pk.trail.length > 7) pk.trail.shift();
      } else {
        pk.magnetized = false;
      }

      if (nearestP && nearestD < 26) {
        if (pk.kind === 'cryogon') {
          const val = Math.max(1, Math.round(pk.value * this.localCryogonMult));
          this.rawShardsEarned += val;
          this.spawnBurst(pk.x, pk.y, '#38bdf8', 6, 100);
          sound.playCryogonPickup();
        } else if (pk.kind === 'med') {
          if (nearestP.userId === this.local.userId) {
            this.local.hp = Math.min(this.local.maxHp, this.local.hp + Math.round(this.local.maxHp * 0.25));
            sound.playHeal();
          }
          this.spawnFloatingText(pk.x, pk.y - 16, '+HP', '#4ade80', 1.1);
        } else {
          this.overchargeTimer = 8.0;
          this.spawnFloatingText(pk.x, pk.y - 16, 'OVERCHARGE!', '#fde047', 1.2);
          sound.playOvercharge();
        }
        continue;
      }
      next.push(pk);
    }
    this.pickups = next;
  }

  private damageEnemy(
    enemy: Enemy,
    damage: number,
    hitAngle: number,
    isCrit: boolean,
    knockback: number,
    attackerId: string,
    stunDuration: number
  ): void {
    if (enemy.bossTransforming) return;

    // Elevated Watchtower absorbs damage first until destroyed
    if (!enemy.isBoss && enemy.role === 'sniper' && !enemy.towerCollapsed && enemy.towerHp > 0) {
      enemy.towerHp = Math.max(0, enemy.towerHp - damage);
      enemy.towerShake = 0.22;
      const sparkColor = BIOMES[enemy.biomeId].accentColor;
      this.spawnBurst(enemy.x, enemy.y - 6, sparkColor, isCrit ? 9 : 5, 130);
      this.spawnBurst(enemy.x, enemy.y + 4, '#cbd5e1', 3, 90);
      const txt = isCrit ? `${damage}!` : `${damage}`;
      const col = isCrit ? '#fde047' : '#fcd34d';
      const sc = isCrit ? 1.15 : 0.92;
      if (this.config.save.settings.damageNumbers) {
        this.spawnFloatingText(enemy.x + (Math.random() - 0.5) * 14, enemy.y - 24, txt, col, sc);
      }
      this.session.sendCoopHitFx({
        eventId: createEventId('fx'),
        matchId: this.config.matchId,
        x: enemy.x,
        y: enemy.y - 24,
        text: txt,
        color: col,
        scale: sc,
        burstColor: sparkColor,
      });
      if (enemy.towerHp <= 0) {
        enemy.towerCollapsed = true;
        enemy.stunTimer = 1.0;
        enemy.state = 'recover';
        enemy.stateTimer = 0;
        this.spawnBurst(enemy.x, enemy.y - 10, '#cbd5e1', 16, 175);
        this.spawnBurst(enemy.x, enemy.y - 4, sparkColor, 14, 195);
        this.shockwaves.push({
          x: enemy.x,
          y: enemy.y + 4,
          radius: 10,
          maxRadius: 96,
          speed: 280,
          thickness: 6,
          color: 'rgba(203, 213, 225, 0.85)',
          coreColor: '#f8fafc',
          damage: 0,
          fromPlayer: false,
          hitIds: new Set(['fx_only']),
        });
        this.addShake(7, 0.2);
        sound.playSlam();
        this.spawnFloatingText(enemy.x, enemy.y - 42, 'TOWER DOWN!', '#fde047', 1.05);
        if (attackerId === this.local.userId) {
          this.config.onMasteryXpGain?.(this.local.weaponId, MASTERY_XP_TOWER_BREAK);
        }
        this.broadcastWorldSync();
        this.worldSendTimer = 0.066;
      }
      return;
    }

    enemy.hp -= damage;
    if (attackerId === this.local.userId && this.config.onMasteryXpGain) {
      this.masteryDamageXpBuffer += damage * 0.05;
      if (this.masteryDamageXpBuffer >= 2) {
        const whole = Math.floor(this.masteryDamageXpBuffer);
        this.masteryDamageXpBuffer -= whole;
        this.config.onMasteryXpGain(this.local.weaponId, whole);
      }
    }
    enemy.hitFlash = 0.14;
    enemy.hitDirX = Math.cos(hitAngle);
    enemy.hitDirY = Math.sin(hitAngle);
    enemy.squashX = 1.28;
    enemy.squashY = 0.74;
    const kbResist = enemy.isBoss ? 0.12 : enemy.isElite ? 0.45 : 1.0;
    enemy.knockVx += Math.cos(hitAngle) * knockback * kbResist;
    enemy.knockVy += Math.sin(hitAngle) * knockback * kbResist;
    if (stunDuration > 0 && !enemy.isBoss) {
      enemy.stunTimer = Math.max(enemy.stunTimer, stunDuration);
    }

    const txt = isCrit ? `${damage}!` : `${damage}`;
    const col = isCrit ? '#fde047' : '#f8fafc';
    const sc = isCrit ? 1.28 : 1.0;
    if (this.config.save.settings.damageNumbers) {
      this.spawnFloatingText(enemy.x + (Math.random() - 0.5) * 14, enemy.y - enemy.radius - 6, txt, col, sc);
    }
    this.spawnBurst(enemy.x, enemy.y, isCrit ? '#fde047' : BIOMES[enemy.biomeId].accentColor, isCrit ? 9 : 5, 140);
    this.session.sendCoopHitFx({
      eventId: createEventId('fx'),
      matchId: this.config.matchId,
      x: enemy.x,
      y: enemy.y - enemy.radius - 6,
      text: txt,
      color: col,
      scale: sc,
      burstColor: isCrit ? '#fde047' : BIOMES[enemy.biomeId].accentColor,
    });

    if (shouldTriggerTransformation(enemy)) {
      enemy.hp = 1;
      enemy.bossTransforming = true;
      enemy.bossTransformTimer = 0;
      enemy.bossPattern = 'none';
      this.bossCutsceneId++;
      sound.playBossTransformStart();
      this.addShake(9, 0.35);
      this.broadcastWorldSync();
      this.worldSendTimer = 0.066;
      return;
    }

    if (shouldDefeatBoss(enemy)) {
      this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
      this.enemiesDefeated++;
      if (attackerId === this.local.userId) {
        this.local.enemiesDefeated++;
        this.config.onMasteryXpGain?.(
          this.local.weaponId,
          enemy.isBoss ? MASTERY_XP_BOSS_KILL : MASTERY_XP_ENEMY_KILL
        );
      }
      this.comboCount++;
      this.comboTimer = 3.2;

      const burstColor = enemy.isBoss && enemy.bossId ? getBossFormSpec(enemy.bossId, 2).accentHex : BIOMES[enemy.biomeId].accentColor;
      this.spawnBurst(enemy.x, enemy.y, burstColor, enemy.isBoss ? 32 : 12, enemy.isBoss ? 280 : 165);
      sound.playEnemyDefeat();

      // Drop cryogons
      const shardCount = enemy.isBoss ? 8 : enemy.isElite ? 3 : 2;
      const perShard = Math.max(1, Math.round(enemy.drop / shardCount));
      for (let i = 0; i < shardCount; i++) {
        const ang = (i / shardCount) * Math.PI * 2 + Math.random() * 0.4;
        this.pickups.push({
          id: this.nextEntityId++,
          kind: 'cryogon',
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(ang) * (75 + Math.random() * 65),
          vy: Math.sin(ang) * (75 + Math.random() * 65),
          z: 8,
          vz: 140 + Math.random() * 60,
          value: perShard,
          magnetized: false,
          trail: [],
        });
      }
      if (!enemy.isBoss && Math.random() < 0.09) {
        this.pickups.push({
          id: this.nextEntityId++,
          kind: Math.random() < 0.72 ? 'med' : 'overcharge',
          x: enemy.x,
          y: enemy.y,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 60,
          z: 10,
          vz: 150,
          value: 1,
          magnetized: false,
          trail: [],
        });
      }

      if (enemy.isBoss && enemy.bossId) {
        this.bossDefeatSlowMoTimer = BOSS_DEFEAT_SLOWMO_DURATION;
        const spec = getBossFormSpec(enemy.bossId, 2);
        this.bossDefeatBanner = {
          bossName: spec.name,
          payout: enemy.drop,
          accentHex: spec.accentHex,
          id: this.bannerId++,
        };
        this.bossDefeatBannerTimer = 2.6;
        this.rawShardsEarned += enemy.drop;
        sound.playBossDefeatShatter();
        this.addShake(14, 0.45);
        this.broadcastWorldSync();
        this.worldSendTimer = 0.066;
      }
    }
  }

  private damageLocalPlayer(amount: number, fromX: number, fromY: number): void {
    const p = this.local;
    if (!p.alive || p.invulnTimer > 0 || p.dashing) return;
    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 0.78;
    p.hitFlash = 0.18;
    const ang = Math.atan2(p.y - fromY, p.x - fromX);
    p.hitDirX = Math.cos(ang);
    p.hitDirY = Math.sin(ang);
    p.squashX = 1.32;
    p.squashY = 0.72;
    this.addShake(6.5, 0.18);
    this.spawnFloatingText(p.x, p.y - 22, `-${amount}`, '#fb7185', 1.15);
    this.spawnBurst(p.x, p.y, '#fb7185', 8, 150);
    sound.playPlayerHurt();

    if (p.hp <= 0) {
      p.alive = false;
      p.reviveProgress = 0;
      this.spawnFloatingText(p.x, p.y - 28, 'DOWNED!', '#f43f5e', 1.3);
      if (this.config.isHost && this.partnerHasSeenState && !this.partner.alive) {
        this.finishRun(`Both Rangers fell in Zone ${this.zone}`);
      }
    }
  }

  private finishRun(reason: string): void {
    if (this.matchEnded) return;
    this.matchEnded = true;
    const coopPayout = calculateDuoRiftPayout(this.rawShardsEarned);
    this.config.onRunEnded({
      zone: this.zone,
      enemiesDefeated: this.enemiesDefeated,
      rawShardsEarned: this.rawShardsEarned,
      coopPayout,
      reason,
      stats: [
        {
          userId: this.local.userId,
          username: this.local.username,
          zone: this.zone,
          enemiesDefeated: this.local.enemiesDefeated,
          survivalTime: Math.round(this.runTime),
          hp: Math.round(this.local.hp),
          perk: null,
        },
        {
          userId: this.partner.userId,
          username: this.partner.username,
          zone: this.zone,
          enemiesDefeated: this.partner.enemiesDefeated,
          survivalTime: Math.round(this.runTime),
          hp: Math.round(this.partner.hp),
          perk: null,
        },
      ],
    });
  }

  private broadcastWorldSync(): void {
    const enemiesSnap: MpCoopEnemySnap[] = this.enemies.map((e) => ({
      id: e.id,
      biomeId: e.biomeId,
      x: Math.round(e.x * 10) / 10,
      y: Math.round(e.y * 10) / 10,
      radius: e.radius,
      hp: Math.round(e.hp),
      maxHp: e.maxHp,
      isElite: e.isElite,
      role: e.role,
      weaponType: e.weaponType,
      state: e.state,
      aimAngle: Math.round(e.aimAngle * 100) / 100,
      shieldAngle: Math.round(e.shieldAngle * 100) / 100,
      weaponAngle: Math.round(e.weaponAngle * 100) / 100,
      telegraphRatio: e.telegraphDuration > 0 ? clamp(e.stateTimer / e.telegraphDuration, 0, 1) : 0,
      slamRadius: e.slamRadius,
      stunTimer: Math.round(e.stunTimer * 100) / 100,
      hitFlash: Math.round(e.hitFlash * 100) / 100,
      hitDirX: Math.round(e.hitDirX * 100) / 100,
      hitDirY: Math.round(e.hitDirY * 100) / 100,
      isBoss: e.isBoss,
      bossId: e.bossId,
      bossForm: e.bossForm,
      bossTransforming: e.bossTransforming,
      bossPattern: e.bossPattern,
      towerHp: e.role === 'sniper' && !e.isBoss ? Math.round(e.towerHp) : undefined,
      towerMaxHp: e.role === 'sniper' && !e.isBoss ? e.towerMaxHp : undefined,
      towerCollapsed: e.role === 'sniper' && !e.isBoss ? e.towerCollapsed : undefined,
      towerShake: e.role === 'sniper' && !e.isBoss ? Math.round(e.towerShake * 100) / 100 : undefined,
    }));
    const projSnap: MpCoopProjectileSnap[] = this.projectiles.slice(0, 60).map((p) => ({
      id: p.id,
      x: Math.round(p.x),
      y: Math.round(p.y),
      vx: Math.round(p.vx),
      vy: Math.round(p.vy),
      radius: p.radius,
      fromPlayer: p.fromPlayer,
      color: p.color,
      coreColor: p.coreColor,
    }));
    const pickSnap: MpCoopPickupSnap[] = this.pickups.slice(0, 32).map((pk) => ({
      id: pk.id,
      kind: pk.kind,
      x: Math.round(pk.x),
      y: Math.round(pk.y),
      z: Math.round(pk.z),
      value: pk.value,
      magnetized: pk.magnetized,
    }));
    const swSnap: MpCoopShockwaveSnap[] = this.shockwaves.slice(0, 10).map((sw) => ({
      x: Math.round(sw.x),
      y: Math.round(sw.y),
      radius: Math.round(sw.radius),
      maxRadius: sw.maxRadius,
      thickness: sw.thickness,
      color: sw.color,
      coreColor: sw.coreColor,
    }));
    const beamSnap: MpCoopBeamSnap[] = this.beams.map((b) => ({
      bossEntityId: b.bossEntityId,
      startAngle: b.startAngle,
      elapsed: b.elapsed,
      duration: b.duration,
      sweepRad: b.sweepRad,
      length: b.length,
      width: b.width,
      color: b.color,
      coreColor: b.coreColor,
    }));
    const ventSnap: MpCoopVentSnap[] = this.vents.map((v) => ({
      x: Math.round(v.x),
      y: Math.round(v.y),
      state: v.state,
    }));

    this.session.sendWorldSync({
      matchId: this.config.matchId,
      hostId: this.local.userId,
      zone: this.zone,
      biomeId: this.biomeId,
      wave: this.wave,
      totalWaves: this.totalWaves,
      enemiesRemaining: this.enemies.length,
      enemiesTotal: this.enemiesTotal,
      enemiesDefeated: this.enemiesDefeated,
      rawShardsEarned: this.rawShardsEarned,
      zoneBanner: this.zoneBanner,
      boss: this.bossHud,
      bossCutscene: this.bossCutscene,
      bossDefeat: this.bossDefeatBanner,
      enemies: enemiesSnap,
      projectiles: projSnap,
      pickups: pickSnap,
      shockwaves: swSnap,
      beams: beamSnap,
      vents: ventSnap,
      wipeAlpha: this.wipeAlpha,
      ts: Date.now(),
    });
  }

  // =============== HELPERS & FX ===============

  private constrainToArena(ent: { x: number; y: number }, r: number): void {
    ent.x = clamp(ent.x, 28 + r, ARENA_W - 28 - r);
    ent.y = clamp(ent.y, 28 + r, ARENA_H - 28 - r);
    for (const o of this.obstacles) {
      const dx = ent.x - o.x;
      const dy = ent.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      const minD = o.r + r;
      if (d < minD) {
        ent.x = o.x + (dx / d) * minD;
        ent.y = o.y + (dy / d) * minD;
      }
    }
  }

  private findNearestEnemy(x: number, y: number, maxDist: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private addShake(mag: number, duration: number): void {
    if (!this.config.save.settings.screenShake) return;
    if (mag >= this.shakeMag || this.shakeTimer <= 0) {
      this.shakeMag = mag;
      this.shakeTimer = duration;
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.28 + Math.random() * 0.25,
        maxLife: 0.53,
        size: 3 + Math.random() * 3,
        color,
        alpha: 1,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 28,
      vy: -64,
      text,
      color,
      life: 0.78,
      maxLife: 0.78,
      scale,
    });
  }

  private updateCamera(dt: number): void {
    let targetX = this.local.x + this.local.vx * 0.12;
    let targetY = this.local.y + this.local.vy * 0.12;
    let targetZoom = BASE_ZOOM;

    const transformingBoss = this.enemies.find((e) => e.isBoss && e.bossTransforming);
    if (transformingBoss) {
      targetX = transformingBoss.renderX;
      targetY = transformingBoss.renderY;
      targetZoom = BASE_ZOOM * computeCutsceneCameraZoom(this.bossCutscene?.progress ? this.bossCutscene.progress * BOSS_TRANSFORM_DURATION : 0, BOSS_TRANSFORM_DURATION);
    } else if (this.partnerHasSeenState && this.partner.alive && this.local.alive) {
      // Gentle framing pull toward partner without losing self
      targetX = this.local.x * 0.78 + this.partner.x * 0.22;
      targetY = this.local.y * 0.78 + this.partner.y * 0.22;
    }

    const cs = expSmoothFactor(8.5, dt);
    this.camX += (targetX - this.camX) * cs;
    this.camY += (targetY - this.camY) * cs;
    this.camZoom += (targetZoom - this.camZoom) * expSmoothFactor(6.5, dt);
  }

  private updateFx(dt: number): void {
    this.slashes = this.slashes.filter((s) => {
      s.life -= dt;
      return s.life > 0;
    });
    this.afterimages = this.afterimages.filter((a) => {
      a.life -= dt;
      return a.life > 0;
    });
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-5 * dt);
      p.vy *= Math.exp(-5 * dt);
      p.life -= dt;
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
      return p.life > 0;
    });
    this.floatingTexts = this.floatingTexts.filter((t) => {
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.vy += 90 * dt;
      t.life -= dt;
      return t.life > 0;
    });
  }

  private emitHud(): void {
    const biome = BIOMES[this.biomeId];
    const countdown = Math.max(0, Math.ceil((this.matchStartTime - Date.now()) / 1000));
    this.config.onHudUpdate({
      zone: this.zone,
      biomeId: this.biomeId,
      biomeName: biome.name,
      isInfinite: this.zone >= 12,
      difficulty: this.config.difficulty,
      wave: this.wave,
      totalWaves: this.totalWaves,
      enemiesRemaining: this.config.isHost ? this.enemies.length : this.guestEnemiesRemaining,
      enemiesTotal: this.enemiesTotal,
      enemiesDefeated: this.enemiesDefeated,
      rawShardsEarned: this.rawShardsEarned,
      projectedPayout: calculateDuoRiftPayout(this.rawShardsEarned),
      hp: Math.round(this.local.hp),
      maxHp: this.local.maxHp,
      alive: this.local.alive,
      reviveProgress: this.local.reviveProgress,
      dashCooldownRatio: clamp(this.local.dashCooldown / this.localDashCooldown, 0, 1),
      dashReady: this.local.dashCooldown <= 0,
      comboCount: this.comboCount,
      overchargeTimer: this.overchargeTimer,
      partner: {
        username: this.partner.username,
        hp: Math.round(this.partner.hp),
        maxHp: this.partner.maxHp,
        alive: this.partner.alive,
        reviveProgress: this.partner.reviveProgress,
        skinId: this.partner.skinId,
      },
      zoneBanner: this.zoneBanner,
      boss: this.bossHud,
      bossCutscene: this.bossCutscene,
      bossDefeat: this.bossDefeatBanner,
      countdown,
    });
  }

  // =============== RENDERING ===============

  private render(): void {
    const ctx = this.ctx;
    const biome = BIOMES[this.biomeId];

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    ctx.save();
    try {
      ctx.scale(this.dpr, this.dpr);
      ctx.imageSmoothingEnabled = false;

      // Background void
      ctx.fillStyle = biome.bgVoid;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Camera transform + micro-shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0 && this.config.save.settings.screenShake) {
      shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
      shakeY = (Math.random() - 0.5) * this.shakeMag * 2;
    }

    ctx.save();
    ctx.translate(this.viewW / 2 + shakeX, this.viewH / 2 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // Floor tiles
    const floorTiles = this.sprites.floors[this.biomeId];
    const tileSize = 64;
    for (let y = 0; y < ARENA_H; y += tileSize) {
      for (let x = 0; x < ARENA_W; x += tileSize) {
        const idx = Math.abs((x / tileSize) * 7 + (y / tileSize) * 13) % floorTiles.length;
        ctx.drawImage(floorTiles[idx], x, y, tileSize, tileSize);
      }
    }

    // Glowing arena border
    ctx.strokeStyle = biome.borderColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, ARENA_W - 36, ARENA_H - 36);

    // Magma vents
    for (const v of this.vents) {
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.beginPath();
      ctx.arc(0, 0, v.state === 'erupt' ? 46 : 34, 0, Math.PI * 2);
      ctx.fillStyle =
        v.state === 'erupt'
          ? 'rgba(249, 115, 22, 0.72)'
          : v.state === 'warn'
            ? `rgba(251, 146, 60, ${0.25 + Math.sin(this.clock * 22) * 0.18})`
            : 'rgba(67, 20, 7, 0.55)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = v.state === 'erupt' ? '#fef08a' : '#f97316';
      ctx.stroke();
      ctx.restore();
    }

    // Shockwaves
    for (const sw of this.shockwaves) {
      const safeRadius = Math.max(0, sw.radius);
      const alpha = clamp(1 - safeRadius / Math.max(1, sw.maxRadius), 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, safeRadius, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.thickness * alpha + 2;
      ctx.stroke();
      ctx.strokeStyle = sw.coreColor;
      ctx.lineWidth = Math.max(1.5, sw.thickness * 0.35 * alpha);
      ctx.stroke();
      ctx.restore();
    }

    // Obstacles
    const obsSprite = this.sprites.obstacles[this.biomeId];
    for (const o of this.obstacles) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(o.x, o.y + o.r * 0.55, o.r * 0.95, o.r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(obsSprite, o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
    }

    // Pickups with magnetized streak trails
    for (const pk of this.pickups) {
      if (pk.magnetized && pk.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = pk.kind === 'cryogon' ? '#67e8f9' : pk.kind === 'med' ? '#4ade80' : '#fde047';
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(pk.trail[0].x, pk.trail[0].y);
        for (let i = 1; i < pk.trail.length; i++) {
          ctx.lineTo(pk.trail[i].x, pk.trail[i].y);
        }
        ctx.lineTo(pk.x, pk.y - pk.z);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 6, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      const bob = Math.sin(this.clock * 6 + pk.id) * 3;
      if (pk.kind === 'cryogon') {
        ctx.drawImage(this.sprites.cryogon, pk.x - 10, pk.y - pk.z - 12 + bob, 20, 20);
      } else if (pk.kind === 'med') {
        ctx.drawImage(this.sprites.medCell, pk.x - 11, pk.y - pk.z - 12 + bob, 22, 22);
      } else {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(pk.x, pk.y - pk.z - 4 + bob, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Glowing dash afterimages
    for (const a of this.afterimages) {
      const t = a.life / a.maxLife;
      const frames = this.sprites.heroBySkin[a.skinId] ?? this.sprites.heroBySkin.cryo;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.scale(a.facing * (1 + (1 - t) * 0.14), 1 - (1 - t) * 0.08);
      ctx.globalAlpha = t * 0.45;
      ctx.drawImage(frames[0], -20, -24, 40, 44);
      ctx.fillStyle = a.color;
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillRect(-20, -24, 40, 44);
      ctx.restore();
    }

    // Partner revive ring
    if (this.partnerHasSeenState && !this.partner.alive) {
      this.drawReviveRing(ctx, this.partner);
    }
    if (!this.local.alive) {
      this.drawReviveRing(ctx, this.local);
    }

    // Draw enemies
    for (const e of this.enemies) {
      this.drawEnemy(ctx, e);
    }

    // Dual beams (Helios Form 2)
    for (const beam of this.beams) {
      const owner = this.enemies.find((e) => e.id === beam.bossEntityId);
      if (!owner) continue;
      const [a1, a2] = computeDualBeamAngles(beam.startAngle, beam.elapsed, beam.duration, beam.sweepRad);
      for (const ang of [a1, a2]) {
        ctx.save();
        ctx.translate(owner.renderX, owner.renderY);
        ctx.rotate(ang);
        ctx.fillStyle = beam.color;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(0, -beam.width / 2, beam.length, beam.width);
        ctx.fillStyle = beam.coreColor;
        ctx.globalAlpha = 0.95;
        ctx.fillRect(0, -beam.width * 0.22, beam.length, beam.width * 0.44);
        ctx.restore();
      }
    }

    // Draw players sorted by Y
    const players = [this.local, this.partner].sort((a, b) => a.y - b.y);
    for (const pl of players) {
      this.drawPlayer(ctx, pl, pl.userId === this.local.userId);
    }

    // Slash arcs
    for (const s of this.slashes) {
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = t;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.isShockwave ? 14 * t : 11 * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * (s.isShockwave ? 1.05 - t * 0.15 : 0.96), s.angle - s.arc * 0.5, s.angle + s.arc * 0.5);
      ctx.stroke();
      ctx.strokeStyle = s.coreColor;
      ctx.lineWidth = 4 * t;
      ctx.stroke();
      ctx.restore();
    }

    // Projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    // Ambient motes
    for (const m of this.ambient) {
      ctx.fillStyle = biome.particleColor;
      ctx.globalAlpha = m.alpha;
      ctx.fillRect(m.x, m.y, m.size, m.size);
    }
    ctx.globalAlpha = 1;

    // Floating damage numbers with pop-in scale spring
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const progress = 1 - ft.life / ft.maxLife;
      const popScale = progress < 0.18 ? 0.6 + (progress / 0.18) * 0.68 : 1.28 - (progress - 0.18) * 0.35;
      const alpha = clamp(ft.life / (ft.maxLife * 0.45), 0, 1);
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.scale(ft.scale * popScale, ft.scale * popScale);
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 13px "Silkscreen", monospace';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore(); // end camera

    // Zone transition wipe
    const rawWAlpha = this.config.isHost ? this.wipeAlpha : this.guestWipeAlpha;
    const wAlpha = Number.isFinite(rawWAlpha) ? clamp(rawWAlpha, 0, 1) : 0;
    if (wAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(2, 6, 23, ${wAlpha})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
      ctx.restore();
    }
    } finally {
      ctx.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  private drawReviveRing(ctx: CanvasRenderingContext2D, p: PlayerActor): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    const pulse = 0.55 + Math.sin(this.clock * 7) * 0.25;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(52, 211, 153, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (p.reviveProgress > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.reviveProgress);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.font = 'bold 9px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText(p.reviveProgress > 0 ? 'REVIVING...' : 'REVIVE', 0, -48);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerActor, isLocal: boolean): void {
    const skin = getSkinById(p.skinId);
    const frames = this.sprites.heroBySkin[p.skinId] ?? this.sprites.heroBySkin.cryo;
    const frame = p.moving ? frames[Math.floor(p.walkCycle) % frames.length] : frames[0];
    const bob = p.moving ? Math.sin(p.walkCycle * 2) * 2.2 : Math.sin(this.clock * 3) * 1;
    const joltX = p.hitFlash > 0 ? p.hitDirX * 4 * (p.hitFlash / 0.18) : 0;
    const joltY = p.hitFlash > 0 ? p.hitDirY * 4 * (p.hitFlash / 0.18) : 0;

    ctx.save();
    ctx.translate(p.x + joltX, p.y + joltY);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Local/Partner ring indicator
    ctx.beginPath();
    ctx.ellipse(0, 13, 18, 8.5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = !p.alive
      ? 'rgba(244, 63, 94, 0.7)'
      : isLocal
        ? 'rgba(56, 189, 248, 0.65)'
        : 'rgba(52, 211, 153, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (!p.alive) {
      ctx.globalAlpha = 0.45;
    } else if (p.invulnTimer > 0 && Math.floor(this.clock * 16) % 2 === 0) {
      ctx.globalAlpha = 0.68;
    }

    ctx.save();
    ctx.scale(p.facing * p.squashX, p.squashY);
    ctx.drawImage(frame, -20, -24 + bob, 40, 44);
    if (p.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(-16, -20 + bob, 32, 36);
    }
    ctx.restore();

    // Held weapon
    if (p.alive) {
      ctx.save();
      ctx.rotate(p.aimAngle);
      drawHeldWeapon(ctx, {
        weaponId: p.weaponId,
        bladeEdge: skin.bladeEdge,
        bladeCore: skin.bladeCore,
        attacking: p.attackTimer > 0,
        comboStep: p.comboStep,
        bob: bob * 0.4,
        time: this.clock,
        evolved: p.weaponEvolved,
      });
      ctx.restore();
    }

    // Floating username tag
    ctx.globalAlpha = 1;
    ctx.font = 'bold 10px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 3.5;
    const tag = p.username.slice(0, 12);
    ctx.strokeText(tag, 0, -34);
    ctx.fillStyle = isLocal ? '#7dd3fc' : '#6ee7b7';
    ctx.fillText(tag, 0, -34);

    // Compact overhead HP bar for partner
    if (!isLocal) {
      const bw = 38;
      const bh = 4;
      ctx.fillStyle = '#020617';
      ctx.fillRect(-bw / 2 - 1, -30, bw + 2, bh + 2);
      ctx.fillStyle = p.alive ? '#34d399' : '#f43f5e';
      ctx.fillRect(-bw / 2, -29, bw * clamp(p.hp / Math.max(1, p.maxHp), 0, 1), bh);
    }

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    const onStandingTower = !e.isBoss && e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0;
    const elevOffset = onStandingTower ? 34 : e.towerDropOffset;
    const towerShakeX = onStandingTower && e.towerShake > 0 ? (Math.random() - 0.5) * 8 * (e.towerShake / 0.22) : 0;
    const joltX = e.hitFlash > 0 ? e.hitDirX * 5 * (e.hitFlash / 0.14) : 0;
    const joltY = e.hitFlash > 0 ? e.hitDirY * 5 * (e.hitFlash / 0.14) : 0;

    ctx.save();
    ctx.translate(e.renderX + joltX, e.renderY + joltY);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.72, e.radius * 0.9, e.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tall biome-themed Watchtower sprite
    if (onStandingTower) {
      const towerSprite = this.sprites.watchtowers[e.biomeId];
      const tw = 48;
      const th = 72;
      ctx.drawImage(towerSprite, Math.round(-tw / 2 + towerShakeX), Math.round(-th + 18), tw, th);
      if (e.towerShake > 0.1) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(Math.round(-tw / 2 + towerShakeX + 6), Math.round(-th + 24), tw - 12, th - 20);
        ctx.restore();
      }
      // Tower HP bar beneath base
      const tbw = 46;
      const tbh = 5;
      const tr = clamp(e.towerHp / Math.max(1, e.towerMaxHp), 0, 1);
      ctx.fillStyle = '#020617';
      ctx.fillRect(-tbw / 2 - 1, 20, tbw + 2, tbh + 2);
      ctx.fillStyle = tr > 0.45 ? '#f59e0b' : '#fb7185';
      ctx.fillRect(-tbw / 2, 21, tbw * tr, tbh);
    }

    // Telegraph ring or sniper laser sight
    if (e.state === 'telegraph') {
      if (onStandingTower) {
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(towerShakeX * 0.6, -elevOffset);
        ctx.lineTo(Math.cos(e.aimAngle) * 420, -elevOffset + Math.sin(e.aimAngle) * 420);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, e.role === 'brute' ? e.slamRadius : e.radius + 10, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.78)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }

    // Golden rotating dizzy stars (stunned)
    if (e.stunTimer > 0) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = this.clock * 7 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(Math.cos(a) * 14 - 2.5, -elevOffset - e.radius - 14 + Math.sin(a) * 4.5 - 2.5, 5, 5);
      }
      ctx.restore();
    }

    // Pick sprite
    let sprite: HTMLCanvasElement;
    if (e.isBoss && e.bossId) {
      const pair = this.sprites.bosses[e.bossId];
      const frames = e.bossForm === 2 ? pair.form2 : pair.form1;
      sprite = frames[Math.floor(this.clock * 4 + e.animOffset) % frames.length];
    } else {
      const set = e.isElite ? this.sprites.enemiesElite[e.biomeId] : this.sprites.enemies[e.biomeId];
      sprite = set[Math.floor(this.clock * 5 + e.animOffset) % set.length];
    }

    const drawSize = e.isBoss ? e.radius * 2.75 : e.radius * 2.4;
    ctx.save();
    ctx.translate(towerShakeX * 0.6, -elevOffset);
    ctx.scale(e.squashX, e.squashY);
    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    if (e.hitFlash > 0) {
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-drawSize * 0.36, -drawSize * 0.36, drawSize * 0.72, drawSize * 0.72);
    }
    ctx.restore();

    // Non-boss HP bar when damaged (hidden while protected on standing tower)
    if (!e.isBoss && !onStandingTower && e.hp < e.maxHp) {
      const bw = e.isElite ? 42 : 30;
      const bh = 4;
      ctx.fillStyle = '#020617';
      ctx.fillRect(-bw / 2 - 1, -elevOffset - e.radius - 13, bw + 2, bh + 2);
      ctx.fillStyle = e.isElite ? '#f59e0b' : '#fb7185';
      ctx.fillRect(-bw / 2, -elevOffset - e.radius - 12, bw * clamp(e.hp / Math.max(1, e.maxHp), 0, 1), bh);
    }

    ctx.restore();
  }
}
