import { sound } from './audio';
import { ENEMY_ARCHETYPES, getBiomeBannerAccent, getBiomeForZone } from './biomes';
import {
  BOSS_DEFEAT_SLOWMO_DURATION,
  BOSS_DEFINITIONS,
  BOSS_TRANSFORM_DURATION,
  computeCutsceneCameraZoom,
  computeDualBeamAngles,
  computeTransformFillRatio,
  getBossDefForZone,
  getBossForm2HpFromForm1,
  getBossFormSpec,
  getBossMaxHp,
  getBossMinionSpecs,
  getBossPayout,
  getModeBossMultiplier,
  isBossZone,
  pointToSegmentDistance,
  shouldTriggerTransformation,
  type BossMinionSpec,
} from './bosses';
import {
  getMasteryDamageMultiplier,
  MASTERY_XP_BOSS_KILL,
  MASTERY_XP_ENEMY_KILL,
  MASTERY_XP_TOWER_BREAK,
  WEAPON_EVOLUTIONS,
} from './mastery';
import { getSpriteBank, type SpriteBank } from './sprites';
import { getSkinById } from './storage';
import { drawHeldWeapon } from './weaponSprites';
import type {
  BiomeId,
  BossCutsceneSnapshot,
  BossDefeatSnapshot,
  BossHudSnapshot,
  BossId,
  GameMode,
  GameScreen,
  HudSnapshot,
  SaveData,
  WeaponId,
} from './types';

const TILE_PX = 64;
const ARENA_COLS = 18;
const ARENA_ROWS = 11;
const ARENA_W = ARENA_COLS * TILE_PX; // 1152
const ARENA_H = ARENA_ROWS * TILE_PX; // 704

interface Obstacle {
  x: number;
  y: number;
  radius: number;
  bobOffset: number;
}

interface MagmaVent {
  x: number;
  y: number;
  timer: number;
  period: number;
  state: 'idle' | 'warn' | 'erupt';
}

interface Enemy {
  id: number;
  biomeId: BiomeId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  dropValue: number;
  isElite: boolean;
  role: 'chaser' | 'sniper' | 'brute';
  animTime: number;
  hitFlash: number;
  attackTimer: number;
  state: 'chase' | 'telegraph' | 'lunge' | 'recover';
  telegraphTimer: number;
  telegraphDuration: number;
  recoverTimer: number;
  aimAngle: number;
  shieldAngle: number;
  slamRadius: number;
  lungeVx: number;
  lungeVy: number;
  lungeTimer: number;
  knockVx: number;
  knockVy: number;
  orbitDir: number;
  weaponAngle: number;
  weaponType: 'claws' | 'rifle' | 'hammer_shield' | 'greatswords' | 'tri_cannon';
  weaponRecoil: number;
  bossSlashPending: boolean;
  slamVisualTimer: number;
  stunTimer: number;
  isBoss: boolean;
  bossId: BossId | null;
  bossForm: 1 | 2;
  bossForm1MaxHp: number;
  bossTransforming: boolean;
  bossInvulnerable: boolean;
  bossPattern: 'none' | 'frost_waves' | 'teleport_slash' | 'dual_beam' | 'bullet_ring';
  bossPatternStep: number;
  bossPatternTimer: number;
  bossTeleportX: number;
  bossTeleportY: number;
  bossBeamStartAngle: number;
  bossAuraTimer: number;
  bossSpecialCooldown: number;
  towerHp: number;
  towerMaxHp: number;
  towerCollapsed: boolean;
  towerShake: number;
  towerDropOffset: number;
  voidBurnTimer?: number;
  voidBurnTick?: number;
  voidBurnDmg?: number;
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
  hitPlayer: boolean;
  fromBoss: boolean;
}

interface ActiveBeam {
  bossEntityId: number;
  startAngle: number;
  elapsed: number;
  duration: number;
  sweepRad: number;
  length: number;
  width: number;
  color: string;
  coreColor: string;
  damage: number;
  hitCooldown: number;
}

interface BossAfterimage {
  x: number;
  y: number;
  bossId: BossId;
  form: 1 | 2;
  facing: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  fromPlayer: boolean;
  color: string;
  coreColor: string;
  pierce: number;
  hitIds: Set<number>;
  crescent?: boolean;
  voidBurnDmg?: number;
  homing?: boolean;
  pierceTowers?: boolean;
}

interface RailBeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  wide?: boolean;
}

interface BlackHoleVortex {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  strong?: boolean;
  implosionDmg?: number;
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
  age: number;
  magnetized: boolean;
}

interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  arc: number;
  life: number;
  maxLife: number;
  comboStep: number;
  color: string;
  coreColor: string;
  isShockwave?: boolean;
}

interface Afterimage {
  x: number;
  y: number;
  facing: number;
  life: number;
  maxLife: number;
  frame: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  colorIndex: number;
}

interface StarPoint {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onAddCryogons: (amount: number, source: 'drop' | 'bonus') => void;
  onRecordProgress: (zone: number, mode: GameMode, killsDelta: number) => boolean;
  onExtractionComplete: (bankedAmount: number, zone: number) => void;
  onDashPerformed: () => void;
  onCryogonsCollected: (amount: number) => void;
  onZoneCleared: (zonesClearedThisRun: number) => void;
  onBossDefeated: (mode: GameMode) => void;
  onMasteryXpGain?: (weaponId: WeaponId, xp: number) => void;
}

export class ZoneInfinityEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: SpriteBank;
  private callbacks: EngineCallbacks;
  private getSave: () => SaveData;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private hitStopTimer = 0;
  private hudEmitTimer = 0;

  private viewW = 1024;
  private viewH = 768;
  private dpr = 1;
  private camX = ARENA_W / 2;
  private camY = ARENA_H / 2;
  private renderScale = 1;

  // Game State
  private screen: GameScreen = 'TITLE_MENU';
  private mode: GameMode = 'normal';
  private zone = 1;
  private biomeId: BiomeId = 'glacier';
  private floorGrid: number[][] = [];
  private obstacles: Obstacle[] = [];
  private magmaVents: MagmaVent[] = [];

  // Run counters
  private currentWave = 1;
  private readonly totalWaves = 3;
  private enemiesTotal = 0;
  private enemiesToSpawn = 0;
  private spawnTimer = 0;
  private enemiesDefeatedRun = 0;
  private zonesClearedRun = 0;
  private cryogonsRun = 0;
  private cryogonsDropsRun = 0;
  private cryogonsBonusRun = 0;
  private unbankedCryogons = 0;
  private extractHeld = false;
  private extractHoldTimer = 0;
  private readonly extractHoldDuration = 1.5;
  private newRecord = false;
  private zoneTransitionState: 'none' | 'clearing' | 'warping' = 'none';
  private zoneTransitionTimer = 0;
  private wipeAlpha = 0;
  private bannerCounter = 0;
  private zoneBanner: HudSnapshot['zoneBanner'] = null;
  private bannerTimer = 0;

  // Player
  private player = {
    x: ARENA_W / 2,
    y: ARENA_H / 2,
    vx: 0,
    vy: 0,
    radius: 17,
    facing: 1,
    aimAngle: 0,
    hp: 100,
    maxHp: 100,
    animTime: 0,
    moving: false,
    invulnTimer: 0,
    hitFlash: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashCooldownMax: 1.35,
    dashVx: 0,
    dashVy: 0,
    afterimageTimer: 0,
    attackTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
    comboCount: 0,
    comboDisplayTimer: 0,
    bladeGlow: 0,
    overchargeTimer: 0,
    scytheHitCount: 0,
    bladeHitCount: 0,
    daggerSlashCount: 0,
  };
  private masteryDamageXpBuffer = 0;
  private overchargeSpawnTimer = 6.5;

  // Entities
  private nextEntityId = 1;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];
  private slashes: SlashEffect[] = [];
  private railBeams: RailBeamEffect[] = [];
  private vortexes: BlackHoleVortex[] = [];
  private afterimages: Afterimage[] = [];
  private bossAfterimages: BossAfterimage[] = [];
  private shockwaveRings: ShockwaveRing[] = [];
  private activeBeams: ActiveBeam[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private ambientMotes: AmbientMote[] = [];
  private stars: StarPoint[] = [];

  // Boss cutscene & slow-motion shatter state
  private bossGhostRatio = 1;
  private activeZoom = 1;
  private bossFlashAlpha = 0;
  private bossFlashColor = '#ffffff';
  private bossEventCounter = 0;
  private bossTransformState: {
    bossId: BossId;
    entityId: number;
    elapsed: number;
    duration: number;
    midBurstDone: boolean;
    bannerId: number;
  } | null = null;
  private bossDefeatState: {
    bossName: string;
    payout: number;
    accentHex: string;
    timer: number;
    duration: number;
    id: number;
  } | null = null;

  // Camera shake
  private shakeTime = 0;
  private shakeMag = 0;

  // Input state
  private moveVec = { x: 0, y: 0 };
  private keyVec = { x: 0, y: 0 };
  private attackHeld = false;
  private dashQueued = false;
  private pointerAimAngle: number | null = null;
  private keysDown = new Set<string>();

  // Title attract scene
  private attractBiomeTimer = 0;
  private attractBiomeList: BiomeId[] = ['glacier', 'obsidian', 'solar', 'necropolis', 'astral', 'infinity'];
  private attractBiomeIndex = 0;

  constructor(
    canvas: HTMLCanvasElement,
    getSave: () => SaveData,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.getSave = getSave;
    this.callbacks = callbacks;
    this.sprites = getSpriteBank();

    this.initStars();
    this.buildArena(1, true);
    this.handleResize();
    this.emitHud();
  }

  startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  handleResize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    this.viewW = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
    this.viewH = Math.max(240, Math.floor(rect?.height ?? window.innerHeight));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);

    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;

    // Fit arena cleanly on iPad landscape & desktops with comfortable margin for HUD
    const padX = 56;
    const padY = 104;
    const scaleX = (this.viewW - padX) / ARENA_W;
    const scaleY = (this.viewH - padY) / ARENA_H;
    this.renderScale = Math.max(0.55, Math.min(1.45, Math.min(scaleX, scaleY) * 1.06));
  }

  setJoystickInput(x: number, y: number): void {
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      this.moveVec.x = x / mag;
      this.moveVec.y = y / mag;
    } else {
      this.moveVec.x = x;
      this.moveVec.y = y;
    }
  }

  setAttackHeld(held: boolean): void {
    this.attackHeld = held;
    if (held && this.screen === 'PLAYING' && this.player.attackTimer <= 0) {
      this.performAttack();
    }
  }

  triggerDash(): void {
    if (this.screen !== 'PLAYING') return;
    this.dashQueued = true;
  }

  setKeyDown(code: string): void {
    this.keysDown.add(code);
    this.recomputeKeyVec();
    if (code === 'Space' || code === 'KeyJ') {
      this.setAttackHeld(true);
    } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
      this.triggerDash();
    }
  }

  setKeyUp(code: string): void {
    this.keysDown.delete(code);
    this.recomputeKeyVec();
    if (code === 'Space' || code === 'KeyJ') {
      this.setAttackHeld(this.keysDown.has('Space') || this.keysDown.has('KeyJ'));
    }
  }

  clearInputs(): void {
    this.keysDown.clear();
    this.keyVec.x = 0;
    this.keyVec.y = 0;
    this.moveVec.x = 0;
    this.moveVec.y = 0;
    this.attackHeld = false;
    this.dashQueued = false;
    this.pointerAimAngle = null;
  }

  private recomputeKeyVec(): void {
    let x = 0;
    let y = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) x -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) x += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) y -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) y += 1;
    const mag = Math.hypot(x, y);
    if (mag > 0) {
      x /= mag;
      y /= mag;
    }
    this.keyVec.x = x;
    this.keyVec.y = y;
  }

  setPointerAim(clientX: number, clientY: number | null): void {
    if (clientY === null) {
      this.pointerAimAngle = null;
      return;
    }
    const scale = this.renderScale * this.activeZoom;
    const worldX = (clientX - this.viewW / 2) / scale + this.camX;
    const worldY = (clientY - this.viewH / 2) / scale + this.camY;
    this.pointerAimAngle = Math.atan2(worldY - this.player.y, worldX - this.player.x);
  }

  private resetBossState(): void {
    this.bossGhostRatio = 1;
    this.activeZoom = 1;
    this.bossFlashAlpha = 0;
    this.bossTransformState = null;
    this.bossDefeatState = null;
    this.shockwaveRings = [];
    this.activeBeams = [];
    this.railBeams = [];
    this.vortexes = [];
    this.bossAfterimages = [];
  }

  // Test/verification helper (not wired to any UI)
  debugJumpToBossZone(zone: number): void {
    if (this.screen !== 'PLAYING') {
      this.startNewRun('normal');
    }
    this.beginZone(zone, false);
    this.player.hp = this.player.maxHp;
    this.player.invulnTimer = 1.5;
    this.enemies = [];
    this.enemiesToSpawn = 0;
    this.projectiles = [];
    this.shockwaveRings = [];
    this.activeBeams = [];
    this.bossAfterimages = [];
    this.currentWave = this.totalWaves;
    const bossDef = getBossDefForZone(zone);
    if (bossDef) {
      this.enemiesTotal = 1;
      this.spawnBoss(bossDef.id);
    } else {
      this.startSubWave(this.totalWaves);
    }
    this.wipeAlpha = 0;
    this.emitHud();
  }

  debugDamageActiveBoss(amount: number): void {
    const boss = this.enemies.find((e) => e.isBoss);
    if (!boss || boss.bossInvulnerable) return;
    this.damageEnemy(boss, amount, 0, true, 0);
    this.emitHud();
  }

  startNewRun(mode: GameMode): void {
    sound.unlock();
    this.clearInputs();
    const save = this.getSave();

    this.mode = mode;
    this.screen = 'PLAYING';
    this.zone = 1;
    this.enemiesDefeatedRun = 0;
    this.zonesClearedRun = 0;
    this.cryogonsRun = 0;
    this.cryogonsDropsRun = 0;
    this.cryogonsBonusRun = 0;
    this.unbankedCryogons = 0;
    this.extractHeld = false;
    this.extractHoldTimer = 0;
    this.newRecord = false;

    const skin = getSkinById(save.selectedSkin);
    const maxHp = Math.round((100 + save.upgrades.maxHp * 20) * skin.perks.maxHpMult);
    const dashCd = Math.max(0.45, 1.35 - save.upgrades.dashCd * 0.09);

    this.player.maxHp = maxHp;
    this.player.hp = maxHp;
    this.player.x = ARENA_W / 2;
    this.player.y = ARENA_H / 2 + 24;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = 1;
    this.player.aimAngle = 0;
    this.player.invulnTimer = 0.9;
    this.player.hitFlash = 0;
    this.player.dashTimer = 0;
    this.player.dashCooldown = 0;
    this.player.dashCooldownMax = dashCd;
    this.player.attackTimer = 0;
    this.player.comboStep = 0;
    this.player.comboCount = 0;
    this.player.comboDisplayTimer = 0;
    this.player.overchargeTimer = 0;
    this.overchargeSpawnTimer = 6.0;

    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.slashes = [];
    this.afterimages = [];
    this.particles = [];
    this.floatingTexts = [];
    this.resetBossState();

    this.camX = this.player.x;
    this.camY = this.player.y;
    this.zoneTransitionState = 'none';
    this.zoneTransitionTimer = 0;
    this.wipeAlpha = 0.85;

    this.beginZone(1, false);
    this.emitHud();
  }

  pauseGame(): void {
    if (this.screen !== 'PLAYING') return;
    this.screen = 'PAUSED';
    this.clearInputs();
    this.emitHud();
  }

  resumeGame(): void {
    if (this.screen !== 'PAUSED') return;
    this.screen = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  returnToTitle(): void {
    this.clearInputs();
    this.screen = 'TITLE_MENU';
    this.zone = 1;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.slashes = [];
    this.afterimages = [];
    this.floatingTexts = [];
    this.resetBossState();
    this.extractHeld = false;
    this.extractHoldTimer = 0;
    this.unbankedCryogons = 0;
    this.zoneBanner = null;
    this.attractBiomeIndex = 0;
    this.attractBiomeTimer = 0;
    this.buildArena(1, true);
    this.emitHud();
  }

  setExtractHeld(held: boolean): void {
    if (this.mode !== 'extraction' || this.screen !== 'PLAYING') {
      this.extractHeld = false;
      this.extractHoldTimer = 0;
      return;
    }
    this.extractHeld = held;
    if (!held) {
      this.extractHoldTimer = 0;
      this.emitHud();
    }
  }

  confirmExtractAndClaim(): void {
    if (this.mode !== 'extraction') return;
    // Sweep any remaining Cryogons on the arena floor into the extracted haul
    let groundCryogons = 0;
    for (const pk of this.pickups) {
      if (pk.kind === 'cryogon') groundCryogons += pk.value;
    }
    const totalBanked = this.unbankedCryogons + groundCryogons;
    this.unbankedCryogons = 0;
    this.extractHeld = false;
    this.extractHoldTimer = 0;
    this.clearInputs();

    if (groundCryogons > 0) {
      this.callbacks.onCryogonsCollected(groundCryogons);
    }
    if (totalBanked > 0) {
      this.callbacks.onAddCryogons(totalBanked, 'bonus');
    }
    this.callbacks.onRecordProgress(this.zone, 'extraction', 0);
    sound.playZoneClear();
    this.callbacks.onExtractionComplete(totalBanked, this.zone);
    this.returnToTitle();
  }

  pushDeeperNextZone(): void {
    if (this.screen !== 'EXTRACTION_CHOICE') return;
    sound.playButton();
    this.screen = 'PLAYING';
    this.zoneTransitionState = 'warping';
    this.zoneTransitionTimer = 0.45;
    this.emitHud();
  }

  private getModeMultiplier(): number {
    if (this.mode === 'extraction') return 2.5;
    if (this.mode === 'nightmare') return 2;
    return 1;
  }

  private getSubWaveCount(zoneNum: number, waveNum: number): number {
    const base =
      waveNum === 1
        ? 4 + Math.floor(zoneNum * 1.15)
        : waveNum === 2
          ? 5 + Math.floor(zoneNum * 1.35)
          : 5 + Math.floor(zoneNum * 1.5);
    return Math.min(waveNum === 3 ? 18 : waveNum === 2 ? 16 : 14, base);
  }

  private startSubWave(waveNum: number): void {
    this.currentWave = waveNum;
    const biome = getBiomeForZone(this.zone);
    const bossDef = waveNum === this.totalWaves ? getBossDefForZone(this.zone) : null;
    const hasBoss = Boolean(bossDef);
    const count = this.getSubWaveCount(this.zone, waveNum);
    this.enemiesTotal = count + (hasBoss ? 1 : 0);
    this.enemiesToSpawn = count;
    this.spawnTimer = 0.25;

    if (bossDef) {
      this.spawnBoss(bossDef.id);
    }

    const initialBurst = Math.min(
      this.enemiesToSpawn,
      (hasBoss ? 2 : 3) + Math.min(3, Math.floor(this.zone / 3))
    );
    for (let i = 0; i < initialBurst; i++) {
      this.spawnEnemy(false);
      this.enemiesToSpawn -= 1;
    }

    if (waveNum > 1) {
      const heal = Math.round(this.player.maxHp * 0.06);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      sound.playButton();
      this.showBanner(
        bossDef ? `${bossDef.form1.name}` : `WAVE ${waveNum}/${this.totalWaves}`,
        bossDef
          ? `${bossDef.form1.title} Awakens!`
          : `${biome.name} · Reinforcements Arriving`,
        bossDef
          ? 'amber'
          : this.mode === 'nightmare'
            ? 'crimson'
            : getBiomeBannerAccent(biome.id)
      );
    }
    this.emitHud();
  }

  private beginZone(zoneNum: number, grantClearRecord: boolean): void {
    this.zone = zoneNum;
    this.currentWave = 1;
    const biome = getBiomeForZone(zoneNum);
    this.biomeId = biome.id;

    this.buildArena(zoneNum, false);

    // Reposition player to safe center
    this.player.x = ARENA_W / 2;
    this.player.y = ARENA_H / 2 + 12;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.85);
    this.camX = this.player.x;
    this.camY = this.player.y;

    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.afterimages = [];
    this.resetBossState();

    const hasBoss = isBossZone(zoneNum);

    if (grantClearRecord) {
      const hitRecord = this.callbacks.onRecordProgress(zoneNum, this.mode, 0);
      if (hitRecord) this.newRecord = true;
    } else {
      const hitRecord = this.callbacks.onRecordProgress(zoneNum, this.mode, 0);
      if (hitRecord && this.zone > 1) this.newRecord = true;
    }

    const isInfinite = zoneNum >= 12;
    this.showBanner(
      isInfinite && zoneNum === 12
        ? 'ZONE 12+: INFINITE MODE'
        : `ZONE ${zoneNum} · WAVE 1/${this.totalWaves}`,
      isInfinite
        ? `Infinity Space · ${this.mode === 'nightmare' ? 'Nightmare 2x' : 'Endless Scaling'}`
        : `${biome.name}${hasBoss ? ' · Guardian on Wave 3' : ''}`,
      this.mode === 'nightmare' ? 'crimson' : getBiomeBannerAccent(biome.id)
    );

    this.startSubWave(1);
    this.overchargeSpawnTimer = 5.5;

    this.emitHud();
  }

  private showBanner(
    title: string,
    subtitle: string,
    accent: 'cyan' | 'purple' | 'amber' | 'emerald' | 'gold' | 'magenta' | 'crimson'
  ): void {
    this.bannerCounter += 1;
    this.zoneBanner = {
      title,
      subtitle,
      accent,
      id: this.bannerCounter,
    };
    this.bannerTimer = 2.15;
  }

  private initStars(): void {
    this.stars = [];
    for (let i = 0; i < 120; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        size: Math.random() > 0.8 ? 3 : Math.random() > 0.4 ? 2 : 1,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 2.2,
        color:
          Math.random() > 0.8
            ? '#f0abfc'
            : Math.random() > 0.5
              ? '#7dd3fc'
              : '#e2e8f0',
      });
    }
  }

  private buildArena(zoneNum: number, isTitleScene: boolean): void {
    const biome = getBiomeForZone(zoneNum);
    this.biomeId = biome.id;

    // Seeded floor grid variation
    this.floorGrid = [];
    for (let r = 0; r < ARENA_ROWS; r++) {
      const row: number[] = [];
      for (let c = 0; c < ARENA_COLS; c++) {
        const hash = Math.abs(Math.sin((r * 13 + c * 31 + zoneNum * 17) * 12.9898) * 43758.5453);
        const frac = hash - Math.floor(hash);
        const tileIdx = frac > 0.86 ? 3 : frac > 0.7 ? 2 : frac > 0.46 ? 1 : 0;
        row.push(tileIdx);
      }
      this.floorGrid.push(row);
    }

    // Symmetrical tactical obstacles (leave generous center & lanes for movement)
    this.obstacles = [];
    const layoutIndex = zoneNum % 3;
    const cx = ARENA_W / 2;
    const cy = ARENA_H / 2;

    if (isTitleScene) {
      const spots = [
        [cx - 320, cy - 170],
        [cx + 320, cy - 170],
        [cx - 360, cy + 160],
        [cx + 360, cy + 160],
      ];
      spots.forEach(([x, y], idx) => {
        this.obstacles.push({ x, y, radius: 26, bobOffset: idx * 1.4 });
      });
    } else if (layoutIndex === 1) {
      const spots = [
        [cx - 280, cy - 165],
        [cx + 280, cy - 165],
        [cx - 280, cy + 165],
        [cx + 280, cy + 165],
      ];
      spots.forEach(([x, y], idx) => {
        this.obstacles.push({ x, y, radius: 25, bobOffset: idx * 1.5 });
      });
    } else if (layoutIndex === 2) {
      const spots = [
        [cx - 370, cy],
        [cx + 370, cy],
        [cx, cy - 210],
        [cx, cy + 210],
      ];
      spots.forEach(([x, y], idx) => {
        this.obstacles.push({ x, y, radius: 25, bobOffset: idx * 1.2 });
      });
    } else {
      const spots = [
        [cx - 320, cy - 170],
        [cx + 320, cy - 170],
        [cx, cy + 190],
      ];
      spots.forEach(([x, y], idx) => {
        this.obstacles.push({ x, y, radius: 26, bobOffset: idx * 1.1 });
      });
    }

    // Magma vents only in Solar Core
    this.magmaVents = [];
    if (biome.id === 'solar' && !isTitleScene) {
      const ventSpots = [
        [cx - 175, cy - 95],
        [cx + 175, cy + 95],
        [cx + 175, cy - 95],
        [cx - 175, cy + 95],
      ];
      ventSpots.forEach(([x, y], idx) => {
        this.magmaVents.push({
          x,
          y,
          timer: idx * 1.35,
          period: 5.5,
          state: 'idle',
        });
      });
    }

    // Re-seed ambient biome particles
    this.ambientMotes = [];
    const moteCount = biome.id === 'infinity' ? 38 : 28;
    for (let i = 0; i < moteCount; i++) {
      this.ambientMotes.push({
        x: Math.random() * ARENA_W,
        y: Math.random() * ARENA_H,
        vx: biome.id === 'glacier' ? -22 - Math.random() * 18 : (Math.random() - 0.5) * 18,
        vy:
          biome.id === 'solar'
            ? -26 - Math.random() * 24
            : biome.id === 'glacier'
              ? 32 + Math.random() * 28
              : (Math.random() - 0.5) * 14,
        size: Math.random() > 0.65 ? 4 : 3,
        alpha: 0.35 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        colorIndex: i % 2,
      });
    }

    // Populate title scene patrol enemies
    if (isTitleScene) {
      this.player.x = cx;
      this.player.y = cy + 16;
      this.player.facing = 1;
      this.camX = cx;
      this.camY = cy;
      this.enemies = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        this.enemies.push({
          id: this.nextEntityId++,
          biomeId: biome.id,
          x: cx + Math.cos(ang) * 260,
          y: cy + Math.sin(ang) * 155,
          vx: 0,
          vy: 0,
          radius: 18,
          hp: 50,
          maxHp: 50,
          speed: 35,
          damage: 0,
          dropValue: 0,
          isElite: false,
          role: 'chaser',
          animTime: Math.random() * 4,
          hitFlash: 0,
          attackTimer: 99,
          state: 'chase',
          telegraphTimer: 0,
          telegraphDuration: 0.6,
          recoverTimer: 0,
          aimAngle: 0,
          shieldAngle: 0,
          slamRadius: 96,
          lungeVx: 0,
          lungeVy: 0,
          lungeTimer: 0,
          knockVx: 0,
          knockVy: 0,
          orbitDir: i % 2 === 0 ? 1 : -1,
          weaponAngle: Math.atan2(cy + 16 - (cy + Math.sin(ang) * 155), cx - (cx + Math.cos(ang) * 260)),
          weaponType: i % 3 === 1 ? 'rifle' : i % 3 === 2 ? 'hammer_shield' : 'claws',
          weaponRecoil: 0,
          bossSlashPending: false,
          slamVisualTimer: 0,
          stunTimer: 0,
          isBoss: false,
          bossId: null,
          bossForm: 1,
          bossForm1MaxHp: 0,
          bossTransforming: false,
          bossInvulnerable: false,
          bossPattern: 'none',
          bossPatternStep: 0,
          bossPatternTimer: 0,
          bossTeleportX: 0,
          bossTeleportY: 0,
          bossBeamStartAngle: 0,
          bossAuraTimer: 0,
          bossSpecialCooldown: 0,
          towerHp: 0,
          towerMaxHp: 0,
          towerCollapsed: true,
          towerShake: 0,
          towerDropOffset: 0,
        });
      }
    }
  }

  private spawnEnemy(isElite: boolean): void {
    const archetype = ENEMY_ARCHETYPES[this.biomeId];
    const modeMult = this.getModeMultiplier();
    const isNightmare = this.mode === 'nightmare';

    // Pick a spawn point along the arena perimeter away from the player
    let sx = 80;
    let sy = 80;
    for (let attempt = 0; attempt < 16; attempt++) {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) {
        sx = 70 + Math.random() * (ARENA_W - 140);
        sy = 58;
      } else if (side === 1) {
        sx = 70 + Math.random() * (ARENA_W - 140);
        sy = ARENA_H - 58;
      } else if (side === 2) {
        sx = 58;
        sy = 70 + Math.random() * (ARENA_H - 140);
      } else {
        sx = ARENA_W - 58;
        sy = 70 + Math.random() * (ARENA_H - 140);
      }
      if (Math.hypot(sx - this.player.x, sy - this.player.y) > 220) break;
    }

    // Pick smart enemy role based on zone progression & wave mix
    const z = this.zone;
    let role: 'chaser' | 'sniper' | 'brute' = 'chaser';
    if (isElite) {
      role = z >= 6 ? 'sniper' : 'chaser';
    } else if (z === 1) {
      role = 'chaser';
    } else if (z === 2) {
      role = Math.random() < 0.3 ? 'sniper' : 'chaser';
    } else {
      const roll = Math.random();
      const bruteChance = z >= 6 ? 0.28 : 0.22;
      const sniperChance = z >= 6 ? 0.36 : 0.32;
      if (roll < bruteChance) role = 'brute';
      else if (roll < bruteChance + sniperChance) role = 'sniper';
      else role = 'chaser';
    }

    const weaponType: Enemy['weaponType'] = isElite
      ? z >= 6
        ? 'tri_cannon'
        : 'greatswords'
      : role === 'brute'
        ? 'hammer_shield'
        : role === 'sniper'
          ? 'rifle'
          : 'claws';

    // "Mid-Hard" sweet spot scaling: 1.22x HP & Damage per Zone
    const zoneScale = Math.pow(1.22, Math.max(0, z - 1));
    const spdScale = Math.min(1.55, 1 + (z - 1) * 0.038);

    const roleHpMult = isElite
      ? 1.55
      : role === 'brute'
        ? 1.65
        : role === 'sniper'
          ? 0.88
          : 0.96;
    const roleSpdMult = isElite
      ? z >= 6
        ? 0.78
        : 0.94
      : role === 'brute'
        ? 0.72
        : role === 'sniper'
          ? 0.94
          : 1.18;
    const roleDmgMult = isElite
      ? 1.25
      : role === 'brute'
        ? 1.22
        : role === 'sniper'
          ? 1.05
          : 0.95;

    const isExtraction = this.mode === 'extraction';
    const eliteHpMult = isElite ? 2.85 : 1;
    const modeHpMult = isNightmare ? 1.55 : isExtraction ? 1.2 : 1;
    const modeSpdMult = isNightmare ? 1.2 : isExtraction ? 1.2 : 1;
    const modeDmgMult = isNightmare ? 1.4 : isExtraction ? 1.2 : 1;

    const maxHp = Math.round(
      archetype.baseHp * roleHpMult * zoneScale * eliteHpMult * modeHpMult
    );
    const speed =
      archetype.baseSpeed * roleSpdMult * spdScale * modeSpdMult * (isElite ? 0.9 : 1);
    const damage = Math.round(
      archetype.baseDamage * roleDmgMult * zoneScale * modeDmgMult * (isElite ? 1.2 : 1)
    );

    const save = this.getSave();
    const skin = getSkinById(save.selectedSkin);
    const rawDrop = isElite
      ? 25 * this.zone * modeMult
      : Math.floor((3 + (this.zone - 1) * 1.5) * modeMult);
    const dropValue = Math.max(1, Math.round(rawDrop * skin.perks.cryogonBonusMult));

    const radius = isElite
      ? archetype.radius * 1.45
      : role === 'brute'
        ? archetype.radius * 1.22
        : archetype.radius;

    const initAngle = Math.atan2(this.player.y - sy, this.player.x - sx);
    this.enemies.push({
      id: this.nextEntityId++,
      biomeId: this.biomeId,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius,
      hp: maxHp,
      maxHp,
      speed,
      damage,
      dropValue,
      isElite,
      role,
      animTime: Math.random() * 5,
      hitFlash: 0,
      attackTimer: role === 'sniper' ? 0.9 + Math.random() * 0.8 : 1.0 + Math.random() * 0.9,
      state: 'chase',
      telegraphTimer: 0,
      telegraphDuration: 0.6,
      recoverTimer: 0,
      aimAngle: initAngle,
      shieldAngle: initAngle,
      slamRadius: isElite ? 128 : 96,
      lungeVx: 0,
      lungeVy: 0,
      lungeTimer: 0,
      knockVx: 0,
      knockVy: 0,
      orbitDir: Math.random() > 0.5 ? 1 : -1,
      weaponAngle: initAngle,
      weaponType,
      weaponRecoil: 0,
      bossSlashPending: false,
      slamVisualTimer: 0,
      stunTimer: 0,
      isBoss: false,
      bossId: null,
      bossForm: 1,
      bossForm1MaxHp: 0,
      bossTransforming: false,
      bossInvulnerable: false,
      bossPattern: 'none',
      bossPatternStep: 0,
      bossPatternTimer: 0,
      bossTeleportX: 0,
      bossTeleportY: 0,
      bossBeamStartAngle: 0,
      bossAuraTimer: 0,
      bossSpecialCooldown: 0,
      towerHp: role === 'sniper' ? Math.round(maxHp * 0.9) : 0,
      towerMaxHp: role === 'sniper' ? Math.round(maxHp * 0.9) : 0,
      towerCollapsed: role !== 'sniper',
      towerShake: 0,
      towerDropOffset: role === 'sniper' ? 34 : 0,
    });

    // Spawn rift burst particles
    const biome = getBiomeForZone(this.zone);
    this.spawnBurst(
      sx,
      sy,
      isNightmare ? '#fb7185' : role === 'brute' ? '#f59e0b' : role === 'sniper' ? '#e879f9' : biome.accentColor,
      isElite ? 16 : 8,
      95
    );
  }

  private spawnBoss(bossId: BossId): void {
    const def = BOSS_DEFINITIONS[bossId];
    const modeMult = getModeBossMultiplier(this.mode);
    const zoneScale = Math.pow(1.18, Math.max(0, this.zone - 1));
    const form1MaxHp = getBossMaxHp(bossId, this.zone, this.mode, 1);
    const speed = def.form1Speed * Math.min(1.4, 1 + (this.zone - 3) * 0.025) * modeMult.spd;
    const damage = Math.round(def.form1Damage * zoneScale * modeMult.dmg);

    const sx = ARENA_W / 2;
    const sy = this.player.y < ARENA_H * 0.45 ? ARENA_H - 156 : 152;
    const initAngle = Math.atan2(this.player.y - sy, this.player.x - sx);
    const role: Enemy['role'] =
      bossId === 'helios' || bossId === 'omega' || bossId === 'malakor'
        ? 'sniper'
        : 'chaser';
    const weaponType: Enemy['weaponType'] =
      bossId === 'helios' || bossId === 'omega' || bossId === 'malakor'
        ? 'tri_cannon'
        : 'greatswords';

    this.bossGhostRatio = 1;
    this.enemies.push({
      id: this.nextEntityId++,
      biomeId: def.biomeId,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius: def.radius,
      hp: form1MaxHp,
      maxHp: form1MaxHp,
      speed,
      damage,
      dropValue: getBossPayout(
        bossId,
        this.zone,
        this.mode,
        getSkinById(this.getSave().selectedSkin).perks.cryogonBonusMult
      ),
      isElite: true,
      role,
      animTime: 0,
      hitFlash: 0,
      attackTimer: 1.35,
      state: 'chase',
      telegraphTimer: 0,
      telegraphDuration: 0.65,
      recoverTimer: 0,
      aimAngle: initAngle,
      shieldAngle: initAngle,
      slamRadius: 145,
      lungeVx: 0,
      lungeVy: 0,
      lungeTimer: 0,
      knockVx: 0,
      knockVy: 0,
      orbitDir: Math.random() > 0.5 ? 1 : -1,
      weaponAngle: initAngle,
      weaponType,
      weaponRecoil: 0,
      bossSlashPending: false,
      slamVisualTimer: 0,
      stunTimer: 0,
      isBoss: true,
      bossId,
      bossForm: 1,
      bossForm1MaxHp: form1MaxHp,
      bossTransforming: false,
      bossInvulnerable: false,
      bossPattern: 'none',
      bossPatternStep: 0,
      bossPatternTimer: 0,
      bossTeleportX: sx,
      bossTeleportY: sy,
      bossBeamStartAngle: initAngle,
      bossAuraTimer: 0,
      bossSpecialCooldown: 2.2,
      towerHp: 0,
      towerMaxHp: 0,
      towerCollapsed: true,
      towerShake: 0,
      towerDropOffset: 0,
    });

    this.shockwaveRings.push({
      x: sx,
      y: sy,
      radius: 18,
      maxRadius: 210,
      speed: 360,
      thickness: 8,
      color: def.form1.accentHex,
      coreColor: def.form1.coreHex,
      damage: 0,
      hitPlayer: true,
      fromBoss: true,
    });
    this.spawnBurst(sx, sy, def.form1.accentHex, 26, 210);
    this.spawnBurst(sx, sy, def.form1.coreHex, 14, 150);
    this.addShake(8, 0.25);
  }

  private spawnBossMinion(spec: BossMinionSpec, bossX: number, bossY: number, angleOffset: number): void {
    const archetype = ENEMY_ARCHETYPES[spec.biomeId];
    const modeMult = this.getModeMultiplier();
    const isNightmare = this.mode === 'nightmare';
    const isExtraction = this.mode === 'extraction';

    let sx = bossX + Math.cos(angleOffset) * 140;
    let sy = bossY + Math.sin(angleOffset) * 120;
    sx = Math.max(72, Math.min(ARENA_W - 72, sx));
    sy = Math.max(72, Math.min(ARENA_H - 72, sy));
    if (Math.hypot(sx - this.player.x, sy - this.player.y) < 130) {
      const pushAng = Math.atan2(sy - this.player.y, sx - this.player.x);
      sx = Math.max(72, Math.min(ARENA_W - 72, this.player.x + Math.cos(pushAng) * 165));
      sy = Math.max(72, Math.min(ARENA_H - 72, this.player.y + Math.sin(pushAng) * 165));
    }

    const z = this.zone;
    const zoneScale = Math.pow(1.2, Math.max(0, z - 1));
    const spdScale = Math.min(1.48, 1 + (z - 1) * 0.035);
    const roleHpMult = spec.role === 'brute' ? 1.45 : spec.role === 'sniper' ? 0.85 : 0.95;
    const roleSpdMult = spec.role === 'brute' ? 0.78 : spec.role === 'sniper' ? 0.96 : 1.18;
    const eliteHpMult = spec.isElite ? 1.85 : 1;
    const modeHpMult = isNightmare ? 1.4 : isExtraction ? 1.15 : 1;
    const modeDmgMult = isNightmare ? 1.3 : isExtraction ? 1.15 : 1;

    const maxHp = Math.round(archetype.baseHp * roleHpMult * zoneScale * eliteHpMult * modeHpMult);
    const speed = archetype.baseSpeed * roleSpdMult * spdScale * (isNightmare ? 1.16 : 1);
    const damage = Math.round(archetype.baseDamage * zoneScale * modeDmgMult * (spec.isElite ? 1.12 : 0.92));
    const weaponType: Enemy['weaponType'] = spec.isElite
      ? spec.role === 'sniper'
        ? 'tri_cannon'
        : 'greatswords'
      : spec.role === 'brute'
        ? 'hammer_shield'
        : spec.role === 'sniper'
          ? 'rifle'
          : 'claws';
    const radius = spec.isElite
      ? archetype.radius * 1.32
      : spec.role === 'brute'
        ? archetype.radius * 1.18
        : archetype.radius;

    const initAngle = Math.atan2(this.player.y - sy, this.player.x - sx);
    const save = this.getSave();
    const skin = getSkinById(save.selectedSkin);

    this.enemies.push({
      id: this.nextEntityId++,
      biomeId: spec.biomeId,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius,
      hp: maxHp,
      maxHp,
      speed,
      damage,
      dropValue: Math.max(
        3,
        Math.round((spec.isElite ? 14 : 6) * modeMult * skin.perks.cryogonBonusMult)
      ),
      isElite: spec.isElite,
      role: spec.role,
      animTime: Math.random() * 5,
      hitFlash: 0,
      attackTimer: 1.35 + Math.random() * 0.7,
      state: 'chase',
      telegraphTimer: 0,
      telegraphDuration: 0.6,
      recoverTimer: 0,
      aimAngle: initAngle,
      shieldAngle: initAngle,
      slamRadius: spec.isElite ? 116 : 92,
      lungeVx: 0,
      lungeVy: 0,
      lungeTimer: 0,
      knockVx: 0,
      knockVy: 0,
      orbitDir: Math.random() > 0.5 ? 1 : -1,
      weaponAngle: initAngle,
      weaponType,
      weaponRecoil: 0,
      bossSlashPending: false,
      slamVisualTimer: 0,
      stunTimer: 0,
      isBoss: false,
      bossId: null,
      bossForm: 1,
      bossForm1MaxHp: 0,
      bossTransforming: false,
      bossInvulnerable: false,
      bossPattern: 'none',
      bossPatternStep: 0,
      bossPatternTimer: 0,
      bossTeleportX: 0,
      bossTeleportY: 0,
      bossBeamStartAngle: 0,
      bossAuraTimer: 0,
      bossSpecialCooldown: 0,
      towerHp: spec.role === 'sniper' ? Math.round(maxHp * 0.9) : 0,
      towerMaxHp: spec.role === 'sniper' ? Math.round(maxHp * 0.9) : 0,
      towerCollapsed: spec.role !== 'sniper',
      towerShake: 0,
      towerDropOffset: spec.role === 'sniper' ? 34 : 0,
    });

    this.enemiesTotal += 1;
    const biomeColor = spec.biomeId === 'glacier'
      ? '#38bdf8'
      : spec.biomeId === 'obsidian'
        ? '#c084fc'
        : spec.biomeId === 'solar'
          ? '#fb923c'
          : '#f472b6';
    this.spawnBurst(sx, sy, biomeColor, 16, 150);
    this.shockwaveRings.push({
      x: sx,
      y: sy,
      radius: 8,
      maxRadius: 68,
      speed: 220,
      thickness: 5,
      color: biomeColor,
      coreColor: '#ffffff',
      damage: 0,
      hitPlayer: true,
      fromBoss: true,
    });
  }

  private performAttack(): void {
    const save = this.getSave();
    const skin = getSkinById(save.selectedSkin);
    const weaponId = save.selectedWeapon;

    // Smart aim assist: farther reach for ranged Void Scatter Blaster
    let angle = this.player.facing >= 0 ? 0 : Math.PI;
    const moveMag = Math.hypot(this.moveVec.x + this.keyVec.x, this.moveVec.y + this.keyVec.y);
    if (this.pointerAimAngle !== null && moveMag < 0.15) {
      angle = this.pointerAimAngle;
    } else if (moveMag > 0.15) {
      angle = Math.atan2(this.moveVec.y + this.keyVec.y, this.moveVec.x + this.keyVec.x);
    }

    let nearestEnemy: Enemy | null = null;
    let nearestDist =
      weaponId === 'singularity_rail'
        ? 640
        : weaponId === 'scatter_blaster'
          ? 420
          : weaponId === 'nova_starblade'
            ? 340
            : 255;
    for (const enemy of this.enemies) {
      const d = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestEnemy = enemy;
      }
    }
    if (nearestEnemy) {
      angle = Math.atan2(nearestEnemy.y - this.player.y, nearestEnemy.x - this.player.x);
    }

    this.player.aimAngle = angle;
    this.player.facing = Math.cos(angle) >= 0 ? 1 : -1;

    const overchargeSpeedMult = this.player.overchargeTimer > 0 ? 0.66 : 1;
    const step = this.player.comboStep;
    this.player.comboStep = (this.player.comboStep + 1) % 3;
    this.player.comboResetTimer = 0.65;
    this.player.bladeGlow = 0.25;

    const masteryEntry = save.weaponMastery?.[weaponId];
    const isEvolved = Boolean(masteryEntry?.evolved);
    const evoDef = isEvolved ? WEAPON_EVOLUTIONS[weaponId] : null;
    const masteryDmgMult = getMasteryDamageMultiplier(masteryEntry, false);
    const baseDmg = Math.round(
      (26 + save.upgrades.bladeDmg * 8) * skin.perks.damageMult * masteryDmgMult
    );
    const critChance = 0.1 + save.upgrades.critChance * 0.06;

    // 1. TWIN FROST DAGGERS: +35% attack speed & forward dash-step on every slash
    //    Evolved (Phantom Blizzard Fangs): +20% more atk spd & Shadow Clone ice dagger every 5th slash
    if (weaponId === 'twin_daggers') {
      this.player.attackTimer = (isEvolved ? 0.146 : 0.175) * overchargeSpeedMult;
      const dashStepDist = isEvolved ? 24 : 20;
      this.afterimages.push({
        x: this.player.x,
        y: this.player.y,
        facing: this.player.facing,
        life: 0.16,
        maxLife: 0.16,
        frame: 1,
      });
      this.player.x += Math.cos(angle) * dashStepDist;
      this.player.y += Math.sin(angle) * dashStepDist;
      this.clampEntityToArena(this.player);

      const slashRadius = isEvolved ? 90 : 78;
      const slashArc = Math.PI * (isEvolved ? 0.8 : 0.72);
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle: angle + (step % 2 === 0 ? 0.16 : -0.16),
        radius: slashRadius,
        arc: slashArc,
        life: 0.12,
        maxLife: 0.12,
        comboStep: step,
        color: isEvolved ? '#67e8f9' : '#22d3ee',
        coreColor: '#ffffff',
      });
      sound.playDaggerSlash(step);

      if (isEvolved) {
        this.player.daggerSlashCount += 1;
        if (this.player.daggerSlashCount % 5 === 0) {
          this.projectiles.push({
            x: this.player.x + Math.cos(angle) * 24,
            y: this.player.y + Math.sin(angle) * 24,
            vx: Math.cos(angle) * 680,
            vy: Math.sin(angle) * 680,
            radius: 14,
            damage: Math.round(baseDmg * 1.15),
            life: 0.62,
            maxLife: 0.62,
            fromPlayer: true,
            color: '#67e8f9',
            coreColor: '#ffffff',
            pierce: 4,
            hitIds: new Set(),
            crescent: true,
          });
          this.spawnBurst(this.player.x, this.player.y, '#a5f3fc', 7, 140);
        }
      }

      let hitAny = false;
      let critAny = false;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > slashRadius + e.radius) continue;
        const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - angle));
        if (diff <= slashArc / 2 + 0.25 || dist < e.radius + 24) {
          const isCrit = Math.random() < critChance + 0.08;
          const dmg = Math.round(baseDmg * 0.88 * (isCrit ? 1.75 : 1));
          this.damageEnemy(e, dmg, angle, isCrit, 120);
          hitAny = true;
          if (isCrit) critAny = true;
        }
      }
      if (hitAny) {
        sound.playHit(critAny);
        this.hitStopTimer = critAny ? 0.025 : 0.014;
        this.addShake(critAny ? 4.5 : 2.5, 0.08);
      }
      return;
    }

    // 2. VOID SCATTER BLASTER: 3-bolt ranged plasma shotgun spread
    //    Evolved (Abyssal Rift Cannon): 5-bolt spread + void burn DoT
    if (weaponId === 'scatter_blaster') {
      this.player.attackTimer = 0.42 * overchargeSpeedMult;
      const spreadAngles = isEvolved ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.21, 0, 0.21];
      const muzzleX = this.player.x + Math.cos(angle) * 26;
      const muzzleY = this.player.y + Math.sin(angle) * 26;

      for (const offset of spreadAngles) {
        const shotAng = angle + offset;
        this.projectiles.push({
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(shotAng) * (isEvolved ? 610 : 560),
          vy: Math.sin(shotAng) * (isEvolved ? 610 : 560),
          radius: isEvolved ? 11 : 10,
          damage: Math.round(baseDmg * 0.62),
          life: 0.72,
          maxLife: 0.72,
          fromPlayer: true,
          color: isEvolved ? '#e879f9' : '#a855f7',
          coreColor: '#faf5ff',
          pierce: isEvolved ? 2 : 1,
          hitIds: new Set(),
          voidBurnDmg: isEvolved ? Math.max(4, Math.round(baseDmg * 0.24)) : undefined,
        });
      }
      // Subtle shotgun recoil kick
      this.player.x -= Math.cos(angle) * 6;
      this.player.y -= Math.sin(angle) * 6;
      this.clampEntityToArena(this.player);

      this.spawnBurst(muzzleX, muzzleY, isEvolved ? '#f0abfc' : '#e879f9', isEvolved ? 12 : 8, 175);
      sound.playBlasterShot();
      this.addShake(3.2, 0.09);
      return;
    }

    // 3. SOLAR GRAVITY HAMMER: Massive glowing AoE shockwave + stun slam
    //    Evolved (Supernova Quake Maul): +30% shockwave radius + secondary Solar Eruption ring
    if (weaponId === 'solar_hammer') {
      this.player.attackTimer = 0.56 * overchargeSpeedMult;
      const slamX = this.player.x + Math.cos(angle) * 28;
      const slamY = this.player.y + Math.sin(angle) * 28;
      const shockRadius = isEvolved ? Math.round(152 * 1.3) : 152;

      this.slashes.push({
        x: slamX,
        y: slamY,
        angle: 0,
        radius: shockRadius,
        arc: Math.PI * 2,
        life: 0.34,
        maxLife: 0.34,
        comboStep: 2,
        color: isEvolved ? '#facc15' : '#f97316',
        coreColor: isEvolved ? '#ffffff' : '#fef08a',
        isShockwave: true,
      });

      if (isEvolved) {
        this.shockwaveRings.push({
          x: slamX,
          y: slamY,
          radius: 18,
          maxRadius: Math.round(shockRadius * 1.25),
          speed: 440,
          thickness: 10,
          color: '#fb923c',
          coreColor: '#fef08a',
          damage: 0,
          hitPlayer: true,
          fromBoss: false,
        });
      }

      sound.playHammerSlam();
      this.spawnBurst(slamX, slamY, isEvolved ? '#fde047' : '#fb923c', isEvolved ? 30 : 22, 260);
      this.addShake(isEvolved ? 11 : 9, 0.21);

      let hitAny = false;
      let critAny = false;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const dist = Math.hypot(e.x - slamX, e.y - slamY);
        if (dist <= shockRadius + e.radius) {
          const isCrit = Math.random() < critChance;
          const dmg = Math.round(baseDmg * 1.92 * (isCrit ? 1.75 : 1));
          const pushAng = Math.atan2(e.y - slamY, e.x - slamX);
          this.damageEnemy(e, dmg, pushAng, isCrit, 310);
          // Briefly stun nearby enemies (cancel telegraphs/lunges!)
          const stunDur = e.isElite ? 0.65 : isEvolved ? 1.25 : 1.05;
          e.stunTimer = Math.max(e.stunTimer, stunDur);
          if (e.state === 'telegraph') {
            e.state = 'chase';
          }
          hitAny = true;
          if (isCrit) critAny = true;
        } else if (isEvolved && dist <= shockRadius * 1.28 + e.radius) {
          // Secondary Solar Eruption outer ring damage
          const pushAng = Math.atan2(e.y - slamY, e.x - slamX);
          this.damageEnemy(e, Math.round(baseDmg * 0.78), pushAng, false, 180);
          hitAny = true;
        }
      }
      if (hitAny) {
        sound.playHit(critAny);
        this.hitStopTimer = 0.05;
      }
      return;
    }

    // 3b. SOULREAPER SCYTHE (Necropolis Crypt): Wide spectral emerald arc + steals +5 HP every 3rd hit
    //     Evolved (Eternal Lich Harvester): +8 HP every 2nd hit + kills spawn homing emerald wisp
    if (weaponId === 'soulreaper_scythe') {
      this.player.attackTimer = 0.34 * overchargeSpeedMult;
      this.player.x += Math.cos(angle) * 8;
      this.player.y += Math.sin(angle) * 8;
      this.clampEntityToArena(this.player);

      const slashRadius = isEvolved ? 132 : 116;
      const slashArc = Math.PI * (isEvolved ? 1.32 : 1.2);
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle,
        radius: slashRadius,
        arc: slashArc,
        life: 0.22,
        maxLife: 0.22,
        comboStep: 2,
        color: isEvolved ? '#34d399' : '#10b981',
        coreColor: isEvolved ? '#ecfdf5' : '#a7f3d0',
      });
      sound.playSlash(2);

      const healInterval = isEvolved ? 2 : 3;
      const healAmount = isEvolved ? 8 : 5;

      let hitAny = false;
      let critAny = false;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > slashRadius + e.radius) continue;
        const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - angle));
        if (diff <= slashArc / 2 + 0.24 || dist < e.radius + 26) {
          const isCrit = Math.random() < critChance + 0.05;
          const dmg = Math.round(baseDmg * 1.48 * (isCrit ? 1.75 : 1));
          this.damageEnemy(e, dmg, angle, isCrit, 210);
          hitAny = true;
          if (isCrit) critAny = true;

          this.player.scytheHitCount += 1;
          if (this.player.scytheHitCount % healInterval === 0) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
            this.spawnBurst(this.player.x, this.player.y, '#34d399', 8, 130);
            this.floatingTexts.push({
              x: this.player.x + (Math.random() - 0.5) * 14,
              y: this.player.y - 26,
              vy: -54,
              text: `+${healAmount} HP`,
              color: '#6ee7b7',
              life: 0.72,
              maxLife: 0.72,
              scale: 1.0,
            });
          }
        }
      }
      if (hitAny) {
        sound.playHit(critAny);
        this.hitStopTimer = critAny ? 0.032 : 0.02;
        this.addShake(critAny ? 5.5 : 3.5, 0.1);
      }
      return;
    }

    // 3c. NOVA STARBLADE (Astral Nexus): Golden melee arc + piercing golden crescent wave on EVERY swing
    //     Evolved (Celestial Zenith Saber): Triple golden crescent waves piercing walls & towers
    if (weaponId === 'nova_starblade') {
      this.player.attackTimer = 0.29 * overchargeSpeedMult;
      this.player.x += Math.cos(angle) * 8;
      this.player.y += Math.sin(angle) * 8;
      this.clampEntityToArena(this.player);

      const slashRadius = isEvolved ? 128 : 112;
      const slashArc = Math.PI * (isEvolved ? 1.15 : 1.05);
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle,
        radius: slashRadius,
        arc: slashArc,
        life: 0.18,
        maxLife: 0.18,
        comboStep: step,
        color: isEvolved ? '#fef08a' : '#facc15',
        coreColor: '#ffffff',
      });

      const waveOffsets = isEvolved ? [-0.24, 0, 0.24] : [0];
      for (const off of waveOffsets) {
        const wAng = angle + off;
        this.projectiles.push({
          x: this.player.x + Math.cos(wAng) * 30,
          y: this.player.y + Math.sin(wAng) * 30,
          vx: Math.cos(wAng) * (isEvolved ? 640 : 580),
          vy: Math.sin(wAng) * (isEvolved ? 640 : 580),
          radius: isEvolved ? 28 : 26,
          damage: Math.round(baseDmg * (off === 0 ? 1.15 : 0.85)),
          life: 0.72,
          maxLife: 0.72,
          fromPlayer: true,
          color: '#facc15',
          coreColor: '#ffffff',
          pierce: 99,
          hitIds: new Set(),
          crescent: true,
          pierceTowers: isEvolved,
        });
      }

      sound.playSlash(2);
      this.spawnBurst(
        this.player.x + Math.cos(angle) * 24,
        this.player.y + Math.sin(angle) * 24,
        '#fde047',
        isEvolved ? 12 : 8,
        165
      );

      let hitAny = false;
      let critAny = false;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > slashRadius + e.radius) continue;
        const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - angle));
        if (diff <= slashArc / 2 + 0.22 || dist < e.radius + 26) {
          const isCrit = Math.random() < critChance + 0.08;
          const dmg = Math.round(baseDmg * 1.62 * (isCrit ? 1.75 : 1));
          this.damageEnemy(e, dmg, angle, isCrit, 210);
          hitAny = true;
          if (isCrit) critAny = true;
        }
      }
      if (hitAny) {
        sound.playHit(critAny);
        this.hitStopTimer = 0.025;
        this.addShake(4.5, 0.1);
      }
      return;
    }

    // 3d. SINGULARITY RAIL-CANNON (Infinity Space): Piercing cosmic line beam + mini black-hole pull VFX
    //     Evolved (Infinity World-Splitter): Wider prismatic beam + stronger pull + black-hole implosion on end
    if (weaponId === 'singularity_rail') {
      this.player.attackTimer = 0.5 * overchargeSpeedMult;
      const beamLen = isEvolved ? 860 : 780;
      const x1 = this.player.x + Math.cos(angle) * 26;
      const y1 = this.player.y + Math.sin(angle) * 26;
      const x2 = x1 + Math.cos(angle) * beamLen;
      const y2 = y1 + Math.sin(angle) * beamLen;

      this.railBeams.push({
        x1,
        y1,
        x2,
        y2,
        life: isEvolved ? 0.34 : 0.26,
        maxLife: isEvolved ? 0.34 : 0.26,
        color: isEvolved ? '#f0abfc' : '#e879f9',
        coreColor: '#ffffff',
        wide: isEvolved,
      });

      let vortexX = Math.max(80, Math.min(ARENA_W - 80, x1 + Math.cos(angle) * 280));
      let vortexY = Math.max(80, Math.min(ARENA_H - 80, y1 + Math.sin(angle) * 280));
      let firstDist = Infinity;

      const beamHitPad = isEvolved ? 40 : 26;
      let hitAny = false;
      let critAny = false;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const distToRay = pointToSegmentDistance(e.x, e.y, x1, y1, x2, y2);
        if (distToRay <= e.radius + beamHitPad) {
          const dOrigin = Math.hypot(e.x - x1, e.y - y1);
          if (dOrigin < firstDist) {
            firstDist = dOrigin;
            vortexX = e.x;
            vortexY = e.y;
          }
          const isCrit = Math.random() < critChance + 0.12;
          const dmg = Math.round(baseDmg * 2.25 * (isCrit ? 1.8 : 1));
          this.damageEnemy(e, dmg, angle, isCrit, 110);
          hitAny = true;
          if (isCrit) critAny = true;
        }
      }

      this.vortexes.push({
        x: vortexX,
        y: vortexY,
        radius: isEvolved ? 190 : 138,
        life: isEvolved ? 0.68 : 0.56,
        maxLife: isEvolved ? 0.68 : 0.56,
        color: isEvolved ? '#67e8f9' : '#a855f7',
        strong: isEvolved,
        implosionDmg: isEvolved ? Math.round(baseDmg * 1.15) : undefined,
      });

      this.player.x -= Math.cos(angle) * 10;
      this.player.y -= Math.sin(angle) * 10;
      this.clampEntityToArena(this.player);

      this.spawnBurst(x1, y1, '#38bdf8', isEvolved ? 16 : 12, 220);
      this.spawnBurst(vortexX, vortexY, isEvolved ? '#f0abfc' : '#e879f9', isEvolved ? 22 : 16, 190);
      sound.playBossSolarBeam();
      this.addShake(hitAny ? (isEvolved ? 10 : 8) : 5, 0.18);
      if (hitAny) {
        sound.playHit(critAny);
        this.hitStopTimer = 0.032;
      }
      return;
    }

    // 4. CRYO PLASMA BLADE (Starter — Balanced)
    //    Evolved (Absolute Cryo Greatsword): wider crescent slash + Frostbite freeze every 4th hit
    this.player.attackTimer = (step === 2 ? 0.34 : 0.23) * overchargeSpeedMult;

    this.player.x += Math.cos(angle) * (step === 2 ? 10 : 5);
    this.player.y += Math.sin(angle) * (step === 2 ? 10 : 5);
    this.clampEntityToArena(this.player);

    const baseRad = step === 2 ? 112 : 94;
    const baseArc = step === 2 ? Math.PI * 1.15 : Math.PI * 0.85;
    const slashRadius = isEvolved ? Math.round(baseRad * 1.24) : baseRad;
    const slashArc = isEvolved ? baseArc * 1.18 : baseArc;
    const comboMult = step === 2 ? 1.38 : step === 1 ? 1.12 : 1.0;

    this.slashes.push({
      x: this.player.x,
      y: this.player.y,
      angle,
      radius: slashRadius,
      arc: slashArc,
      life: step === 2 ? 0.2 : 0.15,
      maxLife: step === 2 ? 0.2 : 0.15,
      comboStep: step,
      color: evoDef ? evoDef.edgeColor : skin.bladeEdge,
      coreColor: evoDef ? evoDef.coreColor : skin.bladeCore,
    });

    if (step === 2) {
      this.projectiles.push({
        x: this.player.x + Math.cos(angle) * 32,
        y: this.player.y + Math.sin(angle) * 32,
        vx: Math.cos(angle) * 440,
        vy: Math.sin(angle) * 440,
        radius: isEvolved ? 23 : 18,
        damage: Math.round(baseDmg * 0.82),
        life: 0.48,
        maxLife: 0.48,
        fromPlayer: true,
        color: evoDef ? evoDef.edgeColor : skin.bladeEdge,
        coreColor: evoDef ? evoDef.coreColor : skin.bladeCore,
        pierce: isEvolved ? 5 : 3,
        hitIds: new Set(),
      });
    }

    sound.playSlash(step);

    let hitAny = false;
    let critAny = false;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = e.x - this.player.x;
      const dy = e.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > slashRadius + e.radius) continue;

      const angToEnemy = Math.atan2(dy, dx);
      const diff = Math.abs(normalizeAngle(angToEnemy - angle));
      if (diff <= slashArc / 2 + 0.2 || dist < e.radius + 26) {
        const isCrit = Math.random() < critChance;
        const dmg = Math.round(baseDmg * comboMult * (isCrit ? 1.75 : 1));
        this.damageEnemy(e, dmg, angle, isCrit, step === 2 ? 260 : 175);
        hitAny = true;
        if (isCrit) critAny = true;
        if (isEvolved) {
          this.player.bladeHitCount += 1;
          if (this.player.bladeHitCount % 4 === 0 && !e.isBoss && e.hp > 0) {
            e.stunTimer = Math.max(e.stunTimer, e.isElite ? 0.5 : 0.95);
            this.spawnBurst(e.x, e.y, '#67e8f9', 8, 120);
            this.floatingTexts.push({
              x: e.x,
              y: e.y - e.radius - 16,
              vy: -44,
              text: 'FROST!',
              color: '#a5f3fc',
              life: 0.62,
              maxLife: 0.62,
              scale: 0.95,
            });
          }
        }
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.fromPlayer) continue;
      const dx = p.x - this.player.x;
      const dy = p.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= slashRadius + p.radius) {
        const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - angle));
        if (diff <= slashArc / 2 + 0.22) {
          this.spawnBurst(p.x, p.y, skin.bladeCore, 5, 110);
          this.projectiles.splice(i, 1);
        }
      }
    }

    if (hitAny) {
      sound.playHit(critAny);
      this.hitStopTimer = critAny || step === 2 ? 0.04 : 0.022;
      this.addShake(critAny || step === 2 ? 6.5 : 3.5, 0.11);
    }
  }

  private damageEnemy(
    e: Enemy,
    dmg: number,
    hitAngle: number,
    isCrit: boolean,
    knockback: number,
    bypassTower = false
  ): void {
    // Shielded Brutes block frontal sword slashes unless recovering after a slam!
    if (e.weaponType === 'hammer_shield' && e.state !== 'recover') {
      const incomingFromAngle = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      const shieldDiff = Math.abs(normalizeAngle(incomingFromAngle - e.shieldAngle));
      if (shieldDiff <= 1.15) {
        sound.playShieldBlock();
        this.spawnBurst(
          e.x + Math.cos(e.shieldAngle) * (e.radius + 8),
          e.y + Math.sin(e.shieldAngle) * (e.radius + 8),
          '#38bdf8',
          8,
          120
        );
        e.knockVx = Math.cos(hitAngle) * knockback * 0.2;
        e.knockVy = Math.sin(hitAngle) * knockback * 0.2;
        if (this.getSave().settings.damageNumbers) {
          this.floatingTexts.push({
            x: e.x + (Math.random() - 0.5) * 10,
            y: e.y - e.radius - 10,
            vy: -46,
            text: 'BLOCK',
            color: '#7dd3fc',
            life: 0.55,
            maxLife: 0.55,
            scale: 0.9,
          });
        }
        return;
      }
    }

    // Invulnerable boss during 2.5s mid-fight transformation cutscene
    if (e.bossInvulnerable) {
      return;
    }

    // Elevated Watchtower absorbs all attacks until destroyed (unless pierced by evolved Celestial Zenith Saber)!
    if (!e.isBoss && e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0 && !bypassTower) {
      e.towerHp = Math.max(0, e.towerHp - dmg);
      e.towerShake = 0.22;
      const sparkColor =
        e.biomeId === 'glacier'
          ? '#7dd3fc'
          : e.biomeId === 'obsidian'
            ? '#c084fc'
            : e.biomeId === 'solar'
              ? '#fbbf24'
              : e.biomeId === 'necropolis'
                ? '#34d399'
                : e.biomeId === 'astral'
                  ? '#fde047'
                  : '#f472b6';
      this.spawnBurst(e.x, e.y - 6, sparkColor, isCrit ? 9 : 5, 130);
      this.spawnBurst(e.x, e.y + 4, '#cbd5e1', 3, 90);
      if (this.getSave().settings.damageNumbers) {
        this.floatingTexts.push({
          x: e.x + (Math.random() - 0.5) * 14,
          y: e.y - 24,
          vy: -48,
          text: isCrit ? `${dmg}!` : `${dmg}`,
          color: isCrit ? '#fde047' : '#fcd34d',
          life: 0.58,
          maxLife: 0.58,
          scale: isCrit ? 1.15 : 0.92,
        });
      }
      if (e.towerHp <= 0) {
        e.towerCollapsed = true;
        e.stunTimer = 1.0;
        e.state = 'recover';
        e.recoverTimer = 1.0;
        this.spawnBurst(e.x, e.y - 10, '#cbd5e1', 16, 175);
        this.spawnBurst(e.x, e.y - 4, sparkColor, 14, 195);
        this.shockwaveRings.push({
          x: e.x,
          y: e.y + 4,
          radius: 10,
          maxRadius: 96,
          speed: 280,
          thickness: 6,
          color: 'rgba(203, 213, 225, 0.85)',
          coreColor: '#f8fafc',
          damage: 0,
          hitPlayer: true,
          fromBoss: false,
        });
        this.addShake(8, 0.22);
        sound.playSlam();
        this.callbacks.onMasteryXpGain?.(this.getSave().selectedWeapon, MASTERY_XP_TOWER_BREAK);
        this.floatingTexts.push({
          x: e.x,
          y: e.y - 42,
          vy: -52,
          text: 'TOWER DOWN!',
          color: '#fde047',
          life: 0.9,
          maxLife: 0.9,
          scale: 1.08,
        });
      }
      return;
    }

    // Reward counter-play when striking recovering enemies
    const isCounter = e.state === 'recover';
    const finalDmg = isCounter ? Math.round(dmg * 1.2) : dmg;

    e.hp -= finalDmg;
    e.hitFlash = 0.12;
    this.masteryDamageXpBuffer += finalDmg * 0.05;
    if (this.masteryDamageXpBuffer >= 2) {
      const award = Math.floor(this.masteryDamageXpBuffer);
      this.masteryDamageXpBuffer -= award;
      this.callbacks.onMasteryXpGain?.(this.getSave().selectedWeapon, award);
    }
    const kbResist = e.isBoss ? 0.1 : e.isElite ? 0.25 : e.role === 'brute' ? 0.45 : 1;
    e.knockVx = Math.cos(hitAngle) * knockback * kbResist;
    e.knockVy = Math.sin(hitAngle) * knockback * kbResist;

    this.player.comboCount += 1;
    this.player.comboDisplayTimer = 2.6;

    if (this.getSave().settings.damageNumbers) {
      this.floatingTexts.push({
        x: e.x + (Math.random() - 0.5) * 16,
        y: e.y - e.radius - 6,
        vy: -56,
        text: isCounter ? `${finalDmg}!` : isCrit ? `${finalDmg}!` : `${finalDmg}`,
        color: isCounter ? '#4ade80' : isCrit ? '#fde047' : '#f0f9ff',
        life: 0.68,
        maxLife: 0.68,
        scale: isCrit || isCounter ? 1.24 : 0.96,
      });
    }

    this.spawnBurst(
      e.x,
      e.y,
      isCounter ? '#4ade80' : isCrit ? '#fde047' : '#7dd3fc',
      isCrit || isCounter ? 10 : 6,
      140
    );

    if (shouldTriggerTransformation(e)) {
      this.beginBossTransformation(e);
      return;
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private beginBossTransformation(boss: Enemy): void {
    if (!boss.bossId) return;
    const def = BOSS_DEFINITIONS[boss.bossId];
    boss.hp = 1;
    boss.bossTransforming = true;
    boss.bossInvulnerable = true;
    boss.state = 'chase';
    boss.bossPattern = 'none';
    boss.bossPatternStep = 0;
    boss.bossPatternTimer = 0;
    boss.stunTimer = 0;
    boss.knockVx = 0;
    boss.knockVy = 0;

    // Grant player invulnerability during the dramatic 2.5s cutscene
    this.player.invulnTimer = Math.max(this.player.invulnTimer, BOSS_TRANSFORM_DURATION + 0.9);
    this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
    this.activeBeams = [];
    this.bossAfterimages = [];
    this.bossGhostRatio = 0;

    this.bossEventCounter += 1;
    this.bossTransformState = {
      bossId: boss.bossId,
      entityId: boss.id,
      elapsed: 0,
      duration: BOSS_TRANSFORM_DURATION,
      midBurstDone: false,
      bannerId: this.bossEventCounter,
    };

    this.bossFlashAlpha = 0.72;
    this.bossFlashColor = def.form2.accentHex;
    this.addShake(11, 0.45);
    sound.playBossTransformStart();

    this.shockwaveRings.push({
      x: boss.x,
      y: boss.y,
      radius: 16,
      maxRadius: 260,
      speed: 320,
      thickness: 10,
      color: def.form1.accentHex,
      coreColor: '#ffffff',
      damage: 0,
      hitPlayer: true,
      fromBoss: true,
    });
    this.spawnBurst(boss.x, boss.y, def.form1.accentHex, 28, 220);
    this.spawnBurst(boss.x, boss.y, '#ffffff', 14, 150);
    this.emitHud();
  }

  private finishBossTransformation(boss: Enemy): void {
    if (!boss.bossId) return;
    const def = BOSS_DEFINITIONS[boss.bossId];
    const form2MaxHp = getBossForm2HpFromForm1(boss.bossForm1MaxHp);
    const modeMult = getModeBossMultiplier(this.mode);

    boss.bossForm = 2;
    boss.maxHp = form2MaxHp;
    boss.hp = form2MaxHp;
    boss.bossTransforming = false;
    boss.bossInvulnerable = false;
    boss.speed = def.form1Speed * 1.18 * Math.min(1.4, 1 + (this.zone - 3) * 0.025) * modeMult.spd;
    boss.damage = Math.round(boss.damage * 1.16);
    boss.bossSpecialCooldown = 1.25;
    boss.attackTimer = 1.1;
    boss.state = 'chase';
    boss.bossPattern = 'none';

    this.bossGhostRatio = 1;
    this.bossTransformState = null;
    this.bossFlashAlpha = 0.85;
    this.bossFlashColor = def.form2.coreHex;
    this.addShake(14, 0.45);
    sound.playBossTransformBurst();

    // Giant awakened shockwave burst (visual)
    this.shockwaveRings.push({
      x: boss.x,
      y: boss.y,
      radius: 22,
      maxRadius: 360,
      speed: 520,
      thickness: 14,
      color: def.form2.accentHex,
      coreColor: def.form2.coreHex,
      damage: 0,
      hitPlayer: true,
      fromBoss: true,
    });
    this.shockwaveRings.push({
      x: boss.x,
      y: boss.y,
      radius: 10,
      maxRadius: 230,
      speed: 360,
      thickness: 8,
      color: def.form2.accentSecondaryHex,
      coreColor: '#ffffff',
      damage: 0,
      hitPlayer: true,
      fromBoss: true,
    });
    this.spawnBurst(boss.x, boss.y, def.form2.accentHex, 42, 290);
    this.spawnBurst(boss.x, boss.y, def.form2.accentSecondaryHex, 24, 210);
    this.spawnBurst(boss.x, boss.y, '#ffffff', 18, 175);

    // Summon 2-3 biome minion reinforcements around the arena!
    const minions = getBossMinionSpecs(boss.bossId);
    minions.forEach((spec, idx) => {
      const ang = (idx / minions.length) * Math.PI * 2 + 0.55;
      this.spawnBossMinion(spec, boss.x, boss.y, ang);
    });

    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.9);
    this.emitHud();
  }

  private killEnemy(e: Enemy): void {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    if (e.isBoss && e.bossId) {
      const spec = getBossFormSpec(e.bossId, 2);
      this.activeBeams = [];
      this.bossAfterimages = [];
      this.projectiles = this.projectiles.filter((p) => p.fromPlayer);

      sound.playBossDefeatShatter();
      this.enemiesDefeatedRun += 1;
      this.callbacks.onRecordProgress(this.zone, this.mode, 1);
      this.callbacks.onBossDefeated(this.mode);
      this.callbacks.onMasteryXpGain?.(this.getSave().selectedWeapon, MASTERY_XP_BOSS_KILL);

      this.bossEventCounter += 1;
      this.bossDefeatState = {
        bossName: spec.name,
        payout: e.dropValue,
        accentHex: spec.accentHex,
        timer: BOSS_DEFEAT_SLOWMO_DURATION,
        duration: BOSS_DEFEAT_SLOWMO_DURATION,
        id: this.bossEventCounter,
      };
      this.bossFlashAlpha = 0.92;
      this.bossFlashColor = spec.accentHex;
      this.addShake(18, 0.72);

      // Massive multi-ring shatter + elemental shard burst
      this.shockwaveRings.push({
        x: e.x,
        y: e.y,
        radius: 18,
        maxRadius: 460,
        speed: 480,
        thickness: 16,
        color: spec.accentHex,
        coreColor: '#ffffff',
        damage: 0,
        hitPlayer: true,
        fromBoss: true,
      });
      this.shockwaveRings.push({
        x: e.x,
        y: e.y,
        radius: 10,
        maxRadius: 310,
        speed: 330,
        thickness: 10,
        color: '#fde047',
        coreColor: '#ffffff',
        damage: 0,
        hitPlayer: true,
        fromBoss: true,
      });
      this.spawnBurst(e.x, e.y, spec.accentHex, 60, 340);
      this.spawnBurst(e.x, e.y, spec.accentSecondaryHex, 36, 260);
      this.spawnBurst(e.x, e.y, '#fde047', 28, 220);

      // Massive Cryogon payout crystal shower!
      const crystalCount = 14;
      const perCrystal = Math.max(1, Math.floor(e.dropValue / crystalCount));
      let remainder = e.dropValue - perCrystal * crystalCount;
      for (let i = 0; i < crystalCount; i++) {
        const ang = (i / crystalCount) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 95 + Math.random() * 145;
        const val = perCrystal + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder -= 1;
        this.pickups.push({
          id: this.nextEntityId++,
          kind: 'cryogon',
          x: e.x,
          y: e.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          z: 16,
          vz: 180 + Math.random() * 90,
          value: val,
          age: 0,
          magnetized: false,
        });
      }
      // Guarantee 2 Med Cells + 1 Overcharge Orb on Boss defeat
      for (let i = 0; i < 2; i++) {
        const ang = i * Math.PI + Math.random() * 0.5;
        this.pickups.push({
          id: this.nextEntityId++,
          kind: 'med',
          x: e.x,
          y: e.y,
          vx: Math.cos(ang) * 90,
          vy: Math.sin(ang) * 90,
          z: 14,
          vz: 170,
          value: Math.round(this.player.maxHp * 0.3),
          age: 0,
          magnetized: false,
        });
      }
      this.spawnOverchargeOrb(e.x + 28, e.y - 12);
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 1.2);
      this.emitHud();
      return;
    }

    sound.playEnemyDefeat();
    this.enemiesDefeatedRun += 1;
    this.callbacks.onRecordProgress(this.zone, this.mode, 1);
    const activeSave = this.getSave();
    this.callbacks.onMasteryXpGain?.(activeSave.selectedWeapon, MASTERY_XP_ENEMY_KILL);
    if (
      activeSave.selectedWeapon === 'soulreaper_scythe' &&
      activeSave.weaponMastery?.soulreaper_scythe?.evolved &&
      this.enemies.length > 0
    ) {
      // Eternal Lich Harvester: kills spawn a homing emerald wisp
      const wispAng = Math.random() * Math.PI * 2;
      this.projectiles.push({
        x: e.x,
        y: e.y,
        vx: Math.cos(wispAng) * 260,
        vy: Math.sin(wispAng) * 260,
        radius: 10,
        damage: Math.round((26 + activeSave.upgrades.bladeDmg * 8) * 1.15),
        life: 2.2,
        maxLife: 2.2,
        fromPlayer: true,
        color: '#34d399',
        coreColor: '#ecfdf5',
        pierce: 0,
        hitIds: new Set(),
        homing: true,
      });
    }
    if (e.isElite) {
      this.callbacks.onBossDefeated(this.mode);
    }

    const biome = getBiomeForZone(this.zone);
    this.spawnBurst(e.x, e.y, biome.accentColor, e.isElite ? 28 : 14, 185);
    this.spawnBurst(e.x, e.y, '#e0f2fe', e.isElite ? 14 : 6, 130);
    if (e.isElite) {
      this.addShake(9, 0.24);
    }

    // Drop glowing cyan Cryogon crystals whose total value equals dropValue
    const crystalCount = e.isElite ? 6 : Math.min(3, Math.max(1, Math.round(1 + this.zone / 5)));
    const perCrystal = Math.max(1, Math.floor(e.dropValue / crystalCount));
    let remainder = e.dropValue - perCrystal * crystalCount;

    for (let i = 0; i < crystalCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 95;
      const val = perCrystal + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;

      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'cryogon',
        x: e.x,
        y: e.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        z: 10,
        vz: 145 + Math.random() * 65,
        value: val,
        age: 0,
        magnetized: false,
      });
    }

    // Occasional Med Cell drop
    const medChance = e.isElite ? 0.9 : this.player.hp < this.player.maxHp * 0.65 ? 0.16 : 0.08;
    if (Math.random() < medChance) {
      const ang = Math.random() * Math.PI * 2;
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'med',
        x: e.x,
        y: e.y,
        vx: Math.cos(ang) * 70,
        vy: Math.sin(ang) * 70,
        z: 12,
        vz: 155,
        value: Math.round(this.player.maxHp * (e.isElite ? 0.35 : 0.2)),
        age: 0,
        magnetized: false,
      });
    }

    // Occasional Overcharge Orb drop from tactical enemies (Brutes / Snipers)
    const activeOrbs = this.pickups.filter((pk) => pk.kind === 'overcharge').length;
    if (
      activeOrbs < 2 &&
      (e.isElite || ((e.role === 'brute' || e.role === 'sniper') && Math.random() < 0.22))
    ) {
      this.spawnOverchargeOrb(e.x, e.y);
    }

    this.emitHud();
  }

  private spawnOverchargeOrb(x?: number, y?: number): void {
    let ox = x ?? ARENA_W / 2;
    let oy = y ?? ARENA_H / 2;
    if (x === undefined || y === undefined) {
      for (let attempt = 0; attempt < 18; attempt++) {
        ox = 120 + Math.random() * (ARENA_W - 240);
        oy = 110 + Math.random() * (ARENA_H - 220);
        const clearOfObs = this.obstacles.every(
          (obs) => Math.hypot(ox - obs.x, oy - obs.y) > obs.radius + 36
        );
        if (clearOfObs && Math.hypot(ox - this.player.x, oy - this.player.y) > 110) {
          break;
        }
      }
    }
    this.pickups.push({
      id: this.nextEntityId++,
      kind: 'overcharge',
      x: ox,
      y: oy,
      vx: 0,
      vy: 0,
      z: 14,
      vz: 130,
      value: 5.5,
      age: 0,
      magnetized: false,
    });
    this.spawnBurst(ox, oy, '#facc15', 10, 85);
  }

  private damagePlayer(amount: number, sourceX: number, sourceY: number): void {
    if (this.player.invulnTimer > 0 || this.screen !== 'PLAYING' || this.bossTransformState) return;
    this.player.hp = Math.max(0, this.player.hp - amount);
    this.player.invulnTimer = 0.72;
    this.player.hitFlash = 0.22;
    this.player.comboCount = 0;

    const ang = Math.atan2(this.player.y - sourceY, this.player.x - sourceX);
    this.player.vx = Math.cos(ang) * 180;
    this.player.vy = Math.sin(ang) * 180;

    sound.playPlayerHurt();
    this.addShake(8, 0.2);
    this.spawnBurst(this.player.x, this.player.y, '#fb7185', 14, 150);

    // Taking damage immediately cancels Emergency Extraction hold!
    if (this.extractHoldTimer > 0) {
      this.extractHoldTimer = 0;
      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 46,
        vy: -38,
        text: 'EXTRACT CANCELLED',
        color: '#fbbf24',
        life: 0.85,
        maxLife: 0.85,
        scale: 0.9,
      });
    }

    if (this.getSave().settings.damageNumbers) {
      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 28,
        vy: -52,
        text: `-${amount}`,
        color: '#fda4af',
        life: 0.78,
        maxLife: 0.78,
        scale: 1.15,
      });
    }

    if (this.player.hp <= 0) {
      sound.playGameOver();
      this.screen = 'GAME_OVER';
      this.extractHeld = false;
      this.extractHoldTimer = 0;
      this.clearInputs();
      const hitRecord = this.callbacks.onRecordProgress(this.zone, this.mode, 0);
      if (hitRecord) this.newRecord = true;
    }

    this.emitHud();
  }

  private addShake(mag: number, duration: number): void {
    if (!this.getSave().settings.screenShake) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Math.random() > 0.55 ? 5 : 3,
        color,
        life: 0.22 + Math.random() * 0.28,
        maxLife: 0.5,
      });
    }
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    if (
      this.screen === 'PAUSED' ||
      this.screen === 'GAME_OVER' ||
      this.screen === 'EXTRACTION_CHOICE'
    ) {
      this.updateAmbientMotes(dt * 0.35);
      return;
    }

    if (this.screen === 'TITLE_MENU') {
      this.updateTitleAttract(dt);
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.updateShake(dt);
      return;
    }

    if (this.wipeAlpha > 0) {
      this.wipeAlpha = Math.max(0, this.wipeAlpha - dt * 2.1);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.zoneBanner = null;
      }
    }

    // Emergency Extraction 1.5s hold timer (Extraction Mode only)
    if (this.mode === 'extraction' && this.extractHeld) {
      this.extractHoldTimer += dt;
      if (Math.random() < dt * 22) {
        const ang = Math.random() * Math.PI * 2;
        this.particles.push({
          x: this.player.x + Math.cos(ang) * 28,
          y: this.player.y + Math.sin(ang) * 14,
          vx: 0,
          vy: -130 - Math.random() * 55,
          size: 4,
          color: Math.random() > 0.4 ? '#fbbf24' : '#fef08a',
          life: 0.34,
          maxLife: 0.34,
        });
      }
      if (this.extractHoldTimer >= this.extractHoldDuration) {
        this.confirmExtractAndClaim();
        return;
      }
    }

    if (this.bossFlashAlpha > 0) {
      this.bossFlashAlpha = Math.max(0, this.bossFlashAlpha - dt * 1.9);
    }

    // Update trailing ghost bar for active boss
    const activeBoss = this.enemies.find((e) => e.isBoss);
    if (activeBoss && !this.bossTransformState) {
      const targetRatio = Math.max(0, Math.min(1, activeBoss.hp / Math.max(1, activeBoss.maxHp)));
      if (this.bossGhostRatio > targetRatio) {
        this.bossGhostRatio = Math.max(targetRatio, this.bossGhostRatio - dt * 0.55);
      } else {
        this.bossGhostRatio = targetRatio;
      }
    }

    // Mid-fight 2.5s Boss Transformation Cutscene (slow combat, camera zoom, converging VFX)
    if (this.bossTransformState) {
      const st = this.bossTransformState;
      st.elapsed += dt;
      const boss = this.enemies.find((e) => e.id === st.entityId);
      const def = BOSS_DEFINITIONS[st.bossId];

      // Keep both boss and player invulnerable throughout the cutscene
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.5);

      if (boss) {
        boss.animTime += dt * 1.9;
        // Converging energy particles drawn into the transforming boss
        if (Math.random() < dt * 42) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 70 + Math.random() * 110;
          this.particles.push({
            x: boss.x + Math.cos(ang) * dist,
            y: boss.y + Math.sin(ang) * dist,
            vx: -Math.cos(ang) * dist * 2.2,
            vy: -Math.sin(ang) * dist * 2.2,
            size: Math.random() > 0.45 ? 6 : 4,
            color: Math.random() > 0.4 ? def.form2.accentHex : def.form2.accentSecondaryHex,
            life: 0.42,
            maxLife: 0.42,
          });
        }
        // Subtle pulsing tremor & mid-cutscene flare
        if (!st.midBurstDone && st.elapsed >= st.duration * 0.52) {
          st.midBurstDone = true;
          this.bossFlashAlpha = 0.65;
          this.bossFlashColor = def.form2.accentSecondaryHex;
          this.addShake(12, 0.42);
          this.shockwaveRings.push({
            x: boss.x,
            y: boss.y,
            radius: 14,
            maxRadius: 290,
            speed: 420,
            thickness: 10,
            color: def.form2.accentHex,
            coreColor: '#ffffff',
            damage: 0,
            hitPlayer: true,
            fromBoss: true,
          });
        }

        // Focus & zoom camera on boss (frame-rate independent exponential smoothing)
        const desiredZoom = computeCutsceneCameraZoom(st.elapsed, st.duration);
        this.activeZoom += (desiredZoom - this.activeZoom) * (1 - Math.exp(-8.5 * dt));
        const focusX = ARENA_W / 2 + (boss.x - ARENA_W / 2) * 0.68;
        const focusY = ARENA_H / 2 + (boss.y - ARENA_H / 2) * 0.68;
        const camLerp = 1 - Math.exp(-6.5 * dt);
        this.camX += (focusX - this.camX) * camLerp;
        this.camY += (focusY - this.camY) * camLerp;
      }

      // Slow-motion ambient world tick during cutscene
      const slowDt = dt * 0.16;
      this.updateAmbientMotes(slowDt);
      this.updateShake(dt);
      this.updateShockwaveRings(dt);
      this.updateEffects(dt);

      if (st.elapsed >= st.duration) {
        if (boss) {
          this.finishBossTransformation(boss);
        } else {
          this.bossTransformState = null;
        }
      }

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.03) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    // Slow-motion shatter celebration on Form 2 Boss Defeat
    let timeScale = 1;
    if (this.bossDefeatState) {
      this.bossDefeatState.timer -= dt;
      timeScale = this.bossDefeatState.timer > this.bossDefeatState.duration * 0.35 ? 0.24 : 0.65;
      if (this.bossDefeatState.timer <= 0) {
        this.bossDefeatState = null;
      }
    }

    const simDt = dt * timeScale;

    this.updateAmbientMotes(simDt);
    this.updateShake(dt);
    this.updateMagmaVents(simDt);
    this.updatePlayer(simDt);
    this.updateSpawner(simDt);
    this.updateEnemies(simDt);
    this.updateProjectiles(simDt);
    this.updateShockwaveRings(simDt);
    this.updateActiveBeams(simDt);
    this.updatePickups(simDt);
    this.updateEffects(dt);
    this.updateZoneProgression(simDt);

    // Smooth exponential camera zoom back to 1.0 and follow player with subtle lookahead
    this.activeZoom += (1 - this.activeZoom) * (1 - Math.exp(-6.5 * dt));
    const lookX = this.player.vx * 0.08;
    const lookY = this.player.vy * 0.08;
    const targetCamX = ARENA_W / 2 + (this.player.x + lookX - ARENA_W / 2) * 0.24;
    const targetCamY = ARENA_H / 2 + (this.player.y + lookY - ARENA_H / 2) * 0.24;
    const followLerp = 1 - Math.exp(-9.0 * dt);
    this.camX += (targetCamX - this.camX) * followLerp;
    this.camY += (targetCamY - this.camY) * followLerp;

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= (this.extractHeld || this.bossDefeatState ? 0.03 : 0.07)) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateTitleAttract(dt: number): void {
    this.player.animTime += dt;
    this.updateAmbientMotes(dt);

    // Gently cycle showcase biome every 7 seconds on Title Menu
    this.attractBiomeTimer += dt;
    if (this.attractBiomeTimer >= 7) {
      this.attractBiomeTimer = 0;
      this.attractBiomeIndex = (this.attractBiomeIndex + 1) % this.attractBiomeList.length;
      const b = this.attractBiomeList[this.attractBiomeIndex];
      const zonePreview =
        b === 'glacier'
          ? 1
          : b === 'obsidian'
            ? 4
            : b === 'solar'
              ? 7
              : b === 'necropolis'
                ? 10
                : b === 'astral'
                  ? 11
                  : 12;
      this.buildArena(zonePreview, true);
    }

    const cx = ARENA_W / 2;
    const cy = ARENA_H / 2;
    this.enemies.forEach((e, idx) => {
      e.animTime += dt * 1.4;
      const ang = this.elapsedTime * 0.28 * e.orbitDir + (idx / 4) * Math.PI * 2;
      e.x = cx + Math.cos(ang) * 285;
      e.y = cy + Math.sin(ang) * 165;
      const targetAim = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      const dAng = normalizeAngle(targetAim - e.weaponAngle);
      e.weaponAngle += dAng * Math.min(1, dt * 7);
      e.shieldAngle = e.weaponAngle;
    });
  }

  private updateShake(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      if (this.shakeTime <= 0) {
        this.shakeMag = 0;
      }
    }
  }

  private updateAmbientMotes(dt: number): void {
    for (const m of this.ambientMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.phase += dt * 2.1;
      if (m.x < -16) m.x = ARENA_W + 16;
      if (m.x > ARENA_W + 16) m.x = -16;
      if (m.y < -16) m.y = ARENA_H + 16;
      if (m.y > ARENA_H + 16) m.y = -16;
    }
  }

  private updateMagmaVents(dt: number): void {
    for (const v of this.magmaVents) {
      v.timer = (v.timer + dt) % v.period;
      if (v.timer < 3.4) {
        v.state = 'idle';
      } else if (v.timer < 4.55) {
        v.state = 'warn';
      } else {
        v.state = 'erupt';
        const d = Math.hypot(this.player.x - v.x, this.player.y - v.y);
        if (d < 34 + this.player.radius * 0.5 && this.player.dashTimer <= 0) {
          this.damagePlayer(Math.round(12 * this.getModeMultiplier()), v.x, v.y);
        }
        if (Math.random() < dt * 18) {
          this.particles.push({
            x: v.x + (Math.random() - 0.5) * 24,
            y: v.y + (Math.random() - 0.5) * 18,
            vx: (Math.random() - 0.5) * 40,
            vy: -70 - Math.random() * 60,
            size: 5,
            color: Math.random() > 0.5 ? '#fde047' : '#f97316',
            life: 0.35,
            maxLife: 0.35,
          });
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    const save = this.getSave();
    const p = this.player;

    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.bladeGlow = Math.max(0, p.bladeGlow - dt);
    p.overchargeTimer = Math.max(0, p.overchargeTimer - dt);

    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) {
        p.comboStep = 0;
      }
    }

    if (p.comboDisplayTimer > 0) {
      p.comboDisplayTimer -= dt;
      if (p.comboDisplayTimer <= 0) {
        p.comboCount = 0;
      }
    }

    // Combined joystick + keyboard input
    let ix = this.moveVec.x + this.keyVec.x;
    let iy = this.moveVec.y + this.keyVec.y;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    const skin = getSkinById(save.selectedSkin);

    // Dash trigger
    if (this.dashQueued) {
      this.dashQueued = false;
      if (p.dashCooldown <= 0 && p.dashTimer <= 0) {
        const dashAngle = mag > 0.1 ? Math.atan2(iy, ix) : p.facing >= 0 ? 0 : Math.PI;
        const dashSpeed = 650 * skin.perks.dashSpeedMult;
        p.dashTimer = 0.18;
        p.dashCooldown = p.dashCooldownMax;
        p.invulnTimer = Math.max(p.invulnTimer, 0.24);
        p.dashVx = Math.cos(dashAngle) * dashSpeed;
        p.dashVy = Math.sin(dashAngle) * dashSpeed;
        p.facing = Math.cos(dashAngle) >= 0 ? 1 : -1;
        sound.playDash();
        this.callbacks.onDashPerformed();
        this.spawnBurst(p.x, p.y, skin.bladeEdge, 10, 120);
      }
    }

    const baseSpeed = 232 * (1 + save.upgrades.moveSpeed * 0.06) * skin.perks.moveSpeedMult;

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashVx * dt;
      p.y += p.dashVy * dt;
      p.afterimageTimer -= dt;
      if (p.afterimageTimer <= 0) {
        p.afterimageTimer = 0.032;
        this.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          life: 0.2,
          maxLife: 0.2,
          frame: Math.floor(p.animTime * 8) % 2,
        });
      }
    } else {
      p.vx += (ix * baseSpeed - p.vx) * Math.min(1, dt * 16);
      p.vy += (iy * baseSpeed - p.vy) * Math.min(1, dt * 16);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.moving = Math.hypot(p.vx, p.vy) > 22;
      if (Math.abs(ix) > 0.12) {
        p.facing = ix > 0 ? 1 : -1;
      }
    }

    if (p.moving || p.dashTimer > 0) {
      p.animTime += dt * (p.dashTimer > 0 ? 2 : 1);
    } else {
      p.animTime += dt * 0.35;
    }

    this.clampEntityToArena(p);

    // Hold-to-attack combo
    if (this.attackHeld && p.attackTimer <= 0 && this.zoneTransitionState === 'none') {
      this.performAttack();
    }
  }

  private clampEntityToArena(entity: { x: number; y: number; radius: number }): void {
    const minX = 32 + entity.radius;
    const maxX = ARENA_W - 32 - entity.radius;
    const minY = 32 + entity.radius;
    const maxY = ARENA_H - 32 - entity.radius;

    entity.x = Math.max(minX, Math.min(maxX, entity.x));
    entity.y = Math.max(minY, Math.min(maxY, entity.y));

    for (const obs of this.obstacles) {
      const dx = entity.x - obs.x;
      const dy = entity.y - obs.y;
      const dist = Math.hypot(dx, dy);
      const minDist = entity.radius + obs.radius;
      if (dist < minDist) {
        if (dist > 0.001) {
          entity.x = obs.x + (dx / dist) * minDist;
          entity.y = obs.y + (dy / dist) * minDist;
        } else {
          entity.x = obs.x + minDist;
        }
      }
    }
  }

  private updateSpawner(dt: number): void {
    // Spawn periodic Overcharge Orbs mid-fight for tactical play
    this.overchargeSpawnTimer -= dt;
    if (this.overchargeSpawnTimer <= 0 && this.zoneTransitionState === 'none') {
      const activeOrbs = this.pickups.filter((pk) => pk.kind === 'overcharge').length;
      if (activeOrbs < 2) {
        this.spawnOverchargeOrb();
      }
      this.overchargeSpawnTimer = 11 + Math.random() * 4;
    }

    if (this.enemiesToSpawn <= 0 || this.zoneTransitionState !== 'none') return;
    this.spawnTimer -= dt;
    const maxConcurrent = Math.min(12, 5 + Math.floor(this.zone / 2));
    if (this.spawnTimer <= 0 && this.enemies.length < maxConcurrent) {
      this.spawnEnemy(false);
      this.enemiesToSpawn -= 1;
      this.spawnTimer = Math.max(0.55, 1.35 - this.zone * 0.05);
    }
  }

  private updateEnemies(dt: number): void {
    const isNightmare = this.mode === 'nightmare';

    for (const e of this.enemies) {
      e.animTime += dt * (isNightmare ? 1.25 : 1);
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.towerShake = Math.max(0, e.towerShake - dt);
      if (e.towerCollapsed && e.towerDropOffset > 0) {
        e.towerDropOffset = Math.max(0, e.towerDropOffset - dt * 210);
      }

      const perchedOnTower = !e.isBoss && e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0;
      // Apply knockback decay (snipers perched on standing watchtowers stay rooted)
      if (!perchedOnTower) {
        e.x += e.knockVx * dt;
        e.y += e.knockVy * dt;
      } else {
        e.knockVx = 0;
        e.knockVy = 0;
      }
      e.knockVx *= Math.pow(0.001, dt);
      e.knockVy *= Math.pow(0.001, dt);

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;
      const archetype = ENEMY_ARCHETYPES[e.biomeId];

      e.attackTimer -= dt * (isNightmare ? 1.22 : 1);
      e.weaponRecoil = Math.max(0, e.weaponRecoil - dt * 3.8);
      e.slamVisualTimer = Math.max(0, e.slamVisualTimer - dt);

      // Boss Form 2 trailing elemental aura particles
      if (e.isBoss && e.bossId && e.bossForm === 2) {
        const spec = getBossFormSpec(e.bossId, 2);
        e.bossAuraTimer -= dt;
        if (e.bossAuraTimer <= 0) {
          e.bossAuraTimer = 0.055;
          const ang = Math.random() * Math.PI * 2;
          const dist = e.radius * (0.65 + Math.random() * 0.55);
          this.particles.push({
            x: e.x + Math.cos(ang) * dist,
            y: e.y + Math.sin(ang) * dist,
            vx: (Math.random() - 0.5) * 45,
            vy: -38 - Math.random() * 52,
            size: Math.random() > 0.5 ? 5 : 3,
            color: Math.random() > 0.45 ? spec.accentHex : spec.accentSecondaryHex,
            life: 0.42 + Math.random() * 0.22,
            maxLife: 0.64,
          });
        }
      }

      // Void Burn DoT from evolved Abyssal Rift Cannon
      if (e.voidBurnTimer && e.voidBurnTimer > 0) {
        e.voidBurnTimer = Math.max(0, e.voidBurnTimer - dt);
        e.voidBurnTick = (e.voidBurnTick ?? 0) - dt;
        if (e.voidBurnTick <= 0) {
          e.voidBurnTick = 0.5;
          const bDmg = Math.max(2, Math.round(e.voidBurnDmg ?? 4));
          this.spawnBurst(e.x, e.y - 4, '#d946ef', 3, 70);
          this.damageEnemy(e, bDmg, 0, false, 0);
          if (e.hp <= 0) continue;
        }
      }

      // Brief stun from Solar Gravity Hammer shockwave (bosses resist stun cleanly)
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        if (!e.isBoss) {
          this.clampEntityToArena(e);
          continue;
        }
      }

      // Dedicated Form 2 Awakened Boss special attack state machine!
      if (e.isBoss && e.bossId && e.bossForm === 2) {
        const handled = this.updateBossForm2Pattern(e, dt);
        if (handled) {
          this.clampEntityToArena(e);
          const pd = Math.hypot(this.player.x - e.x, this.player.y - e.y);
          if (e.bossPattern !== 'teleport_slash' && pd < this.player.radius + e.radius - 4) {
            this.damagePlayer(e.damage, e.x, e.y);
          }
          continue;
        }
      }

      const angleToPlayer = Math.atan2(dy, dx);

      if (e.state === 'recover') {
        e.recoverTimer -= dt;
        // Brief vulnerable recovery window — enemies stand still with shield lowered!
        if (e.recoverTimer <= 0) {
          e.state = 'chase';
          e.attackTimer =
            e.role === 'sniper'
              ? 1.7 + Math.random() * 0.5
              : e.role === 'brute'
                ? 1.85 + Math.random() * 0.5
                : 1.45 + Math.random() * 0.45;
        }
      } else if (e.state === 'lunge') {
        e.lungeTimer -= dt;
        e.x += e.lungeVx * dt;
        e.y += e.lungeVy * dt;
        // Zone Guardian dual greatsword dash-slash arc
        if (e.weaponType === 'greatswords' && e.bossSlashPending && e.lungeTimer <= 0.16) {
          e.bossSlashPending = false;
          sound.playSlash(2);
          this.slashes.push({
            x: e.x + Math.cos(e.aimAngle) * 12,
            y: e.y + Math.sin(e.aimAngle) * 12,
            angle: e.aimAngle,
            radius: 96,
            arc: Math.PI * 1.15,
            life: 0.22,
            maxLife: 0.22,
            comboStep: 2,
            color: isNightmare ? '#fb7185' : '#f43f5e',
            coreColor: '#fef08a',
          });
          if (Math.hypot(this.player.x - e.x, this.player.y - e.y) <= 102) {
            const pAng = Math.atan2(this.player.y - e.y, this.player.x - e.x);
            if (Math.abs(normalizeAngle(pAng - e.aimAngle)) <= Math.PI * 0.65) {
              this.damagePlayer(Math.round(e.damage * 1.15), e.x, e.y);
            }
          }
        }
        if (e.lungeTimer <= 0) {
          e.state = 'recover';
          e.recoverTimer = e.isElite ? 0.66 : 0.58;
        }
      } else if (e.state === 'telegraph') {
        e.telegraphTimer -= dt;
        // Snipers & Tri-Cannon bosses gently track during the first half of wind-up, then lock aim so players can dodge!
        if (
          (e.role === 'sniper' || e.weaponType === 'tri_cannon') &&
          e.telegraphTimer > e.telegraphDuration * 0.42
        ) {
          e.aimAngle = angleToPlayer;
        }
        if (e.telegraphTimer <= 0) {
          if (e.role === 'chaser') {
            const lungeSpd = (isNightmare ? 375 : 315) * (e.isElite ? 1.2 : 1);
            e.lungeVx = Math.cos(e.aimAngle) * lungeSpd;
            e.lungeVy = Math.sin(e.aimAngle) * lungeSpd;
            e.lungeTimer = e.isElite ? 0.34 : 0.28;
            e.bossSlashPending = e.weaponType === 'greatswords';
            e.state = 'lunge';
          } else if (e.role === 'brute') {
            // Heavy ground slam shockwave
            sound.playSlam();
            e.slamVisualTimer = 0.55;
            e.weaponRecoil = 1;
            this.addShake(e.isElite ? 9 : 6, 0.18);
            this.spawnBurst(e.x, e.y, '#fb7185', 18, 175);
            this.spawnBurst(e.x, e.y, '#fde047', 10, 125);
            if (Math.hypot(this.player.x - e.x, this.player.y - e.y) <= e.slamRadius) {
              this.damagePlayer(Math.round(e.damage * 1.25), e.x, e.y);
            }
            // Shield drops during recovery window!
            e.state = 'recover';
            e.recoverTimer = isNightmare ? 0.68 : 0.9;
          } else {
            // Sniper laser-telegraphed volley or Tri-Barrel Cannon spread volley (blocked by Crystal Pillars!)
            e.weaponRecoil = 1;
            this.fireEnemyAttack(e, archetype.attackType === 'lunge' ? 'solar_bolt' : archetype.attackType);
            e.state = 'recover';
            e.recoverTimer = isNightmare ? 0.48 : 0.65;
          }
        }
      } else {
        // Role-specific positioning AI
        if (e.role === 'chaser') {
          // Chasers rush aggressively in packs to pressure player movement
          e.x += dirX * e.speed * dt;
          e.y += dirY * e.speed * dt;
          e.shieldAngle = angleToPlayer;
          if (e.attackTimer <= 0 && dist <= (e.weaponType === 'greatswords' ? 235 : 185)) {
            e.state = 'telegraph';
            e.aimAngle = angleToPlayer;
            e.telegraphDuration = 0.6;
            e.telegraphTimer = 0.6;
          }
        } else if (e.role === 'sniper') {
          if (perchedOnTower) {
            // Perched Watchtower sniper stays rooted on top and aims laser shots down
            if (e.attackTimer <= 0 && dist <= 520) {
              e.state = 'telegraph';
              e.aimAngle = angleToPlayer;
              e.telegraphDuration = 0.65;
              e.telegraphTimer = 0.65;
            }
          } else {
            // Snipers keep their distance and strafe around cover
            const preferredDist = e.weaponType === 'tri_cannon' ? 295 : 280;
            let moveX = 0;
            let moveY = 0;
            if (dist > preferredDist + 40) {
              moveX += dirX;
              moveY += dirY;
            } else if (dist < preferredDist - 55) {
              moveX -= dirX * 0.95;
              moveY -= dirY * 0.95;
            }
            moveX += -dirY * e.orbitDir * 0.55;
            moveY += dirX * e.orbitDir * 0.55;
            const m = Math.hypot(moveX, moveY) || 1;
            e.x += (moveX / m) * e.speed * dt;
            e.y += (moveY / m) * e.speed * dt;
            // Zone 10 Necromancer Sorcerer: occasional teleport + summon mini-skeleton!
            if (e.biomeId === 'necropolis' && !e.isBoss && Math.random() < dt * 0.22) {
              this.spawnBurst(e.x, e.y, '#10b981', 10, 120);
              const jumpAng = Math.random() * Math.PI * 2;
              const jumpDist = 110 + Math.random() * 80;
              e.x = Math.max(70, Math.min(ARENA_W - 70, e.x + Math.cos(jumpAng) * jumpDist));
              e.y = Math.max(70, Math.min(ARENA_H - 70, e.y + Math.sin(jumpAng) * jumpDist));
              this.spawnBurst(e.x, e.y, '#6ee7b7', 10, 120);
              if (this.enemies.length < 14 && Math.random() < 0.45) {
                this.spawnMiniSkeleton(e.x + (Math.random() - 0.5) * 44, e.y + (Math.random() - 0.5) * 44);
              }
            }
            // Zone 11 Astral Sentinel: occasional short gravity-warp blink
            if (e.biomeId === 'astral' && !e.isBoss && Math.random() < dt * 0.28) {
              this.spawnBurst(e.x, e.y, '#facc15', 8, 130);
              const warpAng = angleToPlayer + (Math.random() > 0.5 ? Math.PI / 2 : -Math.PI / 2);
              e.x = Math.max(70, Math.min(ARENA_W - 70, e.x + Math.cos(warpAng) * 78));
              e.y = Math.max(70, Math.min(ARENA_H - 70, e.y + Math.sin(warpAng) * 78));
            }
            if (e.attackTimer <= 0 && dist <= 460) {
              e.state = 'telegraph';
              e.aimAngle = angleToPlayer;
              e.telegraphDuration = 0.6;
              e.telegraphTimer = 0.6;
            }
          }
        } else {
          // Shielded Brute advances steadily, rotating front shield slowly toward player
          e.x += dirX * e.speed * dt;
          e.y += dirY * e.speed * dt;
          const diff = normalizeAngle(angleToPlayer - e.shieldAngle);
          const turnSpeed = isNightmare ? 2.4 : 1.75;
          e.shieldAngle += Math.sign(diff) * Math.min(Math.abs(diff), turnSpeed * dt);

          if (e.attackTimer <= 0 && dist <= e.slamRadius + 24) {
            e.state = 'telegraph';
            e.aimAngle = e.shieldAngle;
            e.telegraphDuration = 0.6;
            e.telegraphTimer = 0.6;
          }
        }
      }

      // Smoothly rotate each enemy's held weapon toward its target angle for clear readability
      const weaponTarget =
        e.state === 'telegraph' || e.state === 'lunge'
          ? e.aimAngle
          : e.weaponType === 'hammer_shield'
            ? e.shieldAngle
            : angleToPlayer;
      const weaponTurnSpeed =
        e.state === 'telegraph' || e.state === 'lunge'
          ? 16
          : e.weaponType === 'hammer_shield'
            ? 8
            : 10;
      const weaponDelta = normalizeAngle(weaponTarget - e.weaponAngle);
      e.weaponAngle += weaponDelta * Math.min(1, weaponTurnSpeed * dt);

      // Soft separation between enemies
      for (const other of this.enemies) {
        if (other === e) continue;
        const sx = e.x - other.x;
        const sy = e.y - other.y;
        const sd = Math.hypot(sx, sy);
        const minSd = e.radius + other.radius + 4;
        if (sd > 0.01 && sd < minSd) {
          const push = ((minSd - sd) / minSd) * 90 * dt;
          e.x += (sx / sd) * push;
          e.y += (sy / sd) * push;
        }
      }

      this.clampEntityToArena(e);

      // Contact damage check (lower priority when enemy is recovering)
      const playerDist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (e.state !== 'recover' && playerDist < this.player.radius + e.radius - 4) {
        this.damagePlayer(e.damage, e.x, e.y);
      }
    }
  }

  private getTriCannonOffsets(e: Enemy): number[] {
    if (e.weaponType === 'tri_cannon') {
      return this.mode === 'nightmare'
        ? [-0.36, -0.18, 0, 0.18, 0.36]
        : [-0.26, 0, 0.26];
    }
    return [0];
  }

  private getWeaponMuzzleOffset(e: Enemy): number {
    if (e.weaponType === 'tri_cannon') return e.radius + 26;
    if (e.weaponType === 'rifle') return e.radius + 22;
    return e.radius;
  }

  private spawnMiniSkeleton(x: number, y: number): void {
    const modeMult = getModeBossMultiplier(this.mode);
    const zScale = Math.pow(1.22, Math.max(0, this.zone - 1));
    this.enemies.push({
      id: this.nextEntityId++,
      biomeId: 'necropolis',
      x: Math.max(70, Math.min(ARENA_W - 70, x)),
      y: Math.max(70, Math.min(ARENA_H - 70, y)),
      vx: 0,
      vy: 0,
      radius: 13,
      hp: Math.round(52 * zScale * modeMult.hp * 0.6),
      maxHp: Math.round(52 * zScale * modeMult.hp * 0.6),
      speed: 145 * modeMult.spd,
      damage: Math.round(14 * zScale * modeMult.dmg),
      dropValue: 4,
      isElite: false,
      role: 'chaser',
      animTime: Math.random() * 4,
      hitFlash: 0.12,
      attackTimer: 1.4,
      state: 'chase',
      telegraphTimer: 0,
      telegraphDuration: 0.55,
      recoverTimer: 0,
      aimAngle: 0,
      shieldAngle: 0,
      slamRadius: 0,
      lungeVx: 0,
      lungeVy: 0,
      lungeTimer: 0,
      knockVx: 0,
      knockVy: 0,
      orbitDir: Math.random() > 0.5 ? 1 : -1,
      weaponAngle: 0,
      weaponType: 'claws',
      weaponRecoil: 0,
      bossSlashPending: false,
      slamVisualTimer: 0,
      stunTimer: 0,
      isBoss: false,
      bossId: null,
      bossForm: 1,
      bossForm1MaxHp: 0,
      bossTransforming: false,
      bossInvulnerable: false,
      bossPattern: 'none',
      bossPatternStep: 0,
      bossPatternTimer: 0,
      bossTeleportX: x,
      bossTeleportY: y,
      bossBeamStartAngle: 0,
      bossAuraTimer: 0,
      bossSpecialCooldown: 0,
      towerHp: 0,
      towerMaxHp: 0,
      towerCollapsed: true,
      towerShake: 0,
      towerDropOffset: 0,
    });
  }

  private fireEnemyAttack(
    e: Enemy,
    type: 'void_orb' | 'solar_bolt' | 'soul_bolt' | 'star_lance' | 'astral_laser'
  ): void {
    const isNightmare = this.mode === 'nightmare';
    const spdBase = isNightmare ? 310 : 255;
    const muzzleDist = this.getWeaponMuzzleOffset(e);

    if (e.weaponType === 'tri_cannon') {
      const shots = this.getTriCannonOffsets(e);
      const color =
        type === 'solar_bolt'
          ? '#f97316'
          : type === 'soul_bolt'
            ? '#10b981'
            : type === 'star_lance'
              ? '#facc15'
              : type === 'astral_laser'
                ? isNightmare
                  ? '#fb7185'
                  : '#e879f9'
                : isNightmare
                  ? '#f43f5e'
                  : '#a855f7';
      const coreColor =
        type === 'solar_bolt'
          ? '#fef08a'
          : type === 'soul_bolt'
            ? '#d1fae5'
            : type === 'star_lance'
              ? '#ffffff'
              : type === 'astral_laser'
                ? '#ecfeff'
                : '#f3e8ff';
      shots.forEach((off) => {
        const a = e.aimAngle + off;
        this.projectiles.push({
          x: e.x + Math.cos(a) * muzzleDist,
          y: e.y + Math.sin(a) * muzzleDist,
          vx: Math.cos(a) * spdBase * 1.2,
          vy: Math.sin(a) * spdBase * 1.2,
          radius: 10,
          damage: e.damage,
          life: 2.7,
          maxLife: 2.7,
          fromPlayer: false,
          color,
          coreColor,
          pierce: 0,
          hitIds: new Set(),
        });
      });
      return;
    }

    if (type === 'soul_bolt') {
      const shots = [-0.12, 0.12];
      shots.forEach((off) => {
        const a = e.aimAngle + off;
        this.projectiles.push({
          x: e.x + Math.cos(a) * muzzleDist,
          y: e.y + Math.sin(a) * muzzleDist,
          vx: Math.cos(a) * spdBase * 1.1,
          vy: Math.sin(a) * spdBase * 1.1,
          radius: 9,
          damage: e.damage,
          life: 2.9,
          maxLife: 2.9,
          fromPlayer: false,
          color: '#10b981',
          coreColor: '#d1fae5',
          pierce: 0,
          hitIds: new Set(),
        });
      });
      return;
    }

    if (type === 'star_lance') {
      const shots = [-0.08, 0, 0.08];
      shots.forEach((off) => {
        const a = e.aimAngle + off;
        this.projectiles.push({
          x: e.x + Math.cos(a) * muzzleDist,
          y: e.y + Math.sin(a) * muzzleDist,
          vx: Math.cos(a) * spdBase * 1.38,
          vy: Math.sin(a) * spdBase * 1.38,
          radius: 8,
          damage: e.damage,
          life: 2.4,
          maxLife: 2.4,
          fromPlayer: false,
          color: '#facc15',
          coreColor: '#ffffff',
          pierce: 0,
          hitIds: new Set(),
        });
      });
      return;
    }

    if (type === 'void_orb') {
      const shots = [0];
      shots.forEach((off) => {
        const a = e.aimAngle + off;
        this.projectiles.push({
          x: e.x + Math.cos(a) * muzzleDist,
          y: e.y + Math.sin(a) * muzzleDist,
          vx: Math.cos(a) * spdBase * 1.12,
          vy: Math.sin(a) * spdBase * 1.12,
          radius: 9,
          damage: e.damage,
          life: 2.8,
          maxLife: 2.8,
          fromPlayer: false,
          color: isNightmare ? '#f43f5e' : '#a855f7',
          coreColor: isNightmare ? '#ffe4e6' : '#f3e8ff',
          pierce: 0,
          hitIds: new Set(),
        });
      });
    } else if (type === 'solar_bolt') {
      const shots = [0];
      shots.forEach((off) => {
        const a = e.aimAngle + off;
        this.projectiles.push({
          x: e.x + Math.cos(a) * muzzleDist,
          y: e.y + Math.sin(a) * muzzleDist,
          vx: Math.cos(a) * spdBase * 1.24,
          vy: Math.sin(a) * spdBase * 1.24,
          radius: 8,
          damage: e.damage,
          life: 2.6,
          maxLife: 2.6,
          fromPlayer: false,
          color: '#f97316',
          coreColor: '#fef08a',
          pierce: 0,
          hitIds: new Set(),
        });
      });
    } else {
      // Cosmic Astral Drone fast sniper rail shots
      const shots = [-0.05, 0.05];
      shots.forEach((off) => {
        const a = e.aimAngle + off;
        this.projectiles.push({
          x: e.x + Math.cos(a) * muzzleDist,
          y: e.y + Math.sin(a) * muzzleDist,
          vx: Math.cos(a) * spdBase * 1.32,
          vy: Math.sin(a) * spdBase * 1.32,
          radius: 8,
          damage: e.damage,
          life: 2.5,
          maxLife: 2.5,
          fromPlayer: false,
          color: isNightmare ? '#fb7185' : '#e879f9',
          coreColor: '#ecfeff',
          pierce: 0,
          hitIds: new Set(),
        });
      });
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (
        p.life <= 0 ||
        p.x < 24 ||
        p.x > ARENA_W - 24 ||
        p.y < 24 ||
        p.y > ARENA_H - 24
      ) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Obstacles block enemy projectiles
      if (!p.fromPlayer) {
        let hitObs = false;
        for (const obs of this.obstacles) {
          if (Math.hypot(p.x - obs.x, p.y - obs.y) < obs.radius + p.radius * 0.5) {
            this.spawnBurst(p.x, p.y, p.color, 4, 70);
            hitObs = true;
            break;
          }
        }
        if (hitObs) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.homing && p.fromPlayer && this.enemies.length > 0) {
        let target: Enemy | null = null;
        let bestD = 560;
        for (const en of this.enemies) {
          const d = Math.hypot(en.x - p.x, en.y - p.y);
          if (d < bestD) {
            bestD = d;
            target = en;
          }
        }
        if (target) {
          const wantAng = Math.atan2(target.y - p.y, target.x - p.x);
          const curSpd = Math.hypot(p.vx, p.vy) || 340;
          const targetSpd = Math.min(460, curSpd + 180 * dt);
          p.vx += (Math.cos(wantAng) * targetSpd - p.vx) * Math.min(1, dt * 7);
          p.vy += (Math.sin(wantAng) * targetSpd - p.vy) * Math.min(1, dt * 7);
        }
      }

      if (p.fromPlayer) {
        let removed = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (p.hitIds.has(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.radius) {
            p.hitIds.add(e.id);
            const ang = Math.atan2(p.vy, p.vx);
            // Evolved Nova Starblade pierces walls & towers (deals damage directly through standing towers)
            this.damageEnemy(e, p.damage, ang, false, 140, Boolean(p.pierceTowers));
            if (p.voidBurnDmg && e.hp > 0) {
              e.voidBurnTimer = 2.6;
              e.voidBurnDmg = p.voidBurnDmg;
              if (!e.voidBurnTick) e.voidBurnTick = 0.5;
            }
            sound.playHit(false);
            if (p.pierce <= 0) {
              this.projectiles.splice(i, 1);
              removed = true;
              break;
            }
            p.pierce -= 1;
          }
        }
        if (removed) continue;
      } else {
        if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < this.player.radius + p.radius - 3) {
          this.damagePlayer(p.damage, p.x, p.y);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    const save = this.getSave();
    const skin = getSkinById(save.selectedSkin);
    const magnetRange = Math.round((95 + save.upgrades.magnet * 32) * skin.perks.magnetMult);

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;

      // Bounce arc physics
      if (pk.z > 0 || pk.vz !== 0) {
        pk.vz -= 520 * dt;
        pk.z += pk.vz * dt;
        if (pk.z <= 0) {
          pk.z = 0;
          if (Math.abs(pk.vz) > 45) {
            pk.vz = -pk.vz * 0.42;
            pk.vx *= 0.65;
            pk.vy *= 0.65;
          } else {
            pk.vz = 0;
          }
        }
      }

      pk.vx *= Math.pow(0.05, dt);
      pk.vy *= Math.pow(0.05, dt);

      const dx = this.player.x - pk.x;
      const dy = this.player.y - pk.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (
        (pk.kind === 'cryogon' && (dist < magnetRange || this.zoneTransitionState === 'clearing')) ||
        (pk.kind === 'med' && dist < 85 && this.player.hp < this.player.maxHp)
      ) {
        pk.magnetized = true;
      }

      if (pk.magnetized && pk.age > 0.14) {
        const pullSpeed = 480 + Math.min(340, pk.age * 160);
        pk.vx = (dx / dist) * pullSpeed;
        pk.vy = (dy / dist) * pullSpeed;
      }

      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;

      // Keep inside arena
      pk.x = Math.max(40, Math.min(ARENA_W - 40, pk.x));
      pk.y = Math.max(40, Math.min(ARENA_H - 40, pk.y));

      if (dist < this.player.radius + 16 && pk.age > 0.12) {
        if (pk.kind === 'cryogon') {
          this.cryogonsRun += pk.value;
          this.cryogonsDropsRun += pk.value;
          this.callbacks.onCryogonsCollected(pk.value);
          if (this.mode === 'extraction') {
            this.unbankedCryogons += pk.value;
          } else {
            this.callbacks.onAddCryogons(pk.value, 'drop');
          }
          sound.playCryogonPickup();
          this.spawnBurst(pk.x, pk.y, this.mode === 'extraction' ? '#fbbf24' : '#67e8f9', 5, 75);
          this.floatingTexts.push({
            x: pk.x,
            y: pk.y - 12,
            vy: -42,
            text: `+${pk.value}`,
            color: this.mode === 'extraction' ? '#fde047' : '#67e8f9',
            life: 0.6,
            maxLife: 0.6,
            scale: 0.9,
          });
        } else if (pk.kind === 'overcharge') {
          this.player.overchargeTimer = Math.max(this.player.overchargeTimer, pk.value);
          this.player.dashCooldown = 0;
          sound.playOvercharge();
          this.spawnBurst(pk.x, pk.y, '#facc15', 14, 140);
          this.spawnBurst(pk.x, pk.y, '#38bdf8', 10, 110);
          this.floatingTexts.push({
            x: pk.x,
            y: pk.y - 16,
            vy: -48,
            text: 'OVERCHARGE!',
            color: '#fde047',
            life: 0.9,
            maxLife: 0.9,
            scale: 1.08,
          });
        } else {
          const healAmt = Math.min(this.player.maxHp - this.player.hp, pk.value);
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + pk.value);
          sound.playHeal();
          this.spawnBurst(pk.x, pk.y, '#4ade80', 8, 90);
          this.floatingTexts.push({
            x: pk.x,
            y: pk.y - 12,
            vy: -42,
            text: `+${healAmt > 0 ? healAmt : pk.value} HP`,
            color: '#4ade80',
            life: 0.72,
            maxLife: 0.72,
            scale: 0.95,
          });
        }
        this.pickups.splice(i, 1);
        this.emitHud();
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.railBeams.length - 1; i >= 0; i--) {
      this.railBeams[i].life -= dt;
      if (this.railBeams[i].life <= 0) this.railBeams.splice(i, 1);
    }

    for (let i = this.vortexes.length - 1; i >= 0; i--) {
      const vx = this.vortexes[i];
      vx.life -= dt;
      // Gently pull nearby non-boss enemies inward toward the mini black-hole (stronger when evolved!)
      const pullStrength = vx.strong ? 340 : 190;
      for (const e of this.enemies) {
        if (e.isBoss) continue;
        const dx = vx.x - e.x;
        const dy = vx.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d > 8 && d < vx.radius) {
          const pull = (1 - d / vx.radius) * pullStrength * dt;
          e.x += (dx / d) * pull;
          e.y += (dy / d) * pull;
        }
      }
      if (vx.life <= 0) {
        // Infinity World-Splitter mini black-hole implosion on collapse
        if (vx.implosionDmg && vx.implosionDmg > 0) {
          this.shockwaveRings.push({
            x: vx.x,
            y: vx.y,
            radius: 14,
            maxRadius: vx.radius,
            speed: 480,
            thickness: 12,
            color: '#f0abfc',
            coreColor: '#67e8f9',
            damage: 0,
            hitPlayer: true,
            fromBoss: false,
          });
          this.spawnBurst(vx.x, vx.y, '#67e8f9', 18, 240);
          this.spawnBurst(vx.x, vx.y, '#e879f9', 16, 200);
          this.addShake(7, 0.14);
          sound.playSlam();
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (Math.hypot(e.x - vx.x, e.y - vx.y) <= vx.radius + e.radius) {
              const ang = Math.atan2(vx.y - e.y, vx.x - e.x);
              this.damageEnemy(e, vx.implosionDmg, ang, false, -110);
            }
          }
        }
        this.vortexes.splice(i, 1);
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.bossAfterimages.length - 1; i >= 0; i--) {
      this.bossAfterimages[i].life -= dt;
      if (this.bossAfterimages[i].life <= 0) this.bossAfterimages.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.08, dt);
      pt.vy *= Math.pow(0.08, dt);
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.25, dt);
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateBossForm2Pattern(e: Enemy, dt: number): boolean {
    if (!e.bossId) return false;
    const isNightmare = this.mode === 'nightmare';
    const pace = isNightmare ? 1.18 : 1;
    const spec = getBossFormSpec(e.bossId, 2);
    const dx = this.player.x - e.x;
    const dy = this.player.y - e.y;
    const angleToPlayer = Math.atan2(dy, dx);

    // If idle between signature Form 2 attacks, count down to launch next pattern
    if (e.bossPattern === 'none') {
      e.bossSpecialCooldown -= dt * pace;
      if (e.bossSpecialCooldown <= 0 && e.state === 'chase') {
        e.state = 'telegraph';
        e.bossPatternStep = 0;
        e.bossPatternTimer = 0;
        e.aimAngle = angleToPlayer;
        e.weaponAngle = angleToPlayer;

        if (e.bossId === 'kryos') {
          e.bossPattern = 'frost_waves';
          e.telegraphDuration = 0.68;
          e.telegraphTimer = e.telegraphDuration;
        } else if (e.bossId === 'vexor') {
          e.bossPattern = 'teleport_slash';
          this.pickBossTeleportSpot(e);
          e.telegraphDuration = 0.42;
          e.telegraphTimer = e.telegraphDuration;
        } else if (e.bossId === 'helios') {
          e.bossPattern = 'dual_beam';
          e.bossBeamStartAngle = angleToPlayer - Math.PI * 0.25;
          e.telegraphDuration = 0.72;
          e.telegraphTimer = e.telegraphDuration;
        } else if (e.bossId === 'malakor') {
          // Malakor Form 2 alternates crisscrossing spectral emerald beams & soul-vortex volleys
          if (Math.random() < 0.52) {
            e.bossPattern = 'dual_beam';
            e.bossBeamStartAngle = angleToPlayer - Math.PI * 0.35;
            e.telegraphDuration = 0.65;
          } else {
            e.bossPattern = 'bullet_ring';
            e.telegraphDuration = 0.54;
          }
          e.telegraphTimer = e.telegraphDuration;
        } else if (e.bossId === 'aurelion') {
          // Aurelion Form 2 alternates sweeping starlight lasers & hyper-speed dash-slashes
          if (Math.random() < 0.5) {
            e.bossPattern = 'dual_beam';
            e.bossBeamStartAngle = angleToPlayer - Math.PI * 0.28;
            e.telegraphDuration = 0.62;
          } else {
            e.bossPattern = 'teleport_slash';
            this.pickBossTeleportSpot(e);
            e.telegraphDuration = 0.36;
          }
          e.telegraphTimer = e.telegraphDuration;
        } else {
          e.bossPattern = 'bullet_ring';
          e.telegraphDuration = 0.56;
          e.telegraphTimer = e.telegraphDuration;
        }
        return true;
      }
      return false;
    }

    // ── KRYOS FORM 2: Multi-wave frost shockwaves + radial icicle volley
    if (e.bossPattern === 'frost_waves') {
      if (e.state === 'telegraph') {
        e.telegraphTimer -= dt;
        e.aimAngle = angleToPlayer;
        if (e.telegraphTimer <= 0) {
          e.state = 'lunge';
          e.bossPatternStep = 0;
          e.bossPatternTimer = 0;
          this.addShake(9, 0.28);
        }
        return true;
      }

      e.bossPatternTimer -= dt;
      if (e.bossPatternTimer <= 0) {
        const waveIdx = e.bossPatternStep;
        sound.playBossFrostWave();
        this.addShake(7 + waveIdx * 2, 0.22);
        this.shockwaveRings.push({
          x: e.x,
          y: e.y,
          radius: 18,
          maxRadius: 340 + waveIdx * 55,
          speed: 255 + waveIdx * 42,
          thickness: 12,
          color: waveIdx % 2 === 0 ? spec.accentHex : spec.accentSecondaryHex,
          coreColor: '#ffffff',
          damage: Math.round(e.damage * 0.85),
          hitPlayer: false,
          fromBoss: true,
        });

        // Radial icicle shards between shockwave crests
        const count = 8 + waveIdx * 2;
        const baseRot = angleToPlayer + waveIdx * (Math.PI / count);
        for (let i = 0; i < count; i++) {
          const ang = baseRot + (i / count) * Math.PI * 2;
          const spd = 250 + waveIdx * 25;
          this.projectiles.push({
            x: e.x + Math.cos(ang) * (e.radius + 8),
            y: e.y + Math.sin(ang) * (e.radius + 8),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 7,
            damage: Math.round(e.damage * 0.72),
            life: 2.2,
            maxLife: 2.2,
            fromPlayer: false,
            color: spec.accentHex,
            coreColor: '#ffffff',
            pierce: 0,
            hitIds: new Set(),
          });
        }

        e.bossPatternStep += 1;
        e.bossPatternTimer = 0.48;
        if (e.bossPatternStep >= 3) {
          e.bossPattern = 'none';
          e.state = 'recover';
          e.recoverTimer = 0.65;
          e.bossSpecialCooldown = 3.2;
        }
      }
      return true;
    }

    // ── VEXOR FORM 2: Rapid chained teleport-slashes with afterimages
    if (e.bossPattern === 'teleport_slash') {
      if (e.state === 'telegraph') {
        e.telegraphTimer -= dt;
        e.aimAngle = Math.atan2(this.player.y - e.bossTeleportY, this.player.x - e.bossTeleportX);
        if (e.telegraphTimer <= 0) {
          // Leave glowing abyssal afterimage at departure point
          this.bossAfterimages.push({
            x: e.x,
            y: e.y,
            bossId: e.bossId,
            form: 2,
            facing: this.player.x >= e.x ? 1 : -1,
            color: spec.accentHex,
            life: 0.42,
            maxLife: 0.42,
          });
          this.spawnBurst(e.x, e.y, spec.accentHex, 14, 150);

          // Blink to target rift & execute sweeping void slash
          e.x = e.bossTeleportX;
          e.y = e.bossTeleportY;
          e.aimAngle = Math.atan2(this.player.y - e.y, this.player.x - e.x);
          e.weaponAngle = e.aimAngle;
          sound.playBossTeleport();
          this.addShake(8, 0.18);
          this.spawnBurst(e.x, e.y, spec.accentSecondaryHex, 16, 175);

          const slashRange = 112;
          this.slashes.push({
            x: e.x,
            y: e.y,
            angle: e.aimAngle,
            radius: slashRange,
            arc: Math.PI * 1.15,
            life: 0.24,
            maxLife: 0.24,
            comboStep: 2,
            color: spec.accentHex,
            coreColor: '#ffffff',
          });

          // Void dagger spread burst
          for (const off of [-0.4, -0.15, 0.15, 0.4]) {
            const ang = e.aimAngle + off;
            this.projectiles.push({
              x: e.x + Math.cos(ang) * 24,
              y: e.y + Math.sin(ang) * 24,
              vx: Math.cos(ang) * 340,
              vy: Math.sin(ang) * 340,
              radius: 7,
              damage: Math.round(e.damage * 0.78),
              life: 1.75,
              maxLife: 1.75,
              fromPlayer: false,
              color: spec.accentSecondaryHex,
              coreColor: '#fff1f2',
              pierce: 0,
              hitIds: new Set(),
            });
          }

          // Check close slash hit against player
          const pDist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
          if (pDist < slashRange + this.player.radius * 0.6) {
            const pAng = Math.atan2(this.player.y - e.y, this.player.x - e.x);
            if (Math.abs(normalizeAngle(pAng - e.aimAngle)) < 1.0) {
              this.damagePlayer(Math.round(e.damage * 1.05), e.x, e.y);
            }
          }

          e.bossPatternStep += 1;
          if (e.bossPatternStep >= 3) {
            e.bossPattern = 'none';
            e.state = 'recover';
            e.recoverTimer = 0.72;
            e.bossSpecialCooldown = 2.9;
          } else {
            this.pickBossTeleportSpot(e);
            e.telegraphDuration = 0.36;
            e.telegraphTimer = e.telegraphDuration;
          }
        }
        return true;
      }
      return true;
    }

    // ── HELIOS FORM 2: Dual rotating solar beams
    if (e.bossPattern === 'dual_beam') {
      if (e.state === 'telegraph') {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          e.state = 'lunge';
          e.bossPatternTimer = 2.15;
          sound.playBossSolarBeam();
          this.addShake(11, 0.32);
          this.activeBeams.push({
            bossEntityId: e.id,
            startAngle: e.bossBeamStartAngle,
            elapsed: 0,
            duration: 2.15,
            sweepRad: Math.PI * 1.15,
            length: 760,
            width: 24,
            color: spec.accentHex,
            coreColor: '#ffffff',
            damage: Math.round(e.damage * 0.92),
            hitCooldown: 0,
          });
          e.bossPatternStep = 0;
        }
        return true;
      }

      e.bossPatternTimer -= dt;
      // Periodic solar ember bolts radiating outward while sweeping
      e.bossPatternStep += dt;
      if (e.bossPatternStep >= 0.45) {
        e.bossPatternStep = 0;
        const base = angleToPlayer + Math.random() * 0.4;
        for (let i = 0; i < 6; i++) {
          const ang = base + (i / 6) * Math.PI * 2;
          this.projectiles.push({
            x: e.x + Math.cos(ang) * (e.radius + 10),
            y: e.y + Math.sin(ang) * (e.radius + 10),
            vx: Math.cos(ang) * 235,
            vy: Math.sin(ang) * 235,
            radius: 7,
            damage: Math.round(e.damage * 0.65),
            life: 2.4,
            maxLife: 2.4,
            fromPlayer: false,
            color: spec.accentSecondaryHex,
            coreColor: '#fef9c3',
            pierce: 0,
            hitIds: new Set(),
          });
        }
      }
      if (e.bossPatternTimer <= 0) {
        e.bossPattern = 'none';
        e.state = 'recover';
        e.recoverTimer = 0.78;
        e.bossSpecialCooldown = 3.4;
      }
      return true;
    }

    // ── OMEGA FORM 2: High-speed alternating bullet-hell rings
    if (e.bossPattern === 'bullet_ring') {
      if (e.state === 'telegraph') {
        e.telegraphTimer -= dt;
        e.aimAngle = angleToPlayer;
        if (e.telegraphTimer <= 0) {
          e.state = 'lunge';
          e.bossPatternStep = 0;
          e.bossPatternTimer = 0;
          this.addShake(10, 0.25);
        }
        return true;
      }

      e.bossPatternTimer -= dt;
      if (e.bossPatternTimer <= 0) {
        const ringIdx = e.bossPatternStep;
        sound.playBossBulletRing();
        this.addShake(6, 0.16);
        const count = ringIdx === 1 ? 16 : 14;
        const speed = 265 + ringIdx * 34;
        const rot = e.aimAngle + ringIdx * (Math.PI / count);
        for (let i = 0; i < count; i++) {
          const ang = rot + (i / count) * Math.PI * 2;
          this.projectiles.push({
            x: e.x + Math.cos(ang) * (e.radius + 10),
            y: e.y + Math.sin(ang) * (e.radius + 10),
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: 7,
            damage: Math.round(e.damage * 0.78),
            life: 2.8,
            maxLife: 2.8,
            fromPlayer: false,
            color: i % 2 === 0 ? spec.accentHex : spec.accentSecondaryHex,
            coreColor: '#ffffff',
            pierce: 0,
            hitIds: new Set(),
          });
        }
        this.shockwaveRings.push({
          x: e.x,
          y: e.y,
          radius: 16,
          maxRadius: 170,
          speed: 380,
          thickness: 6,
          color: ringIdx % 2 === 0 ? spec.accentHex : spec.accentSecondaryHex,
          coreColor: '#ffffff',
          damage: 0,
          hitPlayer: true,
          fromBoss: true,
        });

        e.bossPatternStep += 1;
        e.bossPatternTimer = 0.44;
        if (e.bossPatternStep >= 3) {
          e.bossPattern = 'none';
          e.state = 'recover';
          e.recoverTimer = 0.68;
          e.bossSpecialCooldown = 2.85;
        }
      }
      return true;
    }

    return false;
  }

  private pickBossTeleportSpot(e: Enemy): void {
    const pad = 110;
    const minDist = 118;
    const maxDist = 205;
    let bestX = e.x;
    let bestY = e.y;
    for (let attempt = 0; attempt < 12; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const tx = Math.max(pad, Math.min(ARENA_W - pad, this.player.x + Math.cos(ang) * dist));
      const ty = Math.max(pad, Math.min(ARENA_H - pad, this.player.y + Math.sin(ang) * dist));
      const clear = !this.obstacles.some((obs) => Math.hypot(tx - obs.x, ty - obs.y) < obs.radius + e.radius + 14);
      bestX = tx;
      bestY = ty;
      if (clear) break;
    }
    e.bossTeleportX = bestX;
    e.bossTeleportY = bestY;
  }

  private updateShockwaveRings(dt: number): void {
    for (let i = this.shockwaveRings.length - 1; i >= 0; i--) {
      const ring = this.shockwaveRings[i];
      ring.radius += ring.speed * dt;
      if (ring.damage > 0 && !ring.hitPlayer && this.screen === 'PLAYING' && !this.bossTransformState) {
        const dist = Math.hypot(this.player.x - ring.x, this.player.y - ring.y);
        if (Math.abs(dist - ring.radius) <= ring.thickness * 0.72 + this.player.radius * 0.65) {
          if (this.player.dashTimer <= 0 && this.player.invulnTimer <= 0) {
            ring.hitPlayer = true;
            this.damagePlayer(ring.damage, ring.x, ring.y);
          }
        }
      }
      if (ring.radius >= ring.maxRadius) {
        this.shockwaveRings.splice(i, 1);
      }
    }
  }

  private updateActiveBeams(dt: number): void {
    for (let i = this.activeBeams.length - 1; i >= 0; i--) {
      const beam = this.activeBeams[i];
      const boss = this.enemies.find((e) => e.id === beam.bossEntityId);
      if (!boss || boss.bossTransforming) {
        this.activeBeams.splice(i, 1);
        continue;
      }

      beam.elapsed += dt;
      beam.hitCooldown = Math.max(0, beam.hitCooldown - dt);
      const [a1, a2] = computeDualBeamAngles(
        beam.startAngle,
        beam.elapsed,
        beam.duration,
        beam.sweepRad
      );

      // Emit glowing beam impact sparks at arena edges
      if (Math.random() < dt * 28) {
        const ang = Math.random() > 0.5 ? a1 : a2;
        const d = 120 + Math.random() * 260;
        this.particles.push({
          x: boss.x + Math.cos(ang) * d,
          y: boss.y + Math.sin(ang) * d,
          vx: (Math.random() - 0.5) * 90,
          vy: (Math.random() - 0.5) * 90,
          size: 4,
          color: Math.random() > 0.4 ? beam.color : '#ffffff',
          life: 0.2,
          maxLife: 0.2,
        });
      }

      // Check player collision against both opposing solar beams
      if (beam.hitCooldown <= 0 && this.screen === 'PLAYING' && !this.bossTransformState && this.player.dashTimer <= 0) {
        for (const ang of [a1, a2]) {
          const ex = boss.x + Math.cos(ang) * beam.length;
          const ey = boss.y + Math.sin(ang) * beam.length;
          const dist = pointToSegmentDistance(
            this.player.x,
            this.player.y,
            boss.x,
            boss.y,
            ex,
            ey
          );
          if (dist <= beam.width * 0.48 + this.player.radius * 0.72) {
            beam.hitCooldown = 0.45;
            this.damagePlayer(beam.damage, boss.x, boss.y);
            break;
          }
        }
      }

      if (beam.elapsed >= beam.duration) {
        this.activeBeams.splice(i, 1);
      }
    }
  }

  private updateZoneProgression(dt: number): void {
    if (
      this.zoneTransitionState === 'none' &&
      this.enemiesToSpawn <= 0 &&
      this.enemies.length === 0
    ) {
      // Advance to the next sub-wave before clearing the full Zone!
      if (this.currentWave < this.totalWaves) {
        this.startSubWave(this.currentWave + 1);
        return;
      }

      // All 3 waves cleared! Grant Zone Clear Bonus immediately & magnetize leftover Cryogons
      this.zoneTransitionState = 'clearing';
      this.zoneTransitionTimer = 1.45;
      this.zonesClearedRun += 1;
      this.callbacks.onZoneCleared(this.zonesClearedRun);
      sound.playZoneClear();

      const skin = getSkinById(this.getSave().selectedSkin);
      const bonus = Math.round(
        15 * this.zone * this.getModeMultiplier() * skin.perks.cryogonBonusMult
      );
      this.cryogonsRun += bonus;
      this.cryogonsBonusRun += bonus;
      this.callbacks.onCryogonsCollected(bonus);
      if (this.mode === 'extraction') {
        this.unbankedCryogons += bonus;
      } else {
        this.callbacks.onAddCryogons(bonus, 'bonus');
      }

      // Small heal breather between zones
      const heal = Math.round(this.player.maxHp * 0.16);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);

      this.showBanner(
        `ZONE ${this.zone} CLEAR`,
        this.mode === 'extraction'
          ? `+${bonus} Unbanked Bonus`
          : `+${bonus} Cryogon Bonus`,
        this.mode === 'nightmare'
          ? 'crimson'
          : this.mode === 'extraction'
            ? 'amber'
            : 'cyan'
      );

      this.spawnBurst(this.player.x, this.player.y, '#67e8f9', 26, 200);
      this.emitHud();
      return;
    }

    if (this.zoneTransitionState === 'clearing') {
      this.zoneTransitionTimer -= dt;
      if (this.zoneTransitionTimer <= 0) {
        if (this.mode === 'extraction') {
          // Sweep any remaining ground Cryogons before showing the Extraction decision modal
          for (let i = this.pickups.length - 1; i >= 0; i--) {
            const pk = this.pickups[i];
            if (pk.kind === 'cryogon') {
              this.cryogonsRun += pk.value;
              this.cryogonsDropsRun += pk.value;
              this.unbankedCryogons += pk.value;
              this.callbacks.onCryogonsCollected(pk.value);
              this.pickups.splice(i, 1);
            }
          }
          this.extractHeld = false;
          this.extractHoldTimer = 0;
          this.clearInputs();
          this.screen = 'EXTRACTION_CHOICE';
          this.zoneTransitionState = 'none';
          this.emitHud();
          return;
        }
        this.zoneTransitionState = 'warping';
        this.zoneTransitionTimer = 0.45;
      }
    } else if (this.zoneTransitionState === 'warping') {
      this.zoneTransitionTimer -= dt;
      this.wipeAlpha = Math.min(1, 1 - this.zoneTransitionTimer / 0.45);
      if (this.zoneTransitionTimer <= 0) {
        this.zoneTransitionState = 'none';
        this.beginZone(this.zone + 1, true);
        this.wipeAlpha = 1;
      }
    }
  }

  private emitHud(): void {
    const save = this.getSave();
    const biome = getBiomeForZone(this.zone);
    const activeBoss = this.enemies.find((e) => e.isBoss && e.bossId);
    let bossSnapshot: BossHudSnapshot | null = null;
    if (activeBoss && activeBoss.bossId) {
      if (this.bossTransformState && this.bossTransformState.entityId === activeBoss.id) {
        const st = this.bossTransformState;
        const spec = getBossFormSpec(activeBoss.bossId, 2);
        const f2Max = getBossForm2HpFromForm1(activeBoss.bossForm1MaxHp);
        const fill = computeTransformFillRatio(st.elapsed, st.duration);
        bossSnapshot = {
          id: activeBoss.bossId,
          name: spec.name,
          title: spec.title,
          form: 2,
          hp: Math.round(f2Max * fill),
          maxHp: f2Max,
          displayRatio: fill,
          ghostRatio: fill,
          transforming: true,
          accentHex: spec.accentHex,
          accentSecondaryHex: spec.accentSecondaryHex,
          phaseLabel: 'AWAKENING',
        };
      } else {
        const spec = getBossFormSpec(activeBoss.bossId, activeBoss.bossForm);
        const ratio = Math.max(0, Math.min(1, activeBoss.hp / Math.max(1, activeBoss.maxHp)));
        bossSnapshot = {
          id: activeBoss.bossId,
          name: spec.name,
          title: spec.title,
          form: activeBoss.bossForm,
          hp: Math.max(0, Math.ceil(activeBoss.hp)),
          maxHp: activeBoss.maxHp,
          displayRatio: ratio,
          ghostRatio: Math.max(ratio, this.bossGhostRatio),
          transforming: false,
          accentHex: spec.accentHex,
          accentSecondaryHex: spec.accentSecondaryHex,
          phaseLabel: activeBoss.bossForm === 2 ? 'PHASE II · OVERCHARGED' : 'PHASE I',
        };
      }
    }

    let bossCutscene: BossCutsceneSnapshot | null = null;
    if (this.bossTransformState) {
      const st = this.bossTransformState;
      const def = BOSS_DEFINITIONS[st.bossId];
      bossCutscene = {
        bossId: st.bossId,
        form2Name: def.form2.name,
        form2Title: def.form2.title,
        biomeName: biome.name,
        accentHex: def.form2.accentHex,
        accentSecondaryHex: def.form2.accentSecondaryHex,
        progress: Math.max(0, Math.min(1, st.elapsed / Math.max(0.01, st.duration))),
        id: st.bannerId,
      };
    }

    const bossDefeat: BossDefeatSnapshot | null = this.bossDefeatState
      ? {
          bossName: this.bossDefeatState.bossName,
          payout: this.bossDefeatState.payout,
          accentHex: this.bossDefeatState.accentHex,
          id: this.bossDefeatState.id,
        }
      : null;

    this.callbacks.onHudUpdate({
      screen: this.screen,
      mode: this.mode,
      zone: this.zone,
      biomeId: biome.id,
      biomeName: biome.name,
      isInfinite: this.zone >= 12,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      wave: this.currentWave,
      totalWaves: this.totalWaves,
      enemiesRemaining: this.enemies.length + this.enemiesToSpawn,
      enemiesTotal: this.enemiesTotal,
      enemiesDefeatedRun: this.enemiesDefeatedRun,
      cryogonsTotal: save.cryogons,
      cryogonsRun: this.cryogonsRun,
      cryogonsDropsRun: this.cryogonsDropsRun,
      cryogonsBonusRun: this.cryogonsBonusRun,
      unbankedCryogons: this.unbankedCryogons,
      extractHoldProgress: Math.max(
        0,
        Math.min(1, this.extractHoldTimer / this.extractHoldDuration)
      ),
      dashCooldownRatio:
        this.player.dashCooldownMax > 0
          ? Math.max(0, Math.min(1, this.player.dashCooldown / this.player.dashCooldownMax))
          : 0,
      dashReady: this.player.dashCooldown <= 0.01,
      comboCount: this.player.comboCount,
      highestZone: save.highestZone,
      highestZoneNightmare: save.highestZoneNightmare,
      highestZoneExtraction: save.highestZoneExtraction,
      newRecord: this.newRecord,
      zoneBanner: this.zoneBanner,
      eliteActive: this.enemies.some((e) => e.isElite && !e.isBoss),
      overchargeTimer: this.player.overchargeTimer,
      boss: bossSnapshot,
      bossCutscene,
      bossDefeat,
    });
  }

  // ===================== RENDER =====================

  private render(): void {
    const ctx = this.ctx;
    const biome = getBiomeForZone(this.zone);
    const isNightmare = this.mode === 'nightmare' && this.screen !== 'TITLE_MENU';

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    // Deep atmospheric outer void backdrop
    ctx.fillStyle = isNightmare ? '#1a060d' : biome.bgVoid;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Background starfield / nebula rifts (Infinity Space or subtle cosmic edge)
    this.renderBackdrop(ctx, biome.id, isNightmare);

    // Apply camera transform + screen shake
    const sx =
      this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;
    const sy =
      this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;

    ctx.save();
    ctx.translate(Math.round(this.viewW / 2 + sx), Math.round(this.viewH / 2 + sy));
    const camScale = this.renderScale * this.activeZoom;
    ctx.scale(camScale, camScale);
    ctx.translate(Math.round(-this.camX), Math.round(-this.camY));
    ctx.imageSmoothingEnabled = false;

    this.renderArenaFloor(ctx, biome.id, isNightmare);
    this.renderMagmaVents(ctx);
    this.renderPickups(ctx);
    this.renderAfterimages(ctx);
    this.renderBossAfterimages(ctx);
    this.renderTelegraphs(ctx, isNightmare);

    // Depth-sorted entities (obstacles, enemies, hero)
    const drawList: Array<{ y: number; draw: () => void }> = [];

    for (const obs of this.obstacles) {
      drawList.push({
        y: obs.y,
        draw: () => this.drawObstacle(ctx, obs, biome.id),
      });
    }

    for (const e of this.enemies) {
      drawList.push({
        y: e.y,
        draw: () => this.drawEnemy(ctx, e, isNightmare),
      });
    }

    drawList.push({
      y: this.player.y,
      draw: () => this.drawPlayer(ctx),
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.draw();
    }

    this.renderSlashes(ctx);
    this.renderShockwaveRings(ctx);
    this.renderActiveBeams(ctx);
    this.renderProjectiles(ctx);
    this.renderParticles(ctx);
    this.renderAmbientMotes(ctx, biome, isNightmare);
    this.renderFloatingTexts(ctx);

    ctx.restore();

    // Screen-space atmospheric tint & Nightmare crimson vignette
    this.renderAtmosphereOverlay(ctx, biome.ambientTint, isNightmare);

    // Cutscene radial energy vignette
    if (this.bossTransformState) {
      const def = BOSS_DEFINITIONS[this.bossTransformState.bossId];
      const pulse = 0.22 + 0.14 * Math.sin(this.elapsedTime * 14);
      const rg = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        Math.min(this.viewW, this.viewH) * 0.22,
        this.viewW / 2,
        this.viewH / 2,
        Math.max(this.viewW, this.viewH) * 0.72
      );
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(1, def.form2.glowRgba);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
      ctx.restore();
    }

    // Impact / transformation flash overlay
    if (this.bossFlashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.bossFlashAlpha * 0.72);
      ctx.fillStyle = this.bossFlashColor;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
      ctx.restore();
    }

    // Zone warp wipe
    if (this.wipeAlpha > 0) {
      ctx.fillStyle = isNightmare
        ? `rgba(24, 4, 12, ${this.wipeAlpha})`
        : `rgba(6, 14, 28, ${this.wipeAlpha})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    ctx.restore();
  }

  private renderBackdrop(
    ctx: CanvasRenderingContext2D,
    biomeId: BiomeId,
    isNightmare: boolean
  ): void {
    // Glowing nebula rifts in Infinity Space (and subtle outer glow in other biomes)
    if (biomeId === 'infinity') {
      const grad1 = ctx.createRadialGradient(
        this.viewW * 0.16,
        this.viewH * 0.25,
        10,
        this.viewW * 0.16,
        this.viewH * 0.25,
        this.viewW * 0.42
      );
      grad1.addColorStop(0, isNightmare ? 'rgba(244, 63, 94, 0.24)' : 'rgba(217, 70, 239, 0.22)');
      grad1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      const grad2 = ctx.createRadialGradient(
        this.viewW * 0.84,
        this.viewH * 0.72,
        10,
        this.viewW * 0.84,
        this.viewH * 0.72,
        this.viewW * 0.42
      );
      grad2.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
      grad2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Crisp twinkling stars outside the arena
    const starAlphaBase = biomeId === 'infinity' ? 0.95 : 0.35;
    for (const s of this.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(this.elapsedTime * s.speed + s.phase);
      ctx.globalAlpha = twinkle * starAlphaBase;
      ctx.fillStyle = isNightmare && s.color === '#7dd3fc' ? '#fda4af' : s.color;
      ctx.fillRect(
        Math.floor(s.x * this.viewW),
        Math.floor(s.y * this.viewH),
        s.size,
        s.size
      );
    }
    ctx.globalAlpha = 1;
  }

  private renderArenaFloor(
    ctx: CanvasRenderingContext2D,
    biomeId: BiomeId,
    isNightmare: boolean
  ): void {
    const biome = getBiomeForZone(this.zone);
    const tiles = this.sprites.floors[biomeId];

    // Drop platform shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(10, 14, ARENA_W, ARENA_H + 14);

    // Outer pixel wall bevel
    ctx.fillStyle = isNightmare ? '#9f1239' : biome.borderColor;
    ctx.fillRect(-10, -10, ARENA_W + 20, ARENA_H + 20);
    ctx.fillStyle = isNightmare ? '#3b0a17' : '#0b1322';
    ctx.fillRect(-5, -5, ARENA_W + 10, ARENA_H + 10);

    // Floor tiles
    for (let r = 0; r < ARENA_ROWS; r++) {
      for (let c = 0; c < ARENA_COLS; c++) {
        const tileIdx = this.floorGrid[r]?.[c] ?? 0;
        ctx.drawImage(tiles[tileIdx], c * TILE_PX, r * TILE_PX, TILE_PX, TILE_PX);
      }
    }

    // Center outpost emblem subtly painted into the floor
    ctx.save();
    ctx.translate(ARENA_W / 2, ARENA_H / 2);
    ctx.strokeStyle = isNightmare
      ? 'rgba(244, 63, 94, 0.25)'
      : biome.accentGlow;
    ctx.lineWidth = 4;
    ctx.strokeRect(-92, -92, 184, 184);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-65, -65, 130, 130);
    ctx.restore();

    // Inner arena perimeter glow
    ctx.strokeStyle = isNightmare
      ? 'rgba(244, 63, 94, 0.5)'
      : biome.accentGlow;
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, ARENA_W - 40, ARENA_H - 40);

    // Corner beacons
    const corners = [
      [24, 24],
      [ARENA_W - 24, 24],
      [24, ARENA_H - 24],
      [ARENA_W - 24, ARENA_H - 24],
    ];
    const pulse = 0.65 + 0.35 * Math.sin(this.elapsedTime * 4);
    ctx.fillStyle = isNightmare ? '#fb7185' : biome.borderColor;
    ctx.globalAlpha = pulse;
    for (const [cx, cy] of corners) {
      ctx.fillRect(cx - 8, cy - 8, 16, 16);
    }
    ctx.globalAlpha = 1;
  }

  private renderMagmaVents(ctx: CanvasRenderingContext2D): void {
    for (const v of this.magmaVents) {
      ctx.save();
      ctx.translate(v.x, v.y);
      // Dark stone grate
      ctx.fillStyle = '#1c0b07';
      ctx.fillRect(-26, -26, 52, 52);
      ctx.strokeStyle = '#5c2414';
      ctx.lineWidth = 3;
      ctx.strokeRect(-26, -26, 52, 52);

      if (v.state === 'idle') {
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(-16, -16, 32, 32);
      } else if (v.state === 'warn') {
        const flash = 0.45 + 0.55 * Math.abs(Math.sin(this.elapsedTime * 16));
        ctx.fillStyle = `rgba(251, 146, 60, ${flash})`;
        ctx.fillRect(-22, -22, 44, 44);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.strokeRect(-32, -32, 64, 64);
      } else {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(-28, -28, 56, 56);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-16, -16, 32, 32);
      }
      ctx.restore();
    }
  }

  private drawObstacle(
    ctx: CanvasRenderingContext2D,
    obs: Obstacle,
    biomeId: BiomeId
  ): void {
    const sprite = this.sprites.obstacles[biomeId];
    const floatY =
      biomeId === 'infinity'
        ? Math.sin(this.elapsedTime * 2.2 + obs.bobOffset) * 5
        : 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(obs.x, obs.y + 18, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle energy base glow
    const biome = getBiomeForZone(this.zone);
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.12 * Math.sin(this.elapsedTime * 3 + obs.bobOffset);
    ctx.fillStyle = biome.accentColor;
    ctx.beginPath();
    ctx.ellipse(obs.x, obs.y + 12, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const size = 68;
    ctx.drawImage(
      sprite,
      Math.round(obs.x - size / 2),
      Math.round(obs.y - size / 2 - 8 + floatY),
      size,
      size
    );

    if (biomeId === 'necropolis') {
      // Spectral emerald soul-brazier flickering flame halo
      ctx.save();
      const flicker = 0.18 + 0.12 * Math.sin(this.elapsedTime * 11 + obs.bobOffset * 2);
      ctx.globalAlpha = flicker;
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(obs.x, obs.y - 26, 20 + flicker * 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (biomeId === 'astral') {
      // Floating rotating golden runic ring
      ctx.save();
      ctx.translate(obs.x, obs.y - 12);
      ctx.rotate(this.elapsedTime * 1.15 + obs.bobOffset);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const save = this.getSave();
    const skin = getSkinById(save.selectedSkin);
    const p = this.player;
    const frames = this.sprites.heroBySkin[save.selectedSkin];
    const frameIdx = p.moving || p.dashTimer > 0 ? Math.floor(p.animTime * 9) % 2 : 0;
    const sprite = frames[frameIdx];

    // Blink briefly on invulnerability (not during dash)
    const isBlink = p.invulnTimer > 0 && p.dashTimer <= 0 && Math.floor(this.elapsedTime * 18) % 2 === 0;
    if (isBlink) ctx.globalAlpha = 0.52;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 20, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle cyan footing ring (golden pulse while Overcharged!)
    const overcharged = p.overchargeTimer > 0;
    ctx.strokeStyle = overcharged ? '#fde047' : skin.accent;
    ctx.globalAlpha = isBlink ? 0.2 : overcharged ? 0.75 : 0.32;
    ctx.lineWidth = overcharged ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 19, overcharged ? 26 : 22, overcharged ? 12 : 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = isBlink ? 0.52 : 1;

    // Compute responsive squash-and-stretch factor for dash, attack, hurt, and stride
    let sqX = 1;
    let sqY = 1;
    if (p.dashTimer > 0) {
      sqX = 1.24;
      sqY = 0.8;
    } else if (p.hitFlash > 0) {
      sqX = 1.2;
      sqY = 0.84;
    } else if (p.attackTimer > 0) {
      sqX = 1.14;
      sqY = 0.88;
    } else if (p.moving) {
      const hop = Math.sin(p.animTime * 18) * 0.055;
      sqX = 1 + hop;
      sqY = 1 - hop;
    } else {
      const breathe = Math.sin(this.elapsedTime * 3.5) * 0.025;
      sqX = 1 + breathe;
      sqY = 1 - breathe;
    }

    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.scale(p.facing * sqX, sqY);

    const w = 54;
    const h = 60;
    const bob = p.moving ? Math.sin(p.animTime * 18) * 2.5 : Math.sin(this.elapsedTime * 3.5) * 1.2;
    ctx.drawImage(sprite, -w / 2, -h / 2 - 4 + bob, w, h);

    // Equipped pixel-art weapon sprite
    drawHeldWeapon(ctx, {
      weaponId: save.selectedWeapon,
      bladeEdge: skin.bladeEdge,
      bladeCore: skin.bladeCore,
      attacking: p.attackTimer > 0,
      comboStep: p.comboStep,
      bob,
      time: this.elapsedTime,
      evolved: Boolean(save.weaponMastery?.[save.selectedWeapon]?.evolved),
    });

    if (p.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(0, -2 + bob, 19, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    isNightmare: boolean
  ): void {
    // Dedicated custom rendering path for 2-form Bosses (Kryos, Vexor, Helios, Omega)
    if (e.isBoss && e.bossId) {
      const formKey = e.bossForm === 2 ? 'form2' : 'form1';
      const spec = getBossFormSpec(e.bossId, e.bossForm);
      const frames = this.sprites.bosses[e.bossId][formKey];
      const frameIdx = Math.floor(e.animTime * (e.bossForm === 2 ? 6.5 : 4.2)) % 2;
      const sprite = frames[frameIdx];
      const baseSize = e.bossForm === 2 ? 114 : 96;
      const hover = Math.sin(e.animTime * (e.bossForm === 2 ? 5.2 : 3.4)) * (e.bossForm === 2 ? 5.5 : 3.5);
      const facing = this.player.x >= e.x ? 1 : -1;

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius + 9, e.radius * 1.38, e.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dark contrast backing plate so boss silhouette pops sharply off bright floor tiles
      ctx.save();
      const plateR = e.bossForm === 2 ? 62 : 52;
      const plateGrad = ctx.createRadialGradient(e.x, e.y + hover, 10, e.x, e.y + hover, plateR);
      plateGrad.addColorStop(0, 'rgba(2, 6, 18, 0.62)');
      plateGrad.addColorStop(1, 'rgba(2, 6, 18, 0)');
      ctx.fillStyle = plateGrad;
      ctx.beginPath();
      ctx.arc(e.x, e.y + hover, plateR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Elemental floor aura ring
      ctx.save();
      const auraPulse = 0.58 + 0.32 * Math.sin(this.elapsedTime * (e.bossForm === 2 ? 9 : 5));
      ctx.strokeStyle = e.bossTransforming ? '#ffffff' : spec.accentHex;
      ctx.lineWidth = e.bossForm === 2 || e.bossTransforming ? 4 : 3;
      ctx.globalAlpha = auraPulse;
      ctx.beginPath();
      ctx.ellipse(
        e.x,
        e.y + e.radius + 4,
        e.radius + (e.bossForm === 2 ? 18 : 10),
        e.radius * 0.58 + (e.bossForm === 2 ? 6 : 2),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      // Form 2 or Transforming radiant energy halo behind boss
      if (e.bossForm === 2 || e.bossTransforming) {
        const haloR = (e.bossTransforming ? 64 : 58) + Math.sin(this.elapsedTime * 12) * 8;
        const grad = ctx.createRadialGradient(e.x, e.y + hover, 8, e.x, e.y + hover, haloR);
        grad.addColorStop(0, e.bossTransforming ? 'rgba(255,255,255,0.65)' : spec.glowRgba);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(e.x, e.y + hover, haloR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(e.x), Math.round(e.y + hover));

      // Rotating arcane geometric ring for Form 2 / transforming
      if (e.bossForm === 2 || e.bossTransforming) {
        ctx.save();
        ctx.rotate(this.elapsedTime * (e.bossTransforming ? 4.2 : 1.9));
        ctx.strokeStyle = spec.accentSecondaryHex;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = e.bossTransforming ? 0.9 : 0.58;
        ctx.strokeRect(-baseSize * 0.44, -baseSize * 0.44, baseSize * 0.88, baseSize * 0.88);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = spec.accentHex;
        ctx.strokeRect(-baseSize * 0.4, -baseSize * 0.4, baseSize * 0.8, baseSize * 0.8);
        ctx.restore();

        // Orbiting elemental crown nodes
        const nodes = 4;
        for (let i = 0; i < nodes; i++) {
          const ang = this.elapsedTime * 3.1 + (i / nodes) * Math.PI * 2;
          const ox = Math.cos(ang) * (e.radius + 20);
          const oy = Math.sin(ang) * (e.radius * 0.6 + 8);
          ctx.fillStyle = i % 2 === 0 ? spec.accentHex : spec.coreHex;
          ctx.fillRect(Math.round(ox - 4), Math.round(oy - 4), 8, 8);
        }
      }

      if (e.bossTransforming) {
        const tremor = (Math.random() - 0.5) * 4;
        const swell = 1.08 + 0.08 * Math.sin(this.elapsedTime * 22);
        ctx.translate(tremor, 0);
        ctx.scale(facing * swell, swell);
      } else {
        ctx.scale(facing, 1);
        if (e.state === 'telegraph') {
          const pulse = 1 + 0.09 * Math.sin(this.elapsedTime * 24);
          ctx.scale(pulse, pulse);
        }
      }

      ctx.drawImage(sprite, -baseSize / 2, -baseSize / 2, baseSize, baseSize);

      if (e.hitFlash > 0 || (e.bossTransforming && Math.floor(this.elapsedTime * 16) % 2 === 0)) {
        ctx.fillStyle = e.bossTransforming ? spec.coreHex : 'rgba(255, 255, 255, 0.72)';
        ctx.globalAlpha = e.bossTransforming ? 0.5 : 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      if (e.state === 'recover' && !e.bossTransforming) {
        ctx.save();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.radius + 4, e.radius + 10, e.radius * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    const frames = e.isElite
      ? this.sprites.enemiesElite[e.biomeId]
      : this.sprites.enemies[e.biomeId];
    const frameIdx = Math.floor(e.animTime * 4.5) % 2;
    const sprite = frames[frameIdx];

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + e.radius + 3, e.radius * 0.95, e.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nightmare crimson aura or Elite crown ring
    if (isNightmare || e.isElite) {
      ctx.save();
      ctx.strokeStyle = e.isElite ? '#fde047' : '#fb7185';
      ctx.lineWidth = e.isElite ? 3 : 2;
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(this.elapsedTime * 7);
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius, e.radius + 5, e.radius * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Destructible Sniper Watchtower rendering
    const onStandingTower = !e.isBoss && e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0;
    const elevOffset = onStandingTower ? 34 : e.towerDropOffset;
    const towerShakeX = onStandingTower && e.towerShake > 0 ? (Math.random() - 0.5) * 8 * (e.towerShake / 0.22) : 0;

    if (onStandingTower) {
      const towerSprite = this.sprites.watchtowers[e.biomeId];
      const tw = 48;
      const th = 72;
      ctx.save();
      ctx.drawImage(towerSprite, Math.round(e.x - tw / 2 + towerShakeX), Math.round(e.y - th + 18), tw, th);
      if (e.towerShake > 0.1) {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(Math.round(e.x - tw / 2 + towerShakeX + 6), Math.round(e.y - th + 24), tw - 12, th - 20);
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      // Tower mini HP bar beneath the base
      const tbw = 48;
      const tbh = 6;
      const tbx = Math.round(e.x - tbw / 2);
      const tby = Math.round(e.y + 21);
      const tr = Math.max(0, e.towerHp / Math.max(1, e.towerMaxHp));
      ctx.fillStyle = '#020617';
      ctx.fillRect(tbx - 1, tby - 1, tbw + 2, tbh + 2);
      ctx.fillStyle = tr > 0.45 ? '#f59e0b' : '#fb7185';
      ctx.fillRect(tbx, tby, Math.round(tbw * tr), tbh);
    }

    const baseSize = e.isElite ? 76 : 50;
    const hover =
      e.biomeId === 'obsidian' || e.biomeId === 'infinity'
        ? Math.sin(e.animTime * 5) * 4
        : 0;
    const drawY = e.y + hover - elevOffset;
    const facing = this.player.x >= e.x ? 1 : -1;

    ctx.save();
    ctx.translate(Math.round(e.x + towerShakeX * 0.6), Math.round(drawY));
    ctx.scale(facing, 1);

    if (e.state === 'telegraph') {
      const pulse = 1 + 0.1 * Math.sin(this.elapsedTime * 28);
      ctx.scale(pulse, pulse);
    }

    // Cosmic Astral Drone rotating ring
    if (e.biomeId === 'infinity') {
      ctx.save();
      ctx.rotate(this.elapsedTime * 2.8);
      ctx.strokeStyle = isNightmare ? 'rgba(251,113,133,0.45)' : 'rgba(232,121,249,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-baseSize * 0.44, -baseSize * 0.44, baseSize * 0.88, baseSize * 0.88);
      ctx.restore();
    }

    ctx.drawImage(sprite, -baseSize / 2, -baseSize / 2, baseSize, baseSize);

    if (e.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (e.state === 'telegraph') {
      // Brief red wind-up flash on enemy body before attacking
      ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Distinct, high-contrast pixel-art held weapons smoothly rotated toward the player
    this.drawEnemyWeapons(ctx, e, hover - elevOffset, isNightmare);

    // Vulnerable recovery ring indicator
    if (e.state === 'recover' && !onStandingTower) {
      ctx.save();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius, e.radius + 4, e.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Golden rotating stun stars (Solar Gravity Hammer slam or Watchtower collapse!)
    if (e.stunTimer > 0) {
      ctx.save();
      const sy = drawY - e.radius - 16;
      for (let i = 0; i < 3; i++) {
        const a = this.elapsedTime * 7 + (i * Math.PI * 2) / 3;
        const sx = e.x + Math.cos(a) * 14;
        const oy = sy + Math.sin(a) * 5;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(sx - 2.5, oy - 2.5, 5, 5);
      }
      ctx.restore();
    }

    // Crisp mini health bar above damaged enemies, elites, & brutes (hidden while sniper is protected by tower)
    if (!onStandingTower && (e.hp < e.maxHp || e.isElite || e.role === 'brute')) {
      const barW = e.isElite ? 60 : e.role === 'brute' ? 46 : 38;
      const barH = e.isElite ? 7 : 5;
      const bx = Math.round(e.x - barW / 2);
      const by = Math.round(drawY - e.radius - (e.isElite ? 22 : 16));
      const ratio = Math.max(0, e.hp / e.maxHp);

      ctx.fillStyle = '#020617';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle =
        e.state === 'recover'
          ? '#4ade80'
          : e.isElite
            ? '#facc15'
            : e.role === 'sniper'
              ? '#e879f9'
              : e.role === 'brute'
                ? '#f59e0b'
                : isNightmare
                  ? '#fb7185'
                  : '#38bdf8';
      ctx.fillRect(bx, by, Math.round(barW * ratio), barH);
    }
  }

  private drawEnemyWeapons(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    hover: number,
    isNightmare: boolean
  ): void {
    const isTelegraph = e.state === 'telegraph';
    const progress = isTelegraph
      ? Math.max(0, Math.min(1, 1 - e.telegraphTimer / Math.max(0.01, e.telegraphDuration)))
      : 0;
    const isRecover = e.state === 'recover';
    const isLunge = e.state === 'lunge';
    const flashWhite = isTelegraph && (progress > 0.52 || Math.floor(this.elapsedTime * 28) % 2 === 0);
    const recoil = e.weaponRecoil * 6;

    const biomeAccent =
      isNightmare
        ? '#fb7185'
        : e.biomeId === 'glacier'
          ? '#38bdf8'
          : e.biomeId === 'obsidian'
            ? '#c084fc'
            : e.biomeId === 'solar'
              ? '#fb923c'
              : '#e879f9';
    const biomeCore =
      isNightmare
        ? '#ffe4e6'
        : e.biomeId === 'glacier'
          ? '#ecfeff'
          : e.biomeId === 'obsidian'
            ? '#f3e8ff'
            : e.biomeId === 'solar'
              ? '#fef08a'
              : '#f5d0fe';

    ctx.save();
    ctx.translate(Math.round(e.x), Math.round(e.y + hover));
    ctx.rotate(e.weaponAngle);

    if (e.weaponType === 'claws') {
      // Chasers / Scouts: Twin glowing Energy Daggers / Claws held forward
      const pullBack = isTelegraph ? -4 - progress * 3 : isLunge ? 7 : 0;
      const spread = isTelegraph ? 14 : isLunge ? 10 : 12;
      const bladeEdge = flashWhite ? '#ffffff' : biomeAccent;
      const bladeCore = flashWhite ? '#fef9c3' : biomeCore;

      // Subtle white lunge glow burst right before leaping
      if (isTelegraph && progress > 0.35) {
        ctx.save();
        ctx.globalAlpha = 0.28 + progress * 0.45;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(e.radius - 4 + pullBack, -spread - 5, 22, (spread + 5) * 2);
        ctx.restore();
      }

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(Math.round(e.radius - 5 + pullBack), side * spread);
        ctx.rotate(side * (isLunge ? 0.04 : isTelegraph ? -0.16 : 0.14));
        // Dark hilt
        ctx.fillStyle = '#020617';
        ctx.fillRect(-5, -3, 7, 6);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-3, -2, 4, 4);
        // Sharp pixel-art energy dagger blade with dark outline
        ctx.fillStyle = '#020617';
        ctx.fillRect(1, -4, 15, 8);
        ctx.fillRect(15, -3, 5, 6);
        ctx.fillStyle = bladeEdge;
        ctx.fillRect(2, -3, 13, 6);
        ctx.fillRect(15, -2, 4, 4);
        ctx.fillRect(19, -1, 3, 2);
        // Bright inner core edge
        ctx.fillStyle = bladeCore;
        ctx.fillRect(3, -1, 13, 2);
        ctx.restore();
      }
    } else if (e.weaponType === 'rifle') {
      // Snipers: Long Plasma Rifle / Laser Railgun aimed directly at player
      const rx = e.radius - 6 - recoil;
      const barrelEnd = rx + 29;
      const yFlip = Math.cos(e.weaponAngle) < 0 ? -1 : 1;

      ctx.save();
      ctx.scale(1, yFlip);
      ctx.translate(0, -5);
      // Dark outline & stock
      ctx.fillStyle = '#020617';
      ctx.fillRect(rx - 10, 4, 14, 7);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(rx - 8, 5, 11, 5);
      // Main railgun chassis
      ctx.fillStyle = '#020617';
      ctx.fillRect(rx - 2, 1, 22, 9);
      ctx.fillStyle = '#334155';
      ctx.fillRect(rx, 2, 18, 7);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(rx + 2, 3, 12, 2);
      // Long split rail barrel
      ctx.fillStyle = '#020617';
      ctx.fillRect(rx + 18, 1, 13, 8);
      ctx.fillStyle = '#475569';
      ctx.fillRect(rx + 18, 2, 11, 2);
      ctx.fillRect(rx + 18, 6, 11, 2);
      // Glowing plasma coil & barrel channel
      ctx.fillStyle = isTelegraph ? '#f43f5e' : biomeAccent;
      ctx.fillRect(rx + 5, 4, 24, 2);
      ctx.fillStyle = flashWhite ? '#ffffff' : biomeCore;
      ctx.fillRect(rx + 7, 4, 12, 1);

      // Glowing barrel tip charging orb during 0.6s telegraph
      const tipRadius = isTelegraph ? 4 + progress * 5.5 : 3;
      ctx.fillStyle = isTelegraph ? 'rgba(244, 63, 94, 0.55)' : biomeAccent;
      ctx.globalAlpha = isTelegraph ? 0.55 + progress * 0.45 : 0.7;
      ctx.fillRect(
        Math.round(barrelEnd - tipRadius),
        Math.round(5 - tipRadius),
        Math.round(tipRadius * 2),
        Math.round(tipRadius * 2)
      );
      ctx.globalAlpha = 1;
      ctx.fillStyle = isTelegraph ? '#ffffff' : biomeCore;
      const coreSz = Math.max(2, Math.round(tipRadius * 0.9));
      ctx.fillRect(
        Math.round(barrelEnd - coreSz / 2),
        Math.round(5 - coreSz / 2),
        coreSz,
        coreSz
      );
      ctx.restore();
    } else if (e.weaponType === 'hammer_shield') {
      // Shielded Brutes (Zone 3+): Wide Cyan Riot Energy Shield + Heavy Gravity Hammer
      const shieldColor = isNightmare ? '#fb7185' : '#22d3ee';
      const shieldBright = isNightmare ? '#ffe4e6' : '#ecfeff';
      const shieldBorder = isNightmare ? '#881337' : '#0c4a6e';

      // 1) Wide Cyan Riot Energy Shield (front side; drops off to the side when recovering!)
      ctx.save();
      if (isRecover) {
        ctx.translate(e.radius * 0.6, 16);
        ctx.rotate(0.85);
        ctx.globalAlpha = 0.45;
      } else {
        ctx.translate(e.radius + 7, 0);
        ctx.globalAlpha = 0.94;
      }
      // Outer dark steel frame
      ctx.fillStyle = '#020617';
      ctx.fillRect(-5, -24, 10, 48);
      // Side armored emitter caps
      ctx.fillStyle = '#334155';
      ctx.fillRect(-4, -22, 8, 8);
      ctx.fillRect(-4, 14, 8, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-2, -20, 4, 4);
      ctx.fillRect(-2, 16, 4, 4);
      // Wide glowing cyan riot barrier panel
      ctx.fillStyle = shieldBorder;
      ctx.fillRect(-3, -15, 7, 30);
      ctx.fillStyle = shieldColor;
      ctx.fillRect(-2, -14, 6, 28);
      // Bright horizontal energy ribs + specular line
      ctx.fillStyle = shieldBright;
      ctx.fillRect(1, -12, 2, 24);
      ctx.fillRect(-2, -5, 5, 2);
      ctx.fillRect(-2, 4, 5, 2);
      ctx.restore();

      // 2) Heavy Gravity Hammer in opposite hand (raises overhead before slamming!)
      ctx.save();
      const raisedAmount = isTelegraph ? progress : 0;
      const slammedDown = e.slamVisualTimer > 0 && !isTelegraph;
      const hx = isTelegraph ? -4 + raisedAmount * 2 : slammedDown ? e.radius + 14 : 2;
      const hy = isTelegraph ? -22 - raisedAmount * 14 : slammedDown ? -10 : -e.radius - 7;
      const hRot = isTelegraph ? -0.95 - raisedAmount * 0.6 : slammedDown ? 0.25 : -0.35;
      const hScale = isTelegraph ? 1 + raisedAmount * 0.28 : 1;

      ctx.translate(Math.round(hx), Math.round(hy));
      ctx.rotate(hRot);
      ctx.scale(hScale, hScale);

      // Thick steel handle
      ctx.fillStyle = '#020617';
      ctx.fillRect(-4, -3, 28, 6);
      ctx.fillStyle = '#475569';
      ctx.fillRect(-2, -2, 24, 4);
      // Heavy Gravity Hammer head
      ctx.fillStyle = '#020617';
      ctx.fillRect(16, -12, 14, 24);
      ctx.fillStyle = '#334155';
      ctx.fillRect(18, -10, 10, 20);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(18, -10, 3, 20);
      // Gravity core warning strip
      const hammerGlow = isTelegraph ? (flashWhite ? '#ffffff' : '#fb7185') : '#f59e0b';
      ctx.fillStyle = hammerGlow;
      ctx.fillRect(21, -8, 5, 16);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(22, -4, 3, 8);
      // Shock spikes on slam faces
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(19, -13, 8, 2);
      ctx.fillRect(19, 11, 8, 2);
      ctx.restore();
    } else if (e.weaponType === 'greatswords') {
      // Zone Guardian Mini-Boss (Zones 1-5): Dual Heavy Plasma Greatswords!
      const pull = isTelegraph ? -8 - progress * 6 : isLunge ? 10 : 0;
      const bladeEdge = flashWhite ? '#ffffff' : isNightmare ? '#fb7185' : '#f43f5e';
      const bladeMid = flashWhite ? '#fef9c3' : '#facc15';
      const bladeCore = '#ffffff';

      if (isTelegraph && progress > 0.25) {
        ctx.save();
        ctx.globalAlpha = 0.22 + progress * 0.4;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(e.radius + 6, 0, 26 + progress * 10, -1.2, 1.2);
        ctx.fill();
        ctx.restore();
      }

      for (const side of [-1, 1]) {
        ctx.save();
        const sy = side * (e.radius - 4 + (isTelegraph ? 6 : isLunge ? -3 : 0));
        ctx.translate(Math.round(4 + pull), Math.round(sy));
        ctx.rotate(side * (isTelegraph ? 0.55 + progress * 0.28 : isLunge ? 0.08 : 0.28));

        // Heavy armored grip & broad crossguard
        ctx.fillStyle = '#020617';
        ctx.fillRect(-10, -4, 14, 8);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-8, -2, 10, 4);
        ctx.fillStyle = '#020617';
        ctx.fillRect(2, -10, 7, 20);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(3, -8, 5, 16);

        // Wide Heavy Plasma Greatsword blade
        ctx.fillStyle = '#020617';
        ctx.fillRect(8, -7, 30, 14);
        ctx.fillRect(37, -5, 7, 10);
        ctx.fillStyle = bladeEdge;
        ctx.fillRect(9, -5, 29, 10);
        ctx.fillRect(37, -3, 6, 6);
        ctx.fillStyle = bladeMid;
        ctx.fillRect(10, -3, 27, 6);
        ctx.fillStyle = bladeCore;
        ctx.fillRect(12, -1, 24, 2);
        ctx.restore();
      }
    } else if (e.weaponType === 'tri_cannon') {
      // Zone Guardian Mini-Boss (Zone 6+): Heavy Tri-Barrel Cannon!
      const cx = e.radius - 10 - recoil * 1.4;
      const tipX = cx + 36;
      const cannonGlow = isTelegraph ? (flashWhite ? '#ffffff' : '#fb7185') : biomeAccent;

      // Wide heavy armored receiver body
      ctx.fillStyle = '#020617';
      ctx.fillRect(cx - 8, -17, 22, 34);
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 6, -15, 18, 30);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx - 4, -13, 12, 4);
      // Glowing plasma ammo core chamber
      ctx.fillStyle = cannonGlow;
      ctx.fillRect(cx - 2, -6, 10, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx + 1, -3, 4, 6);

      // 3 distinct parallel heavy barrels
      for (const offset of [-10, 0, 10]) {
        ctx.fillStyle = '#020617';
        ctx.fillRect(cx + 12, offset - 4, 25, 8);
        ctx.fillStyle = '#475569';
        ctx.fillRect(cx + 12, offset - 3, 23, 6);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(cx + 12, offset - 2, 20, 2);
        // Muzzle brake collar
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(tipX - 5, offset - 4, 4, 8);
        // Glowing plasma charge inside each barrel tip
        const glowSz = isTelegraph ? Math.round(4 + progress * 4) : 3;
        ctx.fillStyle = isTelegraph ? '#f43f5e' : biomeAccent;
        ctx.fillRect(tipX - 1, Math.round(offset - glowSz / 2), glowSz, glowSz);
        if (isTelegraph && progress > 0.35) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(tipX, offset - 1, Math.max(2, glowSz - 2), 2);
        }
      }
    }

    ctx.restore();
  }

  private renderTelegraphs(ctx: CanvasRenderingContext2D, _isNightmare: boolean): void {
    for (const e of this.enemies) {
      if (e.state !== 'telegraph') continue;
      const progress = Math.max(0, Math.min(1, 1 - e.telegraphTimer / Math.max(0.01, e.telegraphDuration)));

      ctx.save();
      if (e.isBoss && e.bossId && e.bossPattern !== 'none') {
        const spec = getBossFormSpec(e.bossId, 2);
        if (e.bossPattern === 'frost_waves') {
          ctx.strokeStyle = spec.accentHex;
          ctx.globalAlpha = 0.45 + progress * 0.5;
          ctx.lineWidth = 3;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.arc(e.x, e.y, 44 + progress * 165, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = spec.accentSecondaryHex;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 200, 0, Math.PI * 2);
          ctx.stroke();
        } else if (e.bossPattern === 'teleport_slash') {
          // Departure -> Target rift line
          ctx.strokeStyle = spec.accentHex;
          ctx.globalAlpha = 0.5 + progress * 0.4;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.bossTeleportX, e.bossTeleportY);
          ctx.stroke();
          // Destination rift reticle
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(232, 121, 249, ${0.14 + progress * 0.28})`;
          ctx.beginPath();
          ctx.arc(e.bossTeleportX, e.bossTeleportY, 38 * (1 - progress * 0.25), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = spec.accentSecondaryHex;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.bossTeleportX, e.bossTeleportY, 44, 0, Math.PI * 2);
          ctx.stroke();
          // Predicted slash cone
          ctx.translate(e.bossTeleportX, e.bossTeleportY);
          ctx.rotate(e.aimAngle);
          ctx.fillStyle = `rgba(251, 113, 133, ${0.12 + progress * 0.22})`;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 112, -0.58, 0.58);
          ctx.closePath();
          ctx.fill();
        } else if (e.bossPattern === 'dual_beam') {
          for (const off of [0, Math.PI]) {
            const ang = e.bossBeamStartAngle + off;
            ctx.strokeStyle = spec.accentHex;
            ctx.globalAlpha = 0.45 + progress * 0.55;
            ctx.lineWidth = 4 + progress * 8;
            ctx.setLineDash(progress > 0.65 ? [] : [12, 8]);
            ctx.beginPath();
            ctx.moveTo(e.x, e.y);
            ctx.lineTo(e.x + Math.cos(ang) * 760, e.y + Math.sin(ang) * 760);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(e.x, e.y);
            ctx.lineTo(e.x + Math.cos(ang) * 760, e.y + Math.sin(ang) * 760);
            ctx.stroke();
          }
        } else if (e.bossPattern === 'bullet_ring') {
          const count = 14;
          for (let i = 0; i < count; i++) {
            const ang = e.aimAngle + (i / count) * Math.PI * 2;
            ctx.strokeStyle = i % 2 === 0 ? spec.accentHex : spec.accentSecondaryHex;
            ctx.globalAlpha = 0.36 + progress * 0.5;
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.moveTo(e.x + Math.cos(ang) * e.radius, e.y + Math.sin(ang) * e.radius);
            ctx.lineTo(e.x + Math.cos(ang) * (e.radius + 175 * progress + 35), e.y + Math.sin(ang) * (e.radius + 175 * progress + 35));
            ctx.stroke();
          }
        }
        ctx.restore();
        continue;
      }

      if (e.weaponType === 'hammer_shield' || e.role === 'brute') {
        // Expanding red ground slam warning circle!
        ctx.fillStyle = `rgba(244, 63, 94, ${0.12 + progress * 0.2})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.slamRadius * progress, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(244, 63, 94, 0.92)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.slamRadius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.weaponType === 'tri_cannon') {
        // Fan of aiming laser sights matching the exact Tri-Barrel spread volley!
        const hover =
          e.biomeId === 'obsidian' || e.biomeId === 'infinity'
            ? Math.sin(e.animTime * 5) * 4
            : 0;
        const muzzleDist = this.getWeaponMuzzleOffset(e);
        const offsets = this.getTriCannonOffsets(e);
        const maxLen = 460;
        for (const off of offsets) {
          const ang = e.aimAngle + off;
          const sx = e.x + Math.cos(ang) * muzzleDist;
          const sy = e.y + hover + Math.sin(ang) * muzzleDist;
          let endX = e.x + Math.cos(ang) * maxLen;
          let endY = e.y + hover + Math.sin(ang) * maxLen;
          for (let d = muzzleDist; d <= maxLen; d += 12) {
            const tx = e.x + Math.cos(ang) * d;
            const ty = e.y + Math.sin(ang) * d;
            if (this.obstacles.some((obs) => Math.hypot(tx - obs.x, ty - obs.y) < obs.radius)) {
              endX = tx;
              endY = ty;
              break;
            }
          }
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.42 + progress * 0.52})`;
          ctx.lineWidth = 2 + progress * 2;
          ctx.setLineDash(progress > 0.65 ? [] : [8, 6]);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
      } else if (e.weaponType === 'rifle' || e.role === 'sniper') {
        // Thin aiming laser sight emitting straight from the sniper's barrel tip for 0.6s!
        const hover =
          e.biomeId === 'obsidian' || e.biomeId === 'infinity'
            ? Math.sin(e.animTime * 5) * 4
            : 0;
        const towerElev = !e.isBoss && e.role === 'sniper' && !e.towerCollapsed && e.towerHp > 0 ? 34 : e.towerDropOffset;
        const muzzleDist = this.getWeaponMuzzleOffset(e);
        const sx = e.x + Math.cos(e.weaponAngle) * muzzleDist;
        const sy = e.y + hover - towerElev + Math.sin(e.weaponAngle) * muzzleDist;
        const maxLen = 480;
        let endX = e.x + Math.cos(e.aimAngle) * maxLen;
        let endY = e.y + hover - towerElev + Math.sin(e.aimAngle) * maxLen;
        const step = 12;
        for (let d = muzzleDist; d <= maxLen; d += step) {
          const tx = e.x + Math.cos(e.aimAngle) * d;
          const ty = e.y + Math.sin(e.aimAngle) * d;
          if (this.obstacles.some((obs) => Math.hypot(tx - obs.x, ty - obs.y) < obs.radius)) {
            endX = tx;
            endY = ty;
            break;
          }
        }
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.5 + progress * 0.5})`;
        ctx.lineWidth = 1.6 + progress * 2.2;
        ctx.setLineDash(progress > 0.62 ? [] : [7, 5]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        // Crisp laser lock dot on inner bright beam
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.25 + progress * 0.65})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      } else if (e.weaponType === 'greatswords') {
        // Wide crimson dash-slash corridor for dual-greatsword Zone Guardian
        const len = 185;
        ctx.translate(e.x, e.y);
        ctx.rotate(e.aimAngle);
        ctx.fillStyle = `rgba(244, 63, 94, ${0.14 + progress * 0.24})`;
        ctx.fillRect(0, -34, len, 68);
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.65 + progress * 0.35})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.strokeRect(0, -34, len, 68);
      } else {
        // Chaser lunge ground warning line
        const len = 138;
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.55 + progress * 0.45})`;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.aimAngle) * len, e.y + Math.sin(e.aimAngle) * len);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderAfterimages(ctx: CanvasRenderingContext2D): void {
    const save = this.getSave();
    const skin = getSkinById(save.selectedSkin);
    const sprite = this.sprites.heroBySkin[save.selectedSkin][0];
    for (const a of this.afterimages) {
      const ratio = a.life / a.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.42;
      ctx.translate(Math.round(a.x), Math.round(a.y));
      ctx.scale(a.facing, 1);
      ctx.drawImage(sprite, -27, -34, 54, 60);
      ctx.fillStyle = skin.bladeEdge;
      ctx.globalAlpha = ratio * 0.25;
      ctx.fillRect(-16, -24, 32, 48);
      ctx.restore();
    }
  }

  private renderBossAfterimages(ctx: CanvasRenderingContext2D): void {
    for (const a of this.bossAfterimages) {
      const ratio = Math.max(0, a.life / a.maxLife);
      const sprite = this.sprites.bosses[a.bossId][a.form === 2 ? 'form2' : 'form1'][0];
      const sz = a.form === 2 ? 114 : 96;
      ctx.save();
      ctx.globalAlpha = ratio * 0.55;
      ctx.translate(Math.round(a.x), Math.round(a.y));
      ctx.scale(a.facing, 1);
      ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
      ctx.fillStyle = a.color;
      ctx.globalAlpha = ratio * 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderShockwaveRings(ctx: CanvasRenderingContext2D): void {
    for (const ring of this.shockwaveRings) {
      const progress = Math.max(0, Math.min(1, ring.radius / Math.max(1, ring.maxRadius)));
      const alpha = Math.max(0, 1 - progress * progress);
      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(2, ring.thickness * (1 - progress * 0.45));
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = ring.coreColor;
      ctx.lineWidth = Math.max(1.5, ring.thickness * 0.38 * (1 - progress * 0.45));
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderActiveBeams(ctx: CanvasRenderingContext2D): void {
    for (const beam of this.activeBeams) {
      const boss = this.enemies.find((e) => e.id === beam.bossEntityId);
      if (!boss) continue;
      const [a1, a2] = computeDualBeamAngles(
        beam.startAngle,
        beam.elapsed,
        beam.duration,
        beam.sweepRad
      );
      const fadeOut = beam.elapsed > beam.duration - 0.25 ? (beam.duration - beam.elapsed) / 0.25 : 1;
      const flicker = 0.88 + 0.12 * Math.sin(this.elapsedTime * 48);

      for (const ang of [a1, a2]) {
        const ex = boss.x + Math.cos(ang) * beam.length;
        const ey = boss.y + Math.sin(ang) * beam.length;

        ctx.save();
        ctx.lineCap = 'round';
        // Outer solar flare glow
        ctx.globalAlpha = 0.36 * fadeOut * flicker;
        ctx.strokeStyle = beam.color;
        ctx.lineWidth = beam.width * 2.2;
        ctx.beginPath();
        ctx.moveTo(boss.x, boss.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        // Mid plasma body
        ctx.globalAlpha = 0.9 * fadeOut;
        ctx.strokeStyle = beam.color;
        ctx.lineWidth = beam.width;
        ctx.beginPath();
        ctx.moveTo(boss.x, boss.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        // Crisp white-hot core
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = beam.coreColor;
        ctx.lineWidth = Math.max(4, beam.width * 0.42);
        ctx.beginPath();
        ctx.moveTo(boss.x, boss.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderSlashes(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashes) {
      const progress = 1 - s.life / s.maxLife;
      const alpha = Math.max(0, 1 - progress * progress);

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = alpha;

      if (s.isShockwave) {
        const r = s.radius * (0.28 + progress * 0.72);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = alpha * 0.24;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 18 * (1 - progress * 0.55);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = s.coreColor;
        ctx.lineWidth = 6 * (1 - progress * 0.45);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      ctx.rotate(s.angle);

      // Outer plasma glow arc
      ctx.strokeStyle = s.color;
      ctx.lineWidth = (s.comboStep === 2 ? 22 : 16) * (1 - progress * 0.55);
      ctx.lineCap = 'square';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * (0.86 + progress * 0.12), -s.arc / 2, s.arc / 2);
      ctx.stroke();

      // Bright crisp inner blade arc
      ctx.strokeStyle = s.coreColor;
      ctx.lineWidth = (s.comboStep === 2 ? 9 : 6) * (1 - progress * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * (0.9 + progress * 0.1), -s.arc / 2.2, s.arc / 2.2);
      ctx.stroke();

      ctx.restore();
    }

    // Mini black-hole singularity vortexes
    for (const v of this.vortexes) {
      const ratio = Math.max(0, v.life / v.maxLife);
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.globalAlpha = ratio * 0.72;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, v.radius * (0.28 + 0.32 * ratio), this.elapsedTime * 6, this.elapsedTime * 6 + Math.PI * 1.45);
      ctx.stroke();

      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 5 * ratio + 1;
      ctx.beginPath();
      ctx.arc(0, 0, 26 * (0.65 + 0.45 * ratio), -this.elapsedTime * 8, -this.elapsedTime * 8 + Math.PI * 1.6);
      ctx.stroke();

      ctx.fillStyle = '#05010d';
      ctx.globalAlpha = ratio * 0.92;
      ctx.beginPath();
      ctx.arc(0, 0, 14 * (0.7 + 0.3 * ratio), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Singularity Rail-Cannon hyper-velocity piercing beams
    for (const rb of this.railBeams) {
      const ratio = Math.max(0, rb.life / rb.maxLife);
      const wScale = rb.wide ? 1.52 : 1;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = ratio * 0.55;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 38 * wScale * ratio;
      ctx.beginPath();
      ctx.moveTo(rb.x1, rb.y1);
      ctx.lineTo(rb.x2, rb.y2);
      ctx.stroke();

      ctx.globalAlpha = ratio * 0.9;
      ctx.strokeStyle = rb.color;
      ctx.lineWidth = 18 * wScale * ratio;
      ctx.beginPath();
      ctx.moveTo(rb.x1, rb.y1);
      ctx.lineTo(rb.x2, rb.y2);
      ctx.stroke();

      ctx.globalAlpha = ratio;
      ctx.strokeStyle = rb.coreColor;
      ctx.lineWidth = 7 * wScale * ratio;
      ctx.beginPath();
      ctx.moveTo(rb.x1, rb.y1);
      ctx.lineTo(rb.x2, rb.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      if (p.fromPlayer) {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.rotate(ang);
        if (p.crescent) {
          // Nova Starblade piercing golden crescent energy wave
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-10, 0, 26, -0.95, 0.95);
          ctx.stroke();
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(-9, 0, 26, -0.88, 0.88);
          ctx.stroke();
          ctx.strokeStyle = p.coreColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(-8, 0, 26, -0.72, 0.72);
          ctx.stroke();
        } else if (p.radius <= 12) {
          // Void Scatter Blaster plasma bolt
          ctx.fillStyle = p.color;
          ctx.fillRect(-12, -5, 22, 10);
          ctx.fillStyle = p.coreColor;
          ctx.fillRect(-6, -2.5, 13, 5);
        } else {
          // Cryo Plasma Blade piercing wave finisher
          ctx.fillStyle = p.color;
          ctx.fillRect(-10, -20, 18, 40);
          ctx.fillStyle = p.coreColor;
          ctx.fillRect(-4, -14, 10, 28);
        }
      } else {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.4;
        ctx.fillRect(-p.radius - 4, -p.radius - 4, (p.radius + 4) * 2, (p.radius + 4) * 2);
        ctx.globalAlpha = 1;
        ctx.fillRect(-p.radius, -p.radius, p.radius * 2, p.radius * 2);
        ctx.fillStyle = p.coreColor;
        const inner = Math.max(4, p.radius * 0.55);
        ctx.fillRect(-inner, -inner, inner * 2, inner * 2);
      }
      ctx.restore();
    }
  }

  private renderPickups(ctx: CanvasRenderingContext2D): void {
    for (const pk of this.pickups) {
      const bob = Math.sin(this.elapsedTime * 5 + pk.id) * 3;
      const py = pk.y - pk.z + bob;

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 8, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated magnet pull streak trail toward player
      if (pk.magnetized && (Math.abs(pk.vx) > 20 || Math.abs(pk.vy) > 20)) {
        ctx.save();
        ctx.strokeStyle =
          pk.kind === 'overcharge'
            ? '#fde047'
            : this.mode === 'extraction'
              ? '#fbbf24'
              : '#67e8f9';
        ctx.lineWidth = pk.kind === 'overcharge' ? 5 : 3.5;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.58;
        ctx.beginPath();
        ctx.moveTo(pk.x, py);
        ctx.lineTo(pk.x - pk.vx * 0.045, py - pk.vy * 0.045);
        ctx.stroke();
        ctx.restore();
      }

      // Shimmer glow
      ctx.save();
      ctx.globalAlpha = 0.28 + 0.18 * Math.sin(this.elapsedTime * 7 + pk.id);
      ctx.fillStyle =
        pk.kind === 'overcharge'
          ? '#facc15'
          : pk.kind === 'cryogon'
            ? '#22d3ee'
            : '#4ade80';
      ctx.beginPath();
      ctx.arc(pk.x, py, pk.kind === 'overcharge' ? 19 : 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (pk.kind === 'overcharge') {
        // Pulsing golden-cyan tactical Overcharge Orb
        ctx.save();
        ctx.translate(Math.round(pk.x), Math.round(py));
        ctx.rotate(this.elapsedTime * 2.4 + pk.id);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-10, -10, 20, 20);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-6, -6, 12, 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      } else {
        const sprite = pk.kind === 'cryogon' ? this.sprites.cryogon : this.sprites.medCell;
        const w = 24;
        const h = pk.kind === 'cryogon' ? 28 : 24;
        ctx.drawImage(sprite, Math.round(pk.x - w / 2), Math.round(py - h / 2), w, h);
      }
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(
        Math.round(pt.x - pt.size / 2),
        Math.round(pt.y - pt.size / 2),
        pt.size,
        pt.size
      );
    }
    ctx.globalAlpha = 1;
  }

  private renderAmbientMotes(
    ctx: CanvasRenderingContext2D,
    biome: ReturnType<typeof getBiomeForZone>,
    isNightmare: boolean
  ): void {
    for (const m of this.ambientMotes) {
      const twinkle = 0.65 + 0.35 * Math.sin(m.phase);
      ctx.globalAlpha = m.alpha * twinkle;
      ctx.fillStyle = isNightmare
        ? m.colorIndex === 0
          ? '#fda4af'
          : '#f43f5e'
        : m.colorIndex === 0
          ? biome.particleColor
          : biome.particleAlt;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
    }
    ctx.globalAlpha = 1;
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of this.floatingTexts) {
      const progress = 1 - ft.life / ft.maxLife;
      const pop =
        progress < 0.16
          ? 0.62 + (progress / 0.16) * 0.62
          : Math.max(0.95, 1.24 - (progress - 0.16) * 0.34);
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.65);
      ctx.save();
      ctx.translate(Math.round(ft.x), Math.round(ft.y));
      ctx.scale(ft.scale * pop, ft.scale * pop);
      ctx.globalAlpha = alpha;
      ctx.font = '700 15px "Silkscreen", monospace';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private renderAtmosphereOverlay(
    ctx: CanvasRenderingContext2D,
    ambientTint: string,
    isNightmare: boolean
  ): void {
    ctx.fillStyle = isNightmare ? 'rgba(225, 29, 72, 0.11)' : ambientTint;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Subtle edge vignette
    const grad = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      Math.min(this.viewW, this.viewH) * 0.34,
      this.viewW / 2,
      this.viewH / 2,
      Math.max(this.viewW, this.viewH) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(
      1,
      isNightmare ? 'rgba(76, 5, 25, 0.56)' : 'rgba(2, 6, 16, 0.48)'
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
