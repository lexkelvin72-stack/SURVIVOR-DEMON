import { soundEngine } from './audio';
import {
  BossAttackKind,
  getBossForWave,
  WAVE_BOSS_TRIGGER_SEC,
  WaveBossDefinition,
} from './bosses/bossCatalog';
import { getBiomeById } from './data/biomes';
import { getCreatureById } from './data/creatures';
import { getDifficultyById } from './data/difficulties';
import { getPowerById } from './data/powers';
import { getSuitById } from './data/suits';
import { getWeaponById } from './data/weapons';
import {
  drawArticulatedHunter,
  getCreatureSprite,
  getDroneSprite,
  getMechHoundSprite,
  getPropPickupSprite,
  getTurretSprite,
} from './pixelArt';
import {
  getAtlasBossSprite,
  getAtlasEpicChest,
  getAtlasSceneryProp,
  isAtlasReady,
  preloadAllAtlases,
} from './spriteAtlas';
import {
  calculateDamage,
  calculatePlayerDamageTaken,
  clampCameraZoom,
  computeLowHpDesaturation,
  computePlayerBaseStats,
  computeThreatIndicators,
  computeWaveComposition,
  generateChestRewards,
  generateLevelUpChoices,
  getBladeSentinelCount,
  getCreatureTierConfig,
  getLaserBeamCount,
  getNextPowerSlotKey,
  getOrbitalSkullCount,
  getPowerCooldown,
  getSpinningSawCount,
  getWeaponEffectiveStats,
  pickCreatureForWave,
  rollCreatureRarityTier,
  TOTAL_WAVES,
  WAVE_DURATION_SEC,
  xpRequiredForLevel,
} from './rules';
import {
  DamageNumberPool,
  DecalPool,
  ParticlePool,
  SpatialEntity,
  SpatialHash,
} from './spatialHash';
import {
  BiomeDefinition,
  BossCutsceneInfo,
  BossHudInfo,
  ChestRewardModalState,
  CreatureAnimState,
  CreatureDefinition,
  CreatureRarityTier,
  DifficultyDefinition,
  EquippedPowerState,
  EquippedWeaponState,
  GamePhase,
  HudSnapshot,
  HunterAnimState,
  LevelUpChoice,
  PowerId,
  RunSummary,
  SaveData,
  SuitDefinition,
} from './types';
import { renderCinematicLaserBeam, renderCinematicSpearProjectile, VfxStudioEngine } from './vfxStudio';
import { ProceduralWorld, WaterPuddle, WorldChunk, WorldProp } from './worldGen';

interface EnemyActor extends SpatialEntity {
  def: CreatureDefinition;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  vx: number;
  vy: number;
  altitude: number; // >0 for flying creatures
  facingRight: boolean;
  anim: CreatureAnimState;
  animTime: number;
  hitFlash: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphType: 'none' | 'charge' | 'slam' | 'shoot' | 'swoop';
  chargeDirX: number;
  chargeDirY: number;
  slowTimer: number;
  burnTimer: number;
  burnDps: number;
  deathTimer: number;
  deathAngle: number;
  deathSpin: number;
  deathVx: number;
  deathVy: number;
  isBoss: boolean;
  bossPhase: number;
  bossName?: string;
  bossTitle?: string;
  rarityTier: CreatureRarityTier;
  bossDef?: WaveBossDefinition;
  bossOrbAngle: number;
  bossAttackIndex: number;
  bossActiveAttack?: BossAttackKind;
}

interface DynamicMapChest {
  id: number;
  x: number;
  y: number;
  tier: 'demonic' | 'legendary';
  opened: boolean;
  spawnAnim: number;
  hp: number;
}

interface BladeSentinelUnit {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  cooldown: number;
  dashTimer: number;
}

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierce: number;
  rangeLeft: number;
  areaRadius: number;
  critChance: number;
  knockback: number;
  lifesteal: number;
  color: string;
  secondaryColor: string;
  mechanic: string;
  hitIds: Set<number>;
  life: number;
}

interface XpOrb {
  active: boolean;
  x: number;
  y: number;
  value: number;
  kind: 'xp' | 'heart' | 'magnet' | 'soul';
  bobPhase: number;
  isDoubleXp?: boolean;
  rarityTier?: CreatureRarityTier;
}

interface HazardZone {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  dps: number;
  life: number;
  maxLife: number;
  kind: 'acid' | 'fire' | 'gravity' | 'mine';
  fromPlayer: boolean;
  triggered?: boolean;
}

interface CompanionUnit {
  id: number;
  kind: 'drone' | 'turret' | 'hound';
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  fireCooldown: number;
  damage: number;
  animTime: number;
  facingRight: boolean;
}

interface FlyingVulto {
  x: number; // viewport normalized -0.25..1.25
  y: number; // viewport normalized 0.1..0.85
  vx: number;
  vy: number;
  scale: number;
  wingPhase: number;
  life: number;
  maxLife: number;
}

interface LightningBolt {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
}

interface PendingFlyingSquad {
  timer: number;
  count: number;
}

interface ActiveLaserBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  primaryColor: string;
  secondaryColor: string;
  power: number;
  life: number;
}

interface DashAfterimage {
  x: number;
  y: number;
  facingRight: boolean;
  aimAngle: number;
  gaitPhase: number;
  weaponId: string;
  weaponLevel: number;
  life: number;
  maxLife: number;
  tint: string;
}

interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface RainDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCreatureDiscovered: (creatureId: number) => void;
  onRunFinished: (summary: RunSummary) => void;
  onZoomChanged?: (zoom: number) => void;
}

export class HellfallEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private save: SaveData;

  private biome: BiomeDefinition;
  private difficulty: DifficultyDefinition;
  private suit: SuitDefinition;
  private world: ProceduralWorld;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private frameCount = 0;
  private hudEmitAccum = 0;

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  // Game state
  private phase: GamePhase = 'title';
  private elapsedSeconds = 0;
  private wave = 1;
  private waveTimer = 0;
  private spawnTimer = 0;
  private flyingAmbushTimer = 18;
  private hitstopTimer = 0;
  private trauma = 0;
  private defeatDelayTimer = 0;

  // Cinematic Intro state
  private introTime = 0;
  private introSlamDone = false;
  private introPumpDone = false;
  private introCaption = '';

  // Wave Boss & Cutscene state
  private bossSpawnedThisWave = false;
  private bossCutsceneTimer = 0;
  private bossCutsceneDuration = 3.0;
  private bossCutsceneSlamDone = false;
  private bossCutsceneBossId: number | null = null;
  private bossCutsceneInfo: BossCutsceneInfo | null = null;

  // Dynamic Map Chest & Orbital Power state
  private mapChests: DynamicMapChest[] = [];
  private worldChestTimer = 16;
  private sawHitCooldowns = new Map<number, number>();
  private orbitalSkullCooldowns: number[] = [];
  private bladeSentinels: BladeSentinelUnit[] = [];

  // Camera
  private camX = 256;
  private camY = 256;
  private userZoom = 1;
  private camZoom = 1;
  private targetCamZoom = 1;

  // Player state
  private player = {
    x: 256,
    y: 256,
    z: 0, // vertical altitude for drop-in intro
    vx: 0,
    vy: 0,
    radius: 15,
    hp: 140,
    maxHp: 140,
    shield: 0,
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    level: 1,
    armor: 2,
    moveSpeed: 215,
    damageMult: 1,
    fireRateMult: 1,
    reloadMult: 1,
    bonusProjectiles: 0,
    bonusPierce: 0,
    rangeMult: 1,
    areaMult: 1,
    critChance: 0.12,
    lifesteal: 0,
    pickupRadius: 96,
    soulMult: 1,
    facingRight: true,
    aimAngle: 0,
    anim: 'idle' as HunterAnimState,
    gaitPhase: 0,
    idleTime: 0,
    recoilOffset: 0,
    muzzleFlashTimer: 0,
    muzzleColor: '#f97316',
    hitFlash: 0,
    invulnTimer: 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 1,
    dodgeDirY: 0,
    squashX: 1,
    squashY: 1,
    powerAnimTimer: 0,
    stepDustAccum: 0,
  };

  private weapons: EquippedWeaponState[] = [];
  private activeWeaponIndex = 0;
  private powers: EquippedPowerState[] = [];
  private levelUpChoices: LevelUpChoice[] = [];
  private chestReward: ChestRewardModalState | null = null;
  private pendingChestRewardTimer = 0;
  private pendingChestTier: 'demonic' | 'legendary' = 'demonic';
  private runSummary: RunSummary | null = null;

  // Combat counters
  private kills = 0;
  private soulsCollected = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private nextEntityId = 1;
  private discoveredInRun = new Set<number>();

  // Entities & Pools
  private enemies: EnemyActor[] = [];
  private spatialHash = new SpatialHash<EnemyActor>(96);
  private queryBuf: EnemyActor[] = [];
  private projectiles: Projectile[] = [];
  private xpOrbs: XpOrb[] = [];
  private hazards: HazardZone[] = [];
  private companions: CompanionUnit[] = [];
  private flyingVultos: FlyingVulto[] = [];
  private pendingFlyingSquads: PendingFlyingSquad[] = [];
  private lightningBolts: LightningBolt[] = [];
  private activeLasers: ActiveLaserBeam[] = [];
  private dashGhosts: DashAfterimage[] = [];
  private dashGhostAccum = 0;
  private waterRipples: WaterRipple[] = [];
  private rainDrops: RainDrop[] = [];
  private rainIntensity = 0;
  private targetRainIntensity = 0;
  private rainCycleTimer = 18;
  private groundWetness = 0;
  private puddleSplashAccum = 0;
  private damageBloodAlpha = 0;
  private flyingWarningTimer = 0;

  private particles = new ParticlePool(950);
  private vfx = new VfxStudioEngine(620);
  private dmgNumbers = new DamageNumberPool(150);
  private decals = new DecalPool(320);
  private glowSpriteCache = new Map<string, HTMLCanvasElement>();
  private vignetteCanvas: HTMLCanvasElement | null = null;
  private vignetteKey = '';
  private loopActive = false;
  private loopTimeoutId: number | null = null;
  private lastRenderedPhase: GamePhase = 'title';

  // Input state
  private keys = new Set<string>();
  private mouseScreenX = 720;
  private mouseScreenY = 420;
  private mouseDown = false;
  private pointerActive = false;
  private virtualMoveX = 0;
  private virtualMoveY = 0;

  constructor(canvas: HTMLCanvasElement, save: SaveData, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.save = save;
    this.callbacks = callbacks;

    this.biome = getBiomeById(save.selectedBiomeId);
    this.difficulty = getDifficultyById(save.selectedDifficultyId);
    this.suit = getSuitById(save.selectedSuitId);
    this.userZoom = clampCameraZoom(save.settings.cameraZoom ?? 1);
    this.camZoom = this.userZoom;
    this.targetCamZoom = this.userZoom;
    this.world = new ProceduralWorld(this.biome, 4192);
    preloadAllAtlases();

    this.handleResize();
    this.bindInput();
  }

  public updateSave(save: SaveData) {
    this.save = save;
    soundEngine.updateSettings(save.settings);
    const nextZoom = clampCameraZoom(save.settings.cameraZoom ?? 1);
    if (Math.abs(nextZoom - this.userZoom) > 0.001) {
      this.userZoom = nextZoom;
      if (
        this.phase === 'playing' ||
        this.phase === 'paused' ||
        this.phase === 'levelup' ||
        this.phase === 'chest_reward'
      ) {
        this.targetCamZoom = nextZoom;
      }
    }
    if (this.phase === 'title') {
      const nextBiome = getBiomeById(save.selectedBiomeId);
      if (nextBiome.id !== this.biome.id) {
        this.biome = nextBiome;
        this.world.setBiome(this.biome, Math.floor(Math.random() * 99999) + 100);
      }
      this.difficulty = getDifficultyById(save.selectedDifficultyId);
      this.suit = getSuitById(save.selectedSuitId);
    }
  }

  public setCameraZoom(zoom: number) {
    const clamped = clampCameraZoom(zoom);
    this.userZoom = clamped;
    this.targetCamZoom = clamped;
    this.callbacks.onZoomChanged?.(clamped);
    this.emitHud(true);
  }

  public adjustCameraZoom(delta: number) {
    this.setCameraZoom(this.userZoom + delta);
  }

  public startLoop() {
    if (this.loopActive) return;
    this.loopActive = true;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (!this.loopActive) return;
      const frameStart = performance.now();
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const isStaticPhase =
        this.phase === 'title' ||
        this.phase === 'paused' ||
        this.phase === 'levelup' ||
        this.phase === 'chest_reward' ||
        this.phase === 'gameover' ||
        this.phase === 'victory';

      if (!isStaticPhase) {
        this.update(dt);
        this.render();
        this.lastRenderedPhase = this.phase;
      } else if (this.phase !== 'title' && this.lastRenderedPhase !== this.phase) {
        this.render();
        this.lastRenderedPhase = this.phase;
      }

      const frameMs = performance.now() - frameStart;
      if (isStaticPhase) {
        this.loopTimeoutId = window.setTimeout(() => {
          this.loopTimeoutId = null;
          if (this.loopActive) this.rafId = requestAnimationFrame(tick);
        }, 120);
      } else if (frameMs > 18) {
        // Yield cleanly to browser compositor & input on weak/software-rendered devices
        this.loopTimeoutId = window.setTimeout(() => {
          this.loopTimeoutId = null;
          if (this.loopActive) this.rafId = requestAnimationFrame(tick);
        }, 18);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    this.loopActive = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.loopTimeoutId !== null) {
      window.clearTimeout(this.loopTimeoutId);
      this.loopTimeoutId = null;
    }
    this.unbindInput();
  }

  public startRun(skipIntro = false, startingWeaponId?: string) {
    this.biome = getBiomeById(this.save.selectedBiomeId);
    this.difficulty = getDifficultyById(this.save.selectedDifficultyId);
    this.suit = getSuitById(this.save.selectedSuitId);
    this.world.setBiome(this.biome, 1337 + Math.floor(Math.random() * 9000));

    const base = computePlayerBaseStats(this.save);
    this.player = {
      x: 256,
      y: 256,
      z: skipIntro ? 0 : 720,
      vx: 0,
      vy: 0,
      radius: 15,
      hp: base.maxHp,
      maxHp: base.maxHp,
      shield: 0,
      xp: 0,
      xpToNext: xpRequiredForLevel(1),
      level: 1,
      armor: base.armor,
      moveSpeed: base.moveSpeed,
      damageMult: base.damageMult,
      fireRateMult: 1,
      reloadMult: base.reloadMult,
      bonusProjectiles: 0,
      bonusPierce: 0,
      rangeMult: 1,
      areaMult: 1,
      critChance: base.critChance,
      lifesteal: 0,
      pickupRadius: base.pickupRadius,
      soulMult: base.soulMult,
      facingRight: true,
      aimAngle: 0,
      anim: 'idle',
      gaitPhase: 0,
      idleTime: 0,
      recoilOffset: 0,
      muzzleFlashTimer: 0,
      muzzleColor: '#f97316',
      hitFlash: 0,
      invulnTimer: 1.5,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      squashX: 1,
      squashY: 1,
      powerAnimTimer: 0,
      stepDustAccum: 0,
    };

    // Starting weapon (defaults to iconic Steampunk shotgun, or user-selected starter such as Laser / Flamethrower)
    const startWeapon = getWeaponById(startingWeaponId || 'espingarda_infernal');
    this.weapons = [
      {
        weaponId: startWeapon.id,
        level: 1,
        ammo: startWeapon.magazineSize,
        maxAmmo: startWeapon.magazineSize,
        reloading: false,
        reloadProgress: 0,
        cooldown: 0,
      },
    ];
    this.activeWeaponIndex = 0;

    this.powers = [
      {
        powerId: 'fire_nova',
        level: 1,
        cooldownRemaining: 2.5,
        maxCooldown: getPowerCooldown('fire_nova', 1),
        activeSlotKey: 'Q',
      },
      {
        powerId: 'hunter_drones',
        level: 1,
        cooldownRemaining: 0.4,
        maxCooldown: 1.2,
        activeSlotKey: 'E',
      },
      {
        powerId: 'spinning_saws',
        level: 1,
        cooldownRemaining: 0,
        maxCooldown: 0.5,
        activeSlotKey: 'R',
      },
    ];

    this.enemies = [];
    this.projectiles = [];
    this.xpOrbs = [];
    this.hazards = [];
    this.companions = [];
    this.mapChests = [];
    this.worldChestTimer = 16;
    this.sawHitCooldowns.clear();
    this.orbitalSkullCooldowns = [];
    this.bladeSentinels = [];
    this.bossSpawnedThisWave = false;
    this.bossCutsceneTimer = 0;
    this.bossCutsceneSlamDone = false;
    this.bossCutsceneBossId = null;
    this.bossCutsceneInfo = null;
    this.flyingVultos = [];
    this.pendingFlyingSquads = [];
    this.lightningBolts = [];
    this.activeLasers = [];
    this.dashGhosts = [];
    this.dashGhostAccum = 0;
    this.waterRipples = [];
    this.puddleSplashAccum = 0;
    this.damageBloodAlpha = 0;
    this.rainIntensity = this.biome.rainDefault;
    this.targetRainIntensity = this.biome.rainDefault;
    this.groundWetness = Math.min(1, this.biome.rainDefault * 0.92 + (this.biome.rainDefault > 0 ? 0.2 : 0));
    this.rainCycleTimer = 18 + Math.random() * 14;
    this.initRainPool();
    this.particles.clear();
    this.vfx.clear();
    this.dmgNumbers.clear();
    this.decals.clear();
    this.levelUpChoices = [];
    this.chestReward = null;
    this.pendingChestRewardTimer = 0;
    this.runSummary = null;
    this.discoveredInRun.clear();

    this.elapsedSeconds = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.spawnTimer = 0.4;
    this.flyingAmbushTimer = 16;
    this.flyingWarningTimer = 0;
    this.kills = 0;
    this.soulsCollected = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.defeatDelayTimer = 0;

    this.camX = this.player.x;
    this.camY = this.player.y;
    this.camZoom = skipIntro ? this.userZoom : Math.max(1.2, this.userZoom * 1.25);
    this.targetCamZoom = this.userZoom;

    this.keys.clear();
    this.mouseDown = false;
    this.syncHunterDrones();

    if (skipIntro) {
      this.phase = 'playing';
      this.introTime = 10;
      this.spawnInitialHorde(10);
      this.spawnMapChest('demonic');
    } else {
      this.phase = 'intro';
      this.introTime = 0;
      this.introSlamDone = false;
      this.introPumpDone = false;
      this.introCaption = 'QUEDA DO CAÇADOR...';
    }

    document.body.dataset.state = 'playing';
    this.emitHud(true);
  }

  public skipIntro() {
    if (this.phase !== 'intro') return;
    this.player.z = 0;
    this.camZoom = this.userZoom;
    this.targetCamZoom = this.userZoom;
    this.phase = 'playing';
    if (this.enemies.length < 6) {
      this.spawnInitialHorde(8);
    }
    if (this.mapChests.length === 0) {
      this.spawnMapChest('demonic');
    }
    this.emitHud(true);
  }

  public skipBossCutscene() {
    if (this.phase !== 'boss_cutscene') return;
    const boss = this.enemies.find((e) => e.id === this.bossCutsceneBossId);
    if (boss && boss.bossDef) {
      boss.altitude = boss.bossDef.isFlying ? 46 : 0;
    }
    this.bossCutsceneInfo = null;
    this.bossCutsceneBossId = null;
    this.camZoom = this.userZoom;
    this.targetCamZoom = this.userZoom;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.emitHud(true);
  }

  public spawnWaveBossNow(waveOverride?: number) {
    if (typeof waveOverride === 'number' && waveOverride >= 1 && waveOverride <= TOTAL_WAVES) {
      this.wave = Math.floor(waveOverride);
    }
    this.bossSpawnedThisWave = true;
    this.waveTimer = WAVE_BOSS_TRIGGER_SEC;
    this.spawnBossForWave(this.wave);
  }

  public returnToTitle() {
    this.phase = 'title';
    this.keys.clear();
    this.mouseDown = false;
    document.body.dataset.state = 'title';
    this.emitHud(true);
  }

  public togglePause() {
    if (this.phase === 'playing' || this.phase === 'intro') {
      this.phase = 'paused';
      this.keys.clear();
      this.mouseDown = false;
      document.body.dataset.state = 'paused';
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      document.body.dataset.state = 'playing';
      this.emitHud(true);
    }
  }

  public selectWeaponSlot(index: number) {
    if (index >= 0 && index < this.weapons.length) {
      this.activeWeaponIndex = index;
      this.player.anim = 'swap';
      soundEngine.playShotgunPump();
      this.emitHud(true);
    }
  }

  public triggerPowerSlot(slotKey: 'Q' | 'E' | 'R' | 'T') {
    if (this.phase !== 'playing') return;
    const p = this.powers.find((pw) => pw.activeSlotKey === slotKey);
    if (!p || p.cooldownRemaining > 0) return;
    this.activatePower(p);
    this.emitHud(true);
  }

  public applyLevelUpChoice(choiceId: string) {
    if (this.phase !== 'levelup') return;
    const choice = this.levelUpChoices.find((c) => c.id === choiceId);
    if (!choice) return;

    if (choice.kind === 'weapon_new' && choice.weaponId) {
      const def = getWeaponById(choice.weaponId);
      this.weapons.push({
        weaponId: def.id,
        level: 1,
        ammo: def.magazineSize,
        maxAmmo: def.magazineSize,
        reloading: false,
        reloadProgress: 0,
        cooldown: 0,
      });
      this.activeWeaponIndex = this.weapons.length - 1;
    } else if (choice.kind === 'weapon_upgrade' && choice.weaponId) {
      const eq = this.weapons.find((w) => w.weaponId === choice.weaponId);
      if (eq) {
        eq.level = Math.min(5, eq.level + 1);
        const def = getWeaponById(eq.weaponId);
        eq.maxAmmo = def.magazineSize + (eq.level - 1) * 2;
        eq.ammo = eq.maxAmmo;
      }
    } else if (choice.kind === 'power_new' && choice.powerId) {
      const key = getNextPowerSlotKey(this.powers);
      const cd = getPowerCooldown(choice.powerId, 1);
      this.powers.push({
        powerId: choice.powerId,
        level: 1,
        cooldownRemaining: 0.4,
        maxCooldown: cd,
        activeSlotKey: key,
      });
      this.syncHunterDrones();
    } else if (choice.kind === 'power_upgrade' && choice.powerId) {
      const p = this.powers.find((pw) => pw.powerId === choice.powerId);
      if (p) {
        p.level = Math.min(5, p.level + 1);
        p.maxCooldown = getPowerCooldown(p.powerId, p.level);
        this.syncHunterDrones();
      }
    } else if (choice.kind === 'stat' && choice.statKey) {
      switch (choice.statKey) {
        case 'damage':
          this.player.damageMult *= 1.16;
          break;
        case 'fireRate':
          this.player.fireRateMult *= 1.15;
          break;
        case 'reload':
          this.player.reloadMult *= 1.22;
          break;
        case 'projectiles':
          this.player.bonusProjectiles += 1;
          break;
        case 'pierce':
          this.player.bonusPierce += 1;
          break;
        case 'range':
          this.player.rangeMult *= 1.18;
          break;
        case 'area':
          this.player.areaMult *= 1.2;
          break;
        case 'crit':
          this.player.critChance = Math.min(0.8, this.player.critChance + 0.1);
          break;
        case 'lifesteal':
          this.player.lifesteal = Math.min(0.25, this.player.lifesteal + 0.03);
          break;
        case 'armor':
          this.player.armor += 4;
          this.player.maxHp += 25;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
          break;
        case 'speed':
          this.player.moveSpeed = Math.round(this.player.moveSpeed * 1.12);
          break;
      }
    }

    // Small heal on level-up
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.12));
    this.levelUpChoices = [];
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.emitHud(true);
  }

  public applyChestReward(choiceId: string) {
    if (this.phase !== 'chest_reward' || !this.chestReward) return;
    const choice = this.chestReward.choices.find((c) => c.id === choiceId);
    if (!choice) return;

    if (choice.kind === 'weapon_evolve' && choice.weaponId) {
      const existing = this.weapons.find((w) => w.weaponId === choice.weaponId);
      const def = getWeaponById(choice.weaponId);
      if (existing) {
        existing.level = Math.min(5, existing.level + 1);
        existing.maxAmmo = def.magazineSize + (existing.level - 1) * 2;
        existing.ammo = existing.maxAmmo;
        existing.reloading = false;
        existing.reloadProgress = 0;
      } else if (this.weapons.length < 5) {
        this.weapons.push({
          weaponId: def.id,
          level: 1,
          ammo: def.magazineSize,
          maxAmmo: def.magazineSize,
          reloading: false,
          reloadProgress: 0,
          cooldown: 0,
        });
        this.activeWeaponIndex = this.weapons.length - 1;
      }
      soundEngine.playShotgunPump();
    } else if (choice.kind === 'power_boost' && choice.powerId) {
      const existing = this.powers.find((p) => p.powerId === choice.powerId);
      if (existing) {
        existing.level = Math.min(5, existing.level + 1);
        existing.maxCooldown = getPowerCooldown(existing.powerId, existing.level);
        existing.cooldownRemaining = 0;
        this.syncHunterDrones();
      } else if (this.powers.length < 4) {
        const key = getNextPowerSlotKey(this.powers);
        const cd = getPowerCooldown(choice.powerId, 1);
        this.powers.push({
          powerId: choice.powerId,
          level: 1,
          cooldownRemaining: 0,
          maxCooldown: cd,
          activeSlotKey: key,
        });
        this.syncHunterDrones();
      }
      soundEngine.playLevelUp();
    } else if (choice.kind === 'souls_heal') {
      const souls = choice.soulsAmount ?? 65;
      const healPct = choice.healPct ?? 0.4;
      this.soulsCollected += souls;
      this.score += souls * 15;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * healPct));
      this.player.shield = Math.min(this.player.maxHp * 0.65, this.player.shield + 35);
      soundEngine.playXpPickup();
    } else if (choice.kind === 'magnet_xp') {
      // Orb-only leveling: magnet pulls every ground orb + showers 6 radiant 2x XP spheres for the Hunter to collect!
      const bonusXp = choice.xpAmount ?? 120;
      const perOrb = Math.max(16, Math.round(bonusXp / 6));
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        this.xpOrbs.push({
          active: true,
          x: this.player.x + Math.cos(ang) * 76,
          y: this.player.y + Math.sin(ang) * 58,
          value: perOrb,
          kind: 'xp',
          bobPhase: k,
          isDoubleXp: true,
          rarityTier: 'legendary',
        });
      }
      for (const orb of this.xpOrbs) {
        if (orb.kind === 'xp') {
          orb.x = this.player.x + (orb.x - this.player.x) * 0.22;
          orb.y = this.player.y + (orb.y - this.player.y) * 0.22;
        }
      }
      soundEngine.playXpPickup(true);
    }

    this.chestReward = null;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.emitHud(true);
  }

  public setVirtualStick(x: number, y: number) {
    this.virtualMoveX = x;
    this.virtualMoveY = y;
  }

  public triggerMobileDodge() {
    this.tryDodge();
  }

  /**
   * Triggers the fast dark winged "vulto" silhouettes rushing across the foreground
   * right before flying creatures appear in gameplay!
   */
  public triggerFlyingAmbush(count = 5) {
    this.flyingWarningTimer = 1.8;
    soundEngine.playFlyingVultoWhoosh();
    const vultoCount = 3 + Math.min(3, Math.floor(count / 2));
    for (let i = 0; i < vultoCount; i++) {
      const fromLeft = i % 2 === 0;
      this.flyingVultos.push({
        x: fromLeft ? -0.22 - i * 0.12 : 1.22 + i * 0.12,
        y: 0.14 + Math.random() * 0.68,
        vx: (fromLeft ? 1 : -1) * (2.6 + Math.random() * 1.1),
        vy: (Math.random() - 0.5) * 0.35,
        scale: 1.45 + Math.random() * 1.25,
        wingPhase: Math.random() * Math.PI * 2,
        life: 0.72,
        maxLife: 0.72,
      });
    }
    this.pendingFlyingSquads.push({ timer: 0.55, count });
  }

  public handleResize = () => {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(320, Math.round(rect.width || window.innerWidth));
    this.viewH = Math.max(240, Math.round(rect.height || window.innerHeight));
    // Crisp 1x logical pixel-art buffer keeps nearest-neighbor pixels sharp and frame times ultra-low
    this.dpr = 1;
    this.canvas.width = this.viewW;
    this.canvas.height = this.viewH;
    this.vignetteCanvas = null;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) &&
      (this.phase === 'playing' || this.phase === 'intro' || this.phase === 'boss_cutscene')
    ) {
      e.preventDefault();
    }

    if (this.phase === 'intro' && (code === 'Space' || code === 'Enter' || code === 'Escape')) {
      this.skipIntro();
      return;
    }

    if (this.phase === 'boss_cutscene' && (code === 'Space' || code === 'Enter' || code === 'Escape')) {
      this.skipBossCutscene();
      return;
    }

    if ((code === 'KeyP' || code === 'Escape') && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'Space' && !this.keys.has('Space')) {
      this.tryDodge();
    }
    if (code === 'Digit1') this.selectWeaponSlot(0);
    if (code === 'Digit2') this.selectWeaponSlot(1);
    if (code === 'Digit3') this.selectWeaponSlot(2);
    if (code === 'Digit4') this.selectWeaponSlot(3);
    if (code === 'Digit5') this.selectWeaponSlot(4);
    if (code === 'KeyQ') this.triggerPowerSlot('Q');
    if (code === 'KeyE') this.triggerPowerSlot('E');
    if (code === 'KeyR') this.triggerPowerSlot('R');
    if (code === 'KeyT') this.triggerPowerSlot('T');
    if (code === 'Equal' || code === 'NumpadAdd') {
      e.preventDefault();
      this.adjustCameraZoom(0.15);
    }
    if (code === 'Minus' || code === 'NumpadSubtract') {
      e.preventDefault();
      this.adjustCameraZoom(-0.15);
    }
    if (code === 'Digit0' || code === 'Numpad0') {
      this.setCameraZoom(1);
    }

    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    this.pointerActive = true;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (e.button === 0) {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreenX = e.clientX - rect.left;
      this.mouseScreenY = e.clientY - rect.top;
      this.mouseDown = true;
      this.pointerActive = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDown = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    e.preventDefault();
    this.adjustCameraZoom(e.deltaY < 0 ? 0.1 : -0.1);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.mouseDown = false;
  };

  private bindInput() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onWindowBlur);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private unbindInput() {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onWindowBlur);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
  }

  private initRainPool() {
    this.rainDrops = [];
    for (let i = 0; i < 150; i++) {
      this.rainDrops.push({
        x: Math.random() * Math.max(1440, this.viewW),
        y: Math.random() * Math.max(900, this.viewH),
        vx: -145 - Math.random() * 55,
        vy: 690 + Math.random() * 240,
        len: 14 + Math.random() * 14,
        alpha: 0.25 + Math.random() * 0.42,
      });
    }
  }

  private isPointNearPuddle(px: number, py: number, puddle: WaterPuddle, pad = 10): boolean {
    const dx = px - puddle.x;
    const dy = py - puddle.y;
    const rx = puddle.rx + pad;
    const ry = puddle.ry + pad * 0.72;
    if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) return true;
    for (let i = 0; i < puddle.lobes.length; i++) {
      const lb = puddle.lobes[i];
      const ldx = px - (puddle.x + lb.ox);
      const ldy = py - (puddle.y + lb.oy);
      const lrx = lb.rx + pad * 0.85;
      const lry = lb.ry + pad * 0.6;
      if ((ldx * ldx) / (lrx * lrx) + (ldy * ldy) / (lry * lry) <= 1) return true;
    }
    return false;
  }

  private spawnDashAfterimage() {
    const activeW = this.weapons[this.activeWeaponIndex];
    this.dashGhosts.push({
      x: this.player.x,
      y: this.player.y - this.player.z,
      facingRight: this.player.facingRight,
      aimAngle: this.player.aimAngle,
      gaitPhase: this.player.gaitPhase,
      weaponId: activeW?.weaponId ?? 'espingarda_infernal',
      weaponLevel: activeW?.level ?? 1,
      life: 0.34,
      maxLife: 0.34,
      tint: this.suit.palette.visor,
    });
    if (this.dashGhosts.length > 26) {
      this.dashGhosts.shift();
    }
  }

  private tryDodge() {
    if (this.player.dodgeCooldown > 0 || this.player.dodgeTimer > 0) return;
    const mx = this.getMoveInputX();
    const my = this.getMoveInputY();
    const len = Math.hypot(mx, my);
    this.player.dodgeDirX = len > 0.1 ? mx / len : Math.cos(this.player.aimAngle);
    this.player.dodgeDirY = len > 0.1 ? my / len : Math.sin(this.player.aimAngle);
    this.player.dodgeTimer = 0.26;
    this.player.dodgeCooldown = 1.45;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.36);
    this.player.squashX = 1.24;
    this.player.squashY = 0.8;
    this.dashGhostAccum = 0;
    this.spawnDashAfterimage();
    soundEngine.playDodgeSteam();

    // Directional kinetic dash burst + steampunk pressure steam
    this.vfx.spawnMuzzleBlast(
      this.player.x,
      this.player.y - 16,
      Math.atan2(-this.player.dodgeDirY, -this.player.dodgeDirX),
      this.suit.palette.visor,
      '#fffbeb',
      0.72
    );
    for (let i = 0; i < 10; i++) {
      const ang = Math.atan2(-this.player.dodgeDirY, -this.player.dodgeDirX) + (Math.random() - 0.5) * 0.95;
      const spd = 65 + Math.random() * 130;
      this.particles.spawn({
        x: this.player.x,
        y: this.player.y - 10,
        z: 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 15 + Math.random() * 25,
        size: 5 + Math.random() * 4,
        life: 0.34,
        color: '#d6d3d1',
        kind: 'smoke',
        gravity: -15,
        rot: 0,
        vrot: 0,
      });
    }
  }

  private getMoveInputX(): number {
    let x = this.virtualMoveX;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    return Math.max(-1, Math.min(1, x));
  }

  private getMoveInputY(): number {
    let y = this.virtualMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    return Math.max(-1, Math.min(1, y));
  }

  private screenToWorld(sx: number, sy: number) {
    return {
      x: this.camX + (sx - this.viewW / 2) / this.camZoom,
      y: this.camY + (sy - this.viewH / 2) / this.camZoom,
    };
  }

  private update(dt: number) {
    this.frameCount++;

    // Ambient title-screen world pan & particles
    if (this.phase === 'title') {
      this.player.idleTime += dt;
      this.camX = 256 + Math.sin(this.player.idleTime * 0.22) * 180;
      this.camY = 256 + Math.cos(this.player.idleTime * 0.16) * 120;
      this.updateParticles(dt);
      return;
    }

    if (
      this.phase === 'paused' ||
      this.phase === 'levelup' ||
      this.phase === 'chest_reward' ||
      this.phase === 'gameover' ||
      this.phase === 'victory'
    ) {
      return;
    }

    // Decay camera shake rapidly so combat feels punchy without tiring vibration
    this.trauma = Math.max(0, this.trauma - dt * 3.8);
    if (this.player.hitFlash > 0) this.player.hitFlash = Math.max(0, this.player.hitFlash - dt);
    if (this.player.muzzleFlashTimer > 0) this.player.muzzleFlashTimer = Math.max(0, this.player.muzzleFlashTimer - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      return;
    }

    if (this.phase === 'intro') {
      this.updateCinematicIntro(dt);
      this.updateParticles(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud(false);
      }
      return;
    }

    if (this.phase === 'boss_cutscene') {
      this.updateBossCutscene(dt);
      this.updateParticles(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.06) {
        this.hudEmitAccum = 0;
        this.emitHud(false);
      }
      return;
    }

    // Defeat beat before Game Over modal
    if (this.defeatDelayTimer > 0) {
      this.defeatDelayTimer -= dt;
      this.updateParticles(dt);
      if (this.defeatDelayTimer <= 0) {
        this.finishRun(false);
      }
      return;
    }

    // Active Gameplay Simulation
    this.elapsedSeconds += dt;
    this.waveTimer += dt;
    this.player.idleTime += dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.flyingWarningTimer > 0) {
      this.flyingWarningTimer = Math.max(0, this.flyingWarningTimer - dt);
    }

    // Smoothly decay edge blood splatter after receiving damage
    if (this.damageBloodAlpha > 0) {
      this.damageBloodAlpha = Math.max(0, this.damageBloodAlpha - dt * 0.36);
    }

    this.updateWeather(dt);
    this.updatePlayer(dt);
    this.updateMapChests(dt);
    this.updateWeapons(dt);
    this.updatePowersAndCompanions(dt);
    this.updateWavesAndSpawning(dt);
    this.updateFlyingVultos(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateXpOrbs(dt);
    this.updateParticles(dt);

    // Trigger quick Epic Chest reward modal cleanly right after the supernova burst peaks!
    if (this.pendingChestRewardTimer > 0 && this.phase === 'playing') {
      this.pendingChestRewardTimer -= dt;
      if (this.pendingChestRewardTimer <= 0) {
        this.openChestRewardModal(this.pendingChestTier);
        return;
      }
    }

    // Smooth camera follow with subtle look-ahead
    const lookX = Math.cos(this.player.aimAngle) * 32;
    const lookY = Math.sin(this.player.aimAngle) * 24;
    const followRate = 1 - Math.exp(-7.5 * dt);
    this.camX += (this.player.x + lookX - this.camX) * followRate;
    this.camY += (this.player.y + lookY - this.camY) * followRate;
    this.camZoom += (this.targetCamZoom - this.camZoom) * (1 - Math.exp(-5 * dt));

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private updateCinematicIntro(dt: number) {
    this.introTime += dt;
    this.player.idleTime += dt;

    if (this.introTime < 0.55) {
      this.introCaption = 'UM FEIXE RASGA OS CÉUS...';
      this.player.z = 760;
      this.camZoom = 1.25;
      this.camX = this.player.x;
      this.camY = this.player.y - 260;
    } else if (this.introTime < 1.25) {
      // Hunter plummets inside light beam
      this.introCaption = 'O CAÇADOR DESPENCA NO INFERNO';
      const t = (this.introTime - 0.55) / 0.7;
      this.player.z = Math.max(0, 760 * (1 - t * t));
      this.camY = this.player.y - this.player.z * 0.42;
      this.camZoom = 1.15 + t * 0.3;
    } else if (this.introTime < 2.25) {
      // Impact slam!
      this.player.z = 0;
      if (!this.introSlamDone) {
        this.introSlamDone = true;
        this.trauma = 0.42;
        this.player.squashX = 1.38;
        this.player.squashY = 0.68;
        soundEngine.playCinematicDropSlam();
        this.decals.spawn(this.player.x, this.player.y, 58, '#1a1214', 'crater', 60);
        this.vfx.spawnGroundStrike(this.player.x, this.player.y, 132, '#ea580c', '#fde047', true);
        for (let i = 0; i < 48; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 280;
          this.particles.spawn({
            x: this.player.x,
            y: this.player.y,
            z: 6,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.7,
            vz: 80 + Math.random() * 160,
            size: 4 + Math.random() * 5,
            life: 0.7 + Math.random() * 0.5,
            color: i % 3 === 0 ? '#7c3a1d' : i % 3 === 1 ? '#57534e' : '#4d6b23',
            kind: 'debris',
            gravity: 340,
            rot: Math.random() * 6,
            vrot: (Math.random() - 0.5) * 10,
          });
        }
      }
      this.introCaption = 'IMPACTO CONFIRMADO';
      this.player.squashX += (1 - this.player.squashX) * Math.min(1, dt * 8);
      this.player.squashY += (1 - this.player.squashY) * Math.min(1, dt * 8);
      this.camX = this.player.x;
      this.camY = this.player.y - 12;
      this.camZoom += (1.58 - this.camZoom) * Math.min(1, dt * 4);
    } else if (this.introTime < 3.65) {
      // Camera zooms out revealing the battlefield and approaching zombies
      this.introCaption = 'A HORDA SE APROXIMA...';
      if (this.enemies.length === 0) {
        this.spawnInitialHorde(14);
      }
      // Move intro horde menacingly inward (they won't hurt player during intro)
      for (const e of this.enemies) {
        const dx = this.player.x - e.x;
        const dy = this.player.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 240) {
          e.x += (dx / d) * e.speed * 0.65 * dt;
          e.y += (dy / d) * e.speed * 0.65 * dt;
        }
        e.facingRight = dx >= 0;
        e.anim = 'run';
        e.animTime += dt * 7;
      }
      this.camZoom += (0.86 - this.camZoom) * Math.min(1, dt * 2.6);
    } else if (this.introTime < 4.55) {
      // Hunter pumps shotgun & camera smoothly eases into Top-Down 1.0x gameplay
      this.introCaption = 'CARREGANDO ESPINGARDA INFERNAL — ONDA 1';
      this.player.anim = 'reload';
      if (!this.introPumpDone) {
        this.introPumpDone = true;
        soundEngine.playShotgunPump();
      }
      const w0 = this.weapons[0];
      if (w0) {
        w0.reloadProgress = Math.min(1, (this.introTime - 3.65) / 0.85);
      }
      this.camZoom += (this.userZoom - this.camZoom) * Math.min(1, dt * 5);
    } else {
      const w0 = this.weapons[0];
      if (w0) w0.reloadProgress = 0;
      this.player.anim = 'idle';
      this.camZoom = this.userZoom;
      this.targetCamZoom = this.userZoom;
      this.phase = 'playing';
      this.emitHud(true);
    }
  }

  private spawnInitialHorde(count: number) {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const dist = 360 + Math.random() * 140;
      const def = pickCreatureForWave(this.biome.id, 1, i % 4 === 0 ? 'medium' : 'small', Math.random);
      this.spawnEnemyAt(def, this.player.x + Math.cos(ang) * dist, this.player.y + Math.sin(ang) * dist, false);
    }
  }

  private updateWeather(dt: number) {
    // Dynamic rain cycle per biome (rainy biomes stay richly rainy; dry biomes stay clear or light ash/drizzle)
    this.rainCycleTimer -= dt;
    if (this.rainCycleTimer <= 0) {
      this.rainCycleTimer = 18 + Math.random() * 16;
      if (this.biome.rainDefault > 0.15) {
        this.targetRainIntensity = Math.min(1, Math.max(0.38, this.biome.rainDefault + (Math.random() - 0.35) * 0.45));
      } else {
        this.targetRainIntensity = Math.random() < 0.35 ? 0.28 : 0;
      }
    }

    const rate = this.targetRainIntensity > this.rainIntensity ? 0.25 : 0.14;
    this.rainIntensity += (this.targetRainIntensity - this.rainIntensity) * Math.min(1, dt * rate * 3.5);

    if (this.rainIntensity > 0.08) {
      this.groundWetness = Math.min(1, this.groundWetness + dt * 0.14 * this.rainIntensity);
    } else {
      this.groundWetness = Math.max(0, this.groundWetness - dt * 0.04);
    }

    // Advance raindrop streaks across viewport
    if (this.rainIntensity > 0.04) {
      const activeCount = Math.min(this.rainDrops.length, Math.round(28 + this.rainIntensity * 122));
      for (let i = 0; i < activeCount; i++) {
        const drop = this.rainDrops[i];
        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;
        if (drop.y > this.viewH + 30 || drop.x < -30) {
          drop.x = Math.random() * (this.viewW + 180);
          drop.y = -20 - Math.random() * 120;
        }
      }

      // Spawn delicate raindrop impact ripples on visible puddles & wet ground
      if (Math.random() < this.rainIntensity * dt * 22 && this.waterRipples.length < 44) {
        const wx = this.camX + (Math.random() - 0.5) * (this.viewW / this.camZoom) * 0.92;
        const wy = this.camY + (Math.random() - 0.5) * (this.viewH / this.camZoom) * 0.88;
        this.waterRipples.push({
          x: wx,
          y: wy,
          radius: 2,
          maxRadius: 11 + Math.random() * 11,
          life: 0.45,
          maxLife: 0.45,
          color: this.biome.waterReflectTint,
        });
      }
    }
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dodgeCooldown > 0) p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    if (p.powerAnimTimer > 0) p.powerAnimTimer = Math.max(0, p.powerAnimTimer - dt);
    p.recoilOffset = Math.max(0, p.recoilOffset - dt * 28);
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 11);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 11);

    let mx = 0;
    let my = 0;
    let speed = p.moveSpeed;

    if (p.dodgeTimer > 0) {
      p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
      mx = p.dodgeDirX;
      my = p.dodgeDirY;
      speed = p.moveSpeed * 2.85;
      // Sample silky high-density dash afterimages smoothly along trajectory!
      this.dashGhostAccum -= dt;
      if (this.dashGhostAccum <= 0) {
        this.dashGhostAccum = 0.018;
        this.spawnDashAfterimage();
      }
    } else {
      mx = this.getMoveInputX();
      my = this.getMoveInputY();
      const mag = Math.hypot(mx, my);
      if (mag > 1) {
        mx /= mag;
        my /= mag;
      }
    }

    p.vx = mx * speed;
    p.vy = my * speed;
    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Resolve collisions against solid procedural world props + auto-open Epic Chests on approach!
    const nearbyProps = this.world.getNearbyProps(p.x, p.y);
    for (let i = 0; i < nearbyProps.length; i++) {
      const prop = nearbyProps[i];
      if (prop.destroyed) continue;
      if (prop.kind === 'destructible') {
        if (prop.destructibleType === 'chest' && !prop.opened) {
          const cd = Math.hypot(p.x - prop.x, p.y - prop.y);
          if (cd < 42) {
            this.openEpicChest(prop);
          }
        }
        continue;
      }
      const dx = p.x - prop.x;
      const dy = p.y - prop.y;
      const minDist = p.radius + prop.radius * 0.72;
      const d2 = dx * dx + dy * dy;
      if (d2 < minDist * minDist && d2 > 0.001) {
        const d = Math.sqrt(d2);
        p.x = prop.x + (dx / d) * minDist;
        p.y = prop.y + (dy / d) * minDist;
      }
    }

    const movedDist = Math.hypot(p.x - prevX, p.y - prevY);
    const isMoving = movedDist > 0.35;

    // Sync articulated armor walk gait directly to distance traveled (zero foot skating!)
    if (isMoving) {
      p.gaitPhase += movedDist * 0.145;
      p.stepDustAccum += movedDist;

      // Interactive Water Puddle Splash + Concentric Ripple Rings whenever hunter walks near/through water!
      const nearbyPuddles = this.world.getNearbyPuddles(p.x, p.y);
      let inPuddle: WaterPuddle | null = null;
      for (let i = 0; i < nearbyPuddles.length; i++) {
        if (this.isPointNearPuddle(p.x, p.y + 2, nearbyPuddles[i], 14)) {
          inPuddle = nearbyPuddles[i];
          break;
        }
      }

      if (inPuddle) {
        this.puddleSplashAccum += movedDist;
        const splashStep = p.dodgeTimer > 0 ? 10 : 18;
        if (this.puddleSplashAccum >= splashStep) {
          this.puddleSplashAccum = 0;
          const splashCol = inPuddle.isLava ? '#fb923c' : this.biome.waterReflectTint;
          this.vfx.spawnWaterSplash(
            p.x,
            p.y + 3,
            splashCol,
            p.dodgeTimer > 0 ? 10 : 6,
            p.dodgeTimer > 0 ? 1.32 : 1.0
          );
          if (this.waterRipples.length < 48) {
            this.waterRipples.push({
              x: p.x,
              y: p.y + 3,
              radius: 5,
              maxRadius: p.dodgeTimer > 0 ? 34 : 24,
              life: 0.52,
              maxLife: 0.52,
              color: splashCol,
            });
          }
        }
      } else if (this.groundWetness > 0.45) {
        // Subtle wet-ground boot splash droplets during heavy rain even outside deep puddles
        this.puddleSplashAccum += movedDist;
        if (this.puddleSplashAccum >= 38) {
          this.puddleSplashAccum = 0;
          this.vfx.spawnWaterSplash(p.x, p.y + 3, this.biome.waterReflectTint, 3, 0.72);
        }
      }

      if (p.stepDustAccum > 42 && !inPuddle) {
        p.stepDustAccum = 0;
        this.particles.spawn({
          x: p.x + (Math.random() - 0.5) * 10,
          y: p.y + 2,
          z: 1,
          vx: -p.vx * 0.12 + (Math.random() - 0.5) * 20,
          vy: -p.vy * 0.12,
          vz: 18,
          size: 4,
          life: 0.32,
          color: '#78716c',
          kind: 'smoke',
          gravity: 10,
          rot: 0,
          vrot: 0,
        });
      }
    }

    // Aiming: manual mouse aim when cursor moved/clicked, otherwise smart auto-aim toward closest enemy
    const nearest = this.findNearestEnemy(p.x, p.y, 720);
    if (this.mouseDown || (this.pointerActive && !nearest)) {
      const worldMouse = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
      p.aimAngle = Math.atan2(worldMouse.y - (p.y - 16), worldMouse.x - p.x);
    } else if (nearest) {
      p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
    } else if (isMoving) {
      p.aimAngle = Math.atan2(p.vy, p.vx);
    }

    p.facingRight = Math.cos(p.aimAngle) >= -0.05;

    // Determine Hunter animation state
    const activeW = this.weapons[this.activeWeaponIndex];
    if (p.hp <= 0) {
      p.anim = 'death';
    } else if (p.dodgeTimer > 0) {
      p.anim = 'dodge';
    } else if (p.hitFlash > 0.08) {
      p.anim = 'hurt';
    } else if (p.powerAnimTimer > 0) {
      p.anim = 'power';
    } else if (activeW?.reloading) {
      p.anim = 'reload';
    } else if (p.recoilOffset > 2) {
      p.anim = 'recoil';
    } else if (isMoving) {
      p.anim = speed > 235 ? 'run' : 'walk';
    } else {
      p.anim = 'idle';
    }
  }

  private findNearestEnemies(x: number, y: number, maxRange: number, limit: number): EnemyActor[] {
    const maxD2 = maxRange * maxRange;
    const scored: Array<{ e: EnemyActor; d2: number }> = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= maxD2) {
        scored.push({ e, d2 });
      }
    }
    scored.sort((a, b) => a.d2 - b.d2);
    return scored.slice(0, limit).map((item) => item.e);
  }

  private updateWeapons(dt: number) {
    const nearest = this.findNearestEnemy(this.player.x, this.player.y, 680);

    for (let idx = 0; idx < this.weapons.length; idx++) {
      const eq = this.weapons[idx];
      const stats = getWeaponEffectiveStats(eq.weaponId, eq.level);
      const isPrimary = idx === this.activeWeaponIndex;

      if (eq.reloading) {
        const reloadDur = stats.reloadTime / this.player.reloadMult;
        eq.reloadProgress += dt / Math.max(0.25, reloadDur);
        if (eq.reloadProgress >= 1) {
          eq.reloading = false;
          eq.reloadProgress = 0;
          eq.ammo = eq.maxAmmo;
          if (isPrimary) soundEngine.playShotgunPump();
        }
        continue;
      }

      if (eq.cooldown > 0) {
        eq.cooldown = Math.max(0, eq.cooldown - dt);
      }

      // Multi-beam auto-tracking continuous Laser Weapons (scale beam count as weapon upgrades!)
      if (stats.def.mechanic === 'laser_prism' || stats.def.mechanic === 'laser_orbital') {
        const beamCount = getLaserBeamCount(eq.weaponId, eq.level) + Math.floor(this.player.bonusProjectiles / 2);
        const laserRange = stats.def.range * this.player.rangeMult;
        const targets = this.findNearestEnemies(this.player.x, this.player.y, laserRange, beamCount);
        if (targets.length === 0) continue;

        const isOrbital = stats.def.mechanic === 'laser_orbital';
        const originX = isOrbital
          ? this.player.x + Math.cos(this.elapsedSeconds * 3.1) * 14
          : this.player.x + Math.cos(this.player.aimAngle) * 24;
        const originY = isOrbital
          ? this.player.y - 44 + Math.sin(this.elapsedSeconds * 4.5) * 4
          : this.player.y - 20 + Math.sin(this.player.aimAngle) * 16;

        // Refresh active laser beams smoothly every frame so they stay locked onto enemies!
        for (let t = 0; t < targets.length; t++) {
          const target = targets[t];
          const tx = target.x;
          const ty = target.y - 16 - target.altitude;
          this.activeLasers.push({
            x1: originX,
            y1: originY,
            x2: tx,
            y2: ty,
            primaryColor: stats.def.palette.vfxPrimary,
            secondaryColor: stats.def.palette.vfxSecondary,
            power: 0.9 + eq.level * 0.22,
            life: 0.05,
          });
        }

        if (eq.cooldown <= 0) {
          const tickDmg = Math.max(4, Math.round(stats.damage * this.player.damageMult));
          for (let t = 0; t < targets.length; t++) {
            const target = targets[t];
            const dx = target.x - originX;
            const dy = target.y - originY;
            const d = Math.hypot(dx, dy) || 1;
            this.damageEnemy(
              target,
              tickDmg,
              stats.def.critChance + this.player.critChance,
              stats.def.knockback,
              dx / d,
              dy / d,
              stats.def.palette.vfxPrimary,
              stats.def.lifesteal + this.player.lifesteal
            );
            if (isOrbital) {
              target.burnTimer = Math.max(target.burnTimer, 1.5);
              target.burnDps = Math.max(target.burnDps, Math.round(tickDmg * 0.35));
            }
            if (Math.random() < 0.45) {
              this.vfx.spawnMuzzleBlast(
                target.x,
                target.y - 14 - target.altitude,
                Math.atan2(dy, dx) + Math.PI,
                stats.def.palette.vfxPrimary,
                stats.def.palette.vfxSecondary,
                0.35
              );
            }
          }
          if (isPrimary) {
            this.player.muzzleFlashTimer = 0.05;
            this.player.muzzleColor = stats.def.palette.vfxPrimary;
            if (this.frameCount % 6 === 0) soundEngine.playWeaponFire(stats.def.mechanic);
          }
          eq.ammo -= 1;
          const rateMult = isPrimary ? this.player.fireRateMult : this.player.fireRateMult * 0.72;
          eq.cooldown = 1 / Math.max(0.5, stats.fireRate * rateMult);
          if (eq.ammo <= 0) {
            eq.reloading = true;
            eq.reloadProgress = 0;
          }
        }
        continue;
      }

      if (eq.cooldown > 0) continue;

      // Fire when holding mouse OR automatically whenever enemies are in range (Vampire Survivors flow!)
      const wantsToFire = isPrimary ? this.mouseDown || Boolean(nearest) : Boolean(nearest);
      if (!wantsToFire) continue;

      const aimAngle =
        isPrimary && this.mouseDown
          ? this.player.aimAngle
          : nearest
          ? Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x)
          : this.player.aimAngle;

      this.fireWeapon(eq, aimAngle, isPrimary);
    }
  }

  private fireWeapon(eq: EquippedWeaponState, aimAngle: number, isPrimary: boolean) {
    const stats = getWeaponEffectiveStats(eq.weaponId, eq.level);
    const def = stats.def;

    const totalProjectiles = Math.max(1, stats.projectileCount + this.player.bonusProjectiles);
    const spreadRad = (def.spreadDeg * Math.PI) / 180;
    const muzzleX = this.player.x + Math.cos(aimAngle) * 26;
    const muzzleY = this.player.y - 18 + Math.sin(aimAngle) * 22;

    // Realistic pressurized volumetric Flamethrower jet!
    if (def.mechanic === 'flamethrower') {
      this.vfx.spawnFlameStreamPuff(muzzleX, muzzleY, aimAngle, def.projectileSpeed * 0.85, eq.level);
    }

    // Mine launcher plants proximity mines directly
    if (def.mechanic === 'mine') {
      this.hazards.push({
        active: true,
        x: muzzleX + Math.cos(aimAngle) * 32,
        y: this.player.y + Math.sin(aimAngle) * 32,
        radius: Math.round(stats.areaRadius * this.player.areaMult),
        dps: Math.round(stats.damage * this.player.damageMult),
        life: 16,
        maxLife: 16,
        kind: 'mine',
        fromPlayer: true,
      });
    } else {
      for (let i = 0; i < totalProjectiles; i++) {
        const offset =
          totalProjectiles === 1
            ? (Math.random() - 0.5) * spreadRad * 0.5
            : -spreadRad / 2 + (spreadRad * i) / (totalProjectiles - 1) + (Math.random() - 0.5) * 0.04;
        const a = aimAngle + offset;
        const speedJitter = def.mechanic === 'shotgun' || def.mechanic === 'flamethrower' ? 0.88 + Math.random() * 0.24 : 1;

        this.projectiles.push({
          active: true,
          fromPlayer: true,
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(a) * def.projectileSpeed * speedJitter,
          vy: Math.sin(a) * def.projectileSpeed * speedJitter,
          radius:
            def.mechanic === 'flamethrower'
              ? 16
              : def.mechanic === 'saw_launcher'
              ? 13
              : def.mechanic === 'heart_cannon' || def.mechanic === 'celestial_annihilator'
              ? 11
              : def.mechanic === 'pressure_cannon' ||
                def.mechanic === 'plasma' ||
                def.mechanic === 'gravity' ||
                def.mechanic === 'apocalypse'
              ? 8
              : 4,
          damage: Math.round(stats.damage * this.player.damageMult),
          pierce: stats.pierce + this.player.bonusPierce,
          rangeLeft: def.range * this.player.rangeMult,
          areaRadius: Math.round(stats.areaRadius * this.player.areaMult),
          critChance: def.critChance + this.player.critChance,
          knockback: def.knockback,
          lifesteal: def.lifesteal + this.player.lifesteal,
          color: def.palette.vfxPrimary,
          secondaryColor: def.palette.vfxSecondary,
          mechanic: def.mechanic,
          hitIds: new Set<number>(),
          life: def.mechanic === 'flamethrower' ? 0.58 : 2.3,
        });
      }
    }

    // Dynamic Gameplay-Only Weapon VFX (Muzzle Flash, Smoke, Ejected Brass Shell, Recoil)
    if (isPrimary) {
      this.player.recoilOffset = def.mechanic === 'shotgun' || def.mechanic === 'pressure_cannon' ? 8 : 4;
      this.player.muzzleFlashTimer = 0.065;
      this.player.muzzleColor = def.palette.vfxPrimary;
      if (this.save.settings.screenShake && (def.mechanic === 'apocalypse' || def.mechanic === 'pressure_cannon')) {
        this.trauma = Math.min(0.75, this.trauma + 0.06);
      }
      soundEngine.playWeaponFire(def.mechanic);
      this.vfx.spawnMuzzleBlast(
        muzzleX,
        muzzleY,
        aimAngle,
        def.palette.vfxPrimary,
        def.palette.vfxSecondary,
        def.mechanic === 'shotgun' || def.mechanic === 'pressure_cannon' || def.mechanic === 'apocalypse' ? 1.12 : 0.82
      );

      // Gun smoke puffs
      for (let s = 0; s < 3; s++) {
        this.particles.spawn({
          x: muzzleX,
          y: muzzleY,
          z: 14,
          vx: Math.cos(aimAngle + (Math.random() - 0.5) * 0.7) * (45 + Math.random() * 60),
          vy: Math.sin(aimAngle + (Math.random() - 0.5) * 0.7) * (45 + Math.random() * 60),
          vz: 24,
          size: 5 + Math.random() * 4,
          life: 0.34,
          color: '#a8a29e',
          kind: 'smoke',
          gravity: -18,
          rot: 0,
          vrot: 0,
        });
      }

      // Ejected spinning brass shell casing!
      if (['shotgun', 'rapid_rifle', 'revolver', 'minigun', 'pressure_cannon'].includes(def.mechanic)) {
        const ejectAng = aimAngle + (this.player.facingRight ? -Math.PI * 0.65 : Math.PI * 0.65);
        this.particles.spawn({
          x: this.player.x + Math.cos(aimAngle) * 8,
          y: this.player.y - 16,
          z: 16,
          vx: Math.cos(ejectAng) * (65 + Math.random() * 45),
          vy: Math.sin(ejectAng) * (45 + Math.random() * 35),
          vz: 110 + Math.random() * 40,
          size: 3,
          life: 0.85,
          color: def.mechanic === 'shotgun' ? '#dc2626' : '#eab308',
          kind: 'shell',
          gravity: 420,
          rot: Math.random() * 6,
          vrot: 16,
        });
      }
    }

    eq.ammo -= 1;
    const rateMult = isPrimary ? this.player.fireRateMult : this.player.fireRateMult * 0.65;
    eq.cooldown = 1 / Math.max(0.25, stats.fireRate * rateMult);

    if (eq.ammo <= 0) {
      eq.reloading = true;
      eq.reloadProgress = 0;
    }
  }

  private syncHunterDrones() {
    const dronePower = this.powers.find((p) => p.powerId === 'hunter_drones');
    const desired = dronePower ? Math.min(5, dronePower.level) : 0;
    const current = this.companions.filter((c) => c.kind === 'drone');

    while (current.length < desired) {
      const unit: CompanionUnit = {
        id: this.nextEntityId++,
        kind: 'drone',
        x: this.player.x + 40,
        y: this.player.y,
        angle: (current.length / Math.max(1, desired)) * Math.PI * 2,
        life: 99999,
        maxLife: 99999,
        fireCooldown: 0.2,
        damage: 24 + (dronePower?.level ?? 1) * 10,
        animTime: 0,
        facingRight: true,
      };
      this.companions.push(unit);
      current.push(unit);
    }
    for (const d of current) {
      d.damage = Math.round((24 + (dronePower?.level ?? 1) * 12) * this.player.damageMult);
    }

    // Sync Blade Sentinel companion units
    const sentinelPower = this.powers.find((p) => p.powerId === 'blade_sentinel');
    const desiredSentinels = sentinelPower ? getBladeSentinelCount(sentinelPower.level) : 0;
    while (this.bladeSentinels.length < desiredSentinels) {
      const idx = this.bladeSentinels.length;
      this.bladeSentinels.push({
        id: this.nextEntityId++,
        x: this.player.x + Math.cos(idx * 2.1) * 72,
        y: this.player.y + Math.sin(idx * 2.1) * 52,
        vx: 0,
        vy: 0,
        angle: idx * 2.1,
        cooldown: 0.25,
        dashTimer: 0,
      });
    }
    if (this.bladeSentinels.length > desiredSentinels) {
      this.bladeSentinels.length = desiredSentinels;
    }
  }

  private updatePowersAndCompanions(dt: number) {
    for (const p of this.powers) {
      if (
        p.powerId === 'hunter_drones' ||
        p.powerId === 'spinning_saws' ||
        p.powerId === 'orbital_skulls' ||
        p.powerId === 'blade_sentinel'
      ) {
        p.cooldownRemaining = 0;
        continue;
      }
      if (p.cooldownRemaining > 0) {
        p.cooldownRemaining = Math.max(0, p.cooldownRemaining - dt);
      }
      // Auto-cast complementary survivors powers when off cooldown and enemies exist nearby
      if (p.cooldownRemaining <= 0 && this.enemies.length > 0) {
        this.activatePower(p);
      }
    }

    // 1. SERRAS GIRATÓRIAS (Spinning Razor Saws orbiting player — count scales 2 -> 8 by level!)
    const sawPower = this.powers.find((p) => p.powerId === 'spinning_saws');
    if (sawPower) {
      // Decay per-enemy slice cooldowns
      for (const [eid, cd] of this.sawHitCooldowns.entries()) {
        if (cd - dt <= 0) this.sawHitCooldowns.delete(eid);
        else this.sawHitCooldowns.set(eid, cd - dt);
      }
      const sawCount = getSpinningSawCount(sawPower.level);
      const orbitRadius = (76 + sawPower.level * 10) * Math.min(1.35, this.player.areaMult);
      const orbitSpeed = 3.2 + sawPower.level * 0.42;
      const sawDmg = Math.round((34 + (sawPower.level - 1) * 14) * this.player.damageMult);

      for (let s = 0; s < sawCount; s++) {
        const ang = this.elapsedSeconds * orbitSpeed + (s / sawCount) * Math.PI * 2;
        const sx = this.player.x + Math.cos(ang) * orbitRadius;
        const sy = this.player.y - 8 + Math.sin(ang) * (orbitRadius * 0.72);
        const hits = this.spatialHash.queryRadius(sx, sy, 26, this.queryBuf);
        for (let h = 0; h < hits.length; h++) {
          const e = hits[h];
          if (!e.alive || this.sawHitCooldowns.has(e.id)) continue;
          this.sawHitCooldowns.set(e.id, 0.24);
          const dx = e.x - this.player.x;
          const dy = e.y - this.player.y;
          const d = Math.hypot(dx, dy) || 1;
          this.damageEnemy(e, sawDmg, this.player.critChance + 0.08, 120, dx / d, dy / d, '#fb923c');
          soundEngine.playSawSlice();
          // Metallic razor sparks
          for (let sp = 0; sp < 4; sp++) {
            const sa = ang + (Math.random() - 0.5) * 1.4;
            this.particles.spawn({
              x: sx,
              y: sy,
              z: 10,
              vx: Math.cos(sa) * (130 + Math.random() * 140),
              vy: Math.sin(sa) * (110 + Math.random() * 120),
              vz: 45 + Math.random() * 60,
              size: 2.5,
              life: 0.22,
              color: sp % 2 === 0 ? '#fef08a' : '#f97316',
              kind: 'spark',
              gravity: 260,
              rot: 0,
              vrot: 0,
            });
          }
        }
      }
    }

    // 2. CRÂNIOS FLAMEJANTES (Orbiting horned skulls shooting homing hellfire bolts!)
    const skullPower = this.powers.find((p) => p.powerId === 'orbital_skulls');
    if (skullPower) {
      const skullCount = getOrbitalSkullCount(skullPower.level);
      while (this.orbitalSkullCooldowns.length < skullCount) {
        this.orbitalSkullCooldowns.push(0.2 + this.orbitalSkullCooldowns.length * 0.18);
      }
      const skullDmg = Math.round((36 + (skullPower.level - 1) * 14) * this.player.damageMult);
      for (let k = 0; k < skullCount; k++) {
        this.orbitalSkullCooldowns[k] = Math.max(0, this.orbitalSkullCooldowns[k] - dt);
        if (this.orbitalSkullCooldowns[k] <= 0) {
          const ang = -this.elapsedSeconds * 1.9 + (k / skullCount) * Math.PI * 2;
          const kx = this.player.x + Math.cos(ang) * 96;
          const ky = this.player.y - 26 + Math.sin(ang) * 66;
          const target = this.findNearestEnemy(kx, ky, 460);
          if (target) {
            const aim = Math.atan2(target.y - ky, target.x - kx);
            this.projectiles.push({
              active: true,
              fromPlayer: true,
              x: kx,
              y: ky,
              vx: Math.cos(aim) * 640,
              vy: Math.sin(aim) * 640,
              radius: 6,
              damage: skullDmg,
              pierce: 1 + Math.floor(skullPower.level / 3),
              rangeLeft: 520,
              areaRadius: 48,
              critChance: this.player.critChance,
              knockback: 80,
              lifesteal: 0,
              color: '#f97316',
              secondaryColor: '#fef08a',
              mechanic: 'bone_launcher',
              hitIds: new Set<number>(),
              life: 1.5,
            });
            this.orbitalSkullCooldowns[k] = Math.max(0.42, 0.95 - skullPower.level * 0.1);
          }
        }
      }
    }

    // 3. ANJO DE FERRO (Autonomous Steampunk Winged Blades slashing nearest targets!)
    const sentinelPower = this.powers.find((p) => p.powerId === 'blade_sentinel');
    if (sentinelPower && this.bladeSentinels.length > 0) {
      const sentDmg = Math.round((56 + (sentinelPower.level - 1) * 18) * this.player.damageMult);
      for (let i = 0; i < this.bladeSentinels.length; i++) {
        const s = this.bladeSentinels[i];
        s.cooldown = Math.max(0, s.cooldown - dt);
        s.dashTimer = Math.max(0, s.dashTimer - dt);
        const target = this.findNearestEnemy(s.x, s.y, 380) ?? this.findNearestEnemy(this.player.x, this.player.y, 440);
        if (target) {
          const dx = target.x - s.x;
          const dy = target.y - 10 - s.y;
          const d = Math.hypot(dx, dy) || 1;
          const spd = s.dashTimer > 0 ? 520 : 340;
          s.vx += ((dx / d) * spd - s.vx) * Math.min(1, dt * 8);
          s.vy += ((dy / d) * spd - s.vy) * Math.min(1, dt * 8);
          s.angle = Math.atan2(s.vy, s.vx);
          if (d < target.radius + 26 && s.cooldown <= 0) {
            this.damageEnemy(target, sentDmg, this.player.critChance + 0.15, 130, dx / d, dy / d, '#fbbf24');
            soundEngine.playSawSlice();
            s.cooldown = Math.max(0.32, 0.64 - sentinelPower.level * 0.06);
            s.dashTimer = 0.16;
          }
        } else {
          const idleAng = this.elapsedSeconds * 1.6 + (i / this.bladeSentinels.length) * Math.PI * 2;
          const tx = this.player.x + Math.cos(idleAng) * 110;
          const ty = this.player.y - 18 + Math.sin(idleAng) * 74;
          s.vx += ((tx - s.x) * 4 - s.vx) * Math.min(1, dt * 6);
          s.vy += ((ty - s.y) * 4 - s.vy) * Math.min(1, dt * 6);
          s.angle = Math.atan2(s.vy, s.vx);
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
    }

    // Update Drones, Auto-Turrets & Mechanical Hound Summons
    let droneIdx = 0;
    const totalDrones = this.companions.filter((c) => c.kind === 'drone').length;

    for (let i = this.companions.length - 1; i >= 0; i--) {
      const c = this.companions[i];
      c.animTime += dt * 8;
      if (c.kind !== 'drone') {
        c.life -= dt;
        if (c.life <= 0) {
          this.companions.splice(i, 1);
          continue;
        }
      }

      if (c.kind === 'drone') {
        const orbitAngle = this.elapsedSeconds * 2.1 + (droneIdx / Math.max(1, totalDrones)) * Math.PI * 2;
        droneIdx++;
        const tx = this.player.x + Math.cos(orbitAngle) * 56;
        const ty = this.player.y - 24 + Math.sin(orbitAngle) * 38;
        c.x += (tx - c.x) * Math.min(1, dt * 8);
        c.y += (ty - c.y) * Math.min(1, dt * 8);
        c.fireCooldown -= dt;
        if (c.fireCooldown <= 0) {
          const target = this.findNearestEnemy(c.x, c.y, 380);
          if (target) {
            const ang = Math.atan2(target.y - c.y, target.x - c.x);
            this.projectiles.push({
              active: true,
              fromPlayer: true,
              x: c.x,
              y: c.y,
              vx: Math.cos(ang) * 760,
              vy: Math.sin(ang) * 760,
              radius: 4,
              damage: c.damage,
              pierce: 1,
              rangeLeft: 420,
              areaRadius: 0,
              critChance: this.player.critChance,
              knockback: 50,
              lifesteal: 0,
              color: '#38bdf8',
              secondaryColor: '#e0f2fe',
              mechanic: 'rapid_rifle',
              hitIds: new Set<number>(),
              life: 1.2,
            });
            c.fireCooldown = 0.62;
          }
        }
      } else if (c.kind === 'turret') {
        c.fireCooldown -= dt;
        if (c.fireCooldown <= 0) {
          const target = this.findNearestEnemy(c.x, c.y, 360);
          if (target) {
            const ang = Math.atan2(target.y - c.y, target.x - c.x);
            this.projectiles.push({
              active: true,
              fromPlayer: true,
              x: c.x,
              y: c.y - 12,
              vx: Math.cos(ang) * 840,
              vy: Math.sin(ang) * 840,
              radius: 4,
              damage: c.damage,
              pierce: 2,
              rangeLeft: 400,
              areaRadius: 0,
              critChance: this.player.critChance,
              knockback: 75,
              lifesteal: 0,
              color: '#fbbf24',
              secondaryColor: '#fef08a',
              mechanic: 'minigun',
              hitIds: new Set<number>(),
              life: 1.0,
            });
            c.fireCooldown = 0.28;
          }
        }
      } else if (c.kind === 'hound') {
        const target = this.findNearestEnemy(c.x, c.y, 520);
        if (target) {
          const dx = target.x - c.x;
          const dy = target.y - c.y;
          const d = Math.hypot(dx, dy) || 1;
          c.x += (dx / d) * 265 * dt;
          c.y += (dy / d) * 265 * dt;
          c.facingRight = dx >= 0;
          c.fireCooldown -= dt;
          if (d < target.radius + 18 && c.fireCooldown <= 0) {
            this.damageEnemy(target, c.damage, this.player.critChance, 120, dx / d, dy / d, '#84cc16');
            c.fireCooldown = 0.45;
          }
        }
      }
    }
  }

  private activatePower(p: EquippedPowerState) {
    const def = getPowerById(p.powerId);
    const scale = 1 + (p.level - 1) * 0.32;
    const dmg = Math.round(def.baseDamage * scale * this.player.damageMult);
    const radius = Math.round(def.radius * (1 + (p.level - 1) * 0.12) * this.player.areaMult);

    p.maxCooldown = getPowerCooldown(p.powerId, p.level);
    p.cooldownRemaining = p.maxCooldown;
    this.player.powerAnimTimer = 0.22;

    switch (p.powerId) {
      case 'fire_nova': {
        soundEngine.playExplosion();
        if (this.save.settings.screenShake) this.trauma = Math.min(0.75, this.trauma + 0.14);
        this.decals.spawn(this.player.x, this.player.y, radius * 0.52, '#18100f', 'scorch', 12);
        this.vfx.spawnGroundStrike(this.player.x, this.player.y, radius * 0.92, '#ea580c', '#fde047', false);
        const hits = this.spatialHash.queryRadius(this.player.x, this.player.y, radius, this.queryBuf);
        for (const e of hits) {
          const dx = e.x - this.player.x;
          const dy = e.y - this.player.y;
          const d = Math.hypot(dx, dy) || 1;
          e.burnTimer = 3.5;
          e.burnDps = Math.round(dmg * 0.25);
          this.damageEnemy(e, dmg, this.player.critChance, 220, dx / d, dy / d, '#fb923c');
        }
        break;
      }
      case 'electric_aura': {
        const hits = this.spatialHash.queryRadius(this.player.x, this.player.y, radius, this.queryBuf);
        const maxTargets = 4 + p.level * 2;
        for (let i = 0; i < Math.min(maxTargets, hits.length); i++) {
          const e = hits[i];
          this.vfx.spawnDarkCoreLightning(
            this.player.x,
            this.player.y - 22,
            e.x,
            e.y - 16,
            '#082f49',
            '#e0f2fe',
            '#38bdf8',
            7.5,
            0.22
          );
          this.vfx.spawnMuzzleBlast(e.x, e.y - 14, Math.random() * Math.PI * 2, '#38bdf8', '#e0f2fe', 0.65);
          this.damageEnemy(e, dmg, this.player.critChance + 0.1, 70, 0, 0, '#38bdf8');
        }
        if (hits.length > 0) soundEngine.playWeaponFire('electric');
        break;
      }
      case 'meteor_rain': {
        soundEngine.playExplosion();
        const meteors = 2 + p.level;
        for (let m = 0; m < meteors; m++) {
          const target = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          const tx = target ? target.x + (Math.random() - 0.5) * 40 : this.player.x + (Math.random() - 0.5) * 320;
          const ty = target ? target.y + (Math.random() - 0.5) * 40 : this.player.y + (Math.random() - 0.5) * 260;
          this.triggerExplosion(tx, ty, radius, dmg, '#ea580c', '#fde047');
        }
        break;
      }
      case 'blood_burst': {
        soundEngine.playExplosion();
        if (this.save.settings.screenShake) this.trauma = Math.min(0.75, this.trauma + 0.14);
        this.vfx.spawnGroundStrike(this.player.x, this.player.y, radius * 0.85, '#dc2626', '#fca5a5', false);
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          const spd = radius * 1.2;
          this.particles.spawn({
            x: this.player.x,
            y: this.player.y,
            z: 10,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.72,
            vz: 40 + Math.random() * 55,
            size: 3.5 + Math.random() * 3,
            life: 0.34,
            color: k % 2 === 0 ? '#ef4444' : '#991b1b',
            kind: 'blood',
            gravity: 240,
            rot: 0,
            vrot: 0,
          });
        }
        const hits = this.spatialHash.queryRadius(this.player.x, this.player.y, radius, this.queryBuf);
        let healed = 0;
        for (const e of hits) {
          this.damageEnemy(e, dmg, this.player.critChance, 150, 0, 0, '#ef4444');
          healed += 2;
        }
        if (healed > 0) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.min(28, healed));
        }
        break;
      }
      case 'mech_shield': {
        this.player.shield = Math.min(this.player.maxHp * 0.65, this.player.shield + 40 + p.level * 18);
        soundEngine.playDodgeSteam();
        this.particles.spawn({
          x: this.player.x,
          y: this.player.y,
          z: 10,
          vx: 0,
          vy: 0,
          vz: 0,
          size: radius,
          life: 0.35,
          color: '#eab308',
          kind: 'ring',
          gravity: 0,
          rot: 0,
          vrot: 0,
        });
        break;
      }
      case 'auto_turret': {
        soundEngine.playShotgunPump();
        this.companions.push({
          id: this.nextEntityId++,
          kind: 'turret',
          x: this.player.x + (Math.random() - 0.5) * 48,
          y: this.player.y + (Math.random() - 0.5) * 48,
          angle: 0,
          life: 14 + p.level * 2,
          maxLife: 14 + p.level * 2,
          fireCooldown: 0.2,
          damage: dmg,
          animTime: 0,
          facingRight: true,
        });
        break;
      }
      case 'land_mines': {
        for (let m = 0; m < 2 + Math.floor(p.level / 2); m++) {
          const a = (m / 3) * Math.PI * 2 + Math.random();
          this.hazards.push({
            active: true,
            x: this.player.x + Math.cos(a) * 58,
            y: this.player.y + Math.sin(a) * 58,
            radius,
            dps: dmg,
            life: 18,
            maxLife: 18,
            kind: 'mine',
            fromPlayer: true,
          });
        }
        break;
      }
      case 'gravity_field': {
        const target = this.findNearestEnemy(this.player.x, this.player.y, 380);
        this.hazards.push({
          active: true,
          x: target ? target.x : this.player.x + Math.cos(this.player.aimAngle) * 140,
          y: target ? target.y : this.player.y + Math.sin(this.player.aimAngle) * 140,
          radius,
          dps: Math.round(dmg * 0.65),
          life: 4.5,
          maxLife: 4.5,
          kind: 'gravity',
          fromPlayer: true,
        });
        soundEngine.playWeaponFire('gravity');
        break;
      }
      case 'mech_summon': {
        soundEngine.playShotgunPump();
        const hounds = 1 + Math.floor(p.level / 2);
        for (let h = 0; h < hounds; h++) {
          this.companions.push({
            id: this.nextEntityId++,
            kind: 'hound',
            x: this.player.x + (Math.random() - 0.5) * 50,
            y: this.player.y + (Math.random() - 0.5) * 50,
            angle: 0,
            life: 16,
            maxLife: 16,
            fireCooldown: 0.2,
            damage: dmg,
            animTime: 0,
            facingRight: true,
          });
        }
        break;
      }
    }
  }

  private updateMapChests(dt: number) {
    const activeSealed = this.mapChests.filter((c) => !c.opened).length;
    if (activeSealed < 3) {
      this.worldChestTimer -= dt;
      if (this.worldChestTimer <= 0) {
        this.worldChestTimer = 42;
        const tier = this.wave >= 4 && Math.random() < 0.42 ? 'legendary' : 'demonic';
        this.spawnMapChest(tier);
      }
    }

    for (let i = 0; i < this.mapChests.length; i++) {
      const ch = this.mapChests[i];
      if (ch.spawnAnim < 1) {
        ch.spawnAnim = Math.min(1, ch.spawnAnim + dt * 2.4);
      }
      if (!ch.opened) {
        const d = Math.hypot(this.player.x - ch.x, this.player.y - ch.y);
        if (d < 44) {
          this.openDynamicMapChest(ch);
        }
      }
    }
  }

  private findOpenSpawnSpot(minDist: number, maxDist: number): { x: number; y: number } {
    for (let attempt = 0; attempt < 18; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const tx = this.player.x + Math.cos(ang) * dist;
      const ty = this.player.y + Math.sin(ang) * dist * 0.82;
      const nearby = this.world.getNearbyProps(tx, ty);
      let blocked = false;
      for (let i = 0; i < nearby.length; i++) {
        const p = nearby[i];
        if (p.destroyed || p.kind === 'destructible') continue;
        if (Math.hypot(tx - p.x, ty - p.y) < p.radius + 54) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x: tx, y: ty };
    }
    return { x: this.player.x + minDist, y: this.player.y - 40 };
  }

  private spawnMapChest(tier: 'demonic' | 'legendary', atX?: number, atY?: number) {
    const spot = typeof atX === 'number' && typeof atY === 'number' ? { x: atX, y: atY } : this.findOpenSpawnSpot(260, 490);
    this.mapChests.push({
      id: this.nextEntityId++,
      x: spot.x,
      y: spot.y,
      tier,
      opened: false,
      spawnAnim: 0,
      hp: 65,
    });
    soundEngine.playChestBeacon();
    this.vfx.spawnGroundStrike(
      spot.x,
      spot.y,
      68,
      tier === 'legendary' ? '#fbbf24' : '#dc2626',
      '#fef08a',
      false
    );
  }

  private openDynamicMapChest(ch: DynamicMapChest) {
    if (ch.opened) return;
    ch.opened = true;
    soundEngine.playLevelUp();
    this.vfx.spawnChestBurst(ch.x, ch.y, ch.tier === 'legendary');
    if (this.save.settings.screenShake) {
      this.trauma = Math.min(0.55, this.trauma + 0.16);
    }
    const orbCount = ch.tier === 'legendary' ? 6 : 4;
    for (let i = 0; i < orbCount; i++) {
      const ang = (i / orbCount) * Math.PI * 2 + 0.35;
      this.xpOrbs.push({
        active: true,
        x: ch.x + Math.cos(ang) * 34,
        y: ch.y + Math.sin(ang) * 24,
        value: ch.tier === 'legendary' ? 42 : 26,
        kind: i === 0 ? 'heart' : 'xp',
        bobPhase: i,
        isDoubleXp: i > 0,
        rarityTier: ch.tier === 'legendary' ? 'legendary' : 'mystic',
      });
    }
    this.pendingChestTier = ch.tier;
    this.pendingChestRewardTimer = 0.34;
  }

  private updateWavesAndSpawning(dt: number) {
    const comp = computeWaveComposition(this.wave, this.difficulty.id);

    // Every wave spawns its unique Profane Boss after exactly 1 minute (60s) with a dramatic cutscene!
    if (!this.bossSpawnedThisWave && this.waveTimer >= WAVE_BOSS_TRIGGER_SEC) {
      this.bossSpawnedThisWave = true;
      this.spawnBossForWave(this.wave);
      return;
    }

    // Periodic flying ambushes with foreground vulto silhouette pass!
    if (comp.allowFlying) {
      this.flyingAmbushTimer -= dt;
      if (this.flyingAmbushTimer <= 0) {
        this.flyingAmbushTimer = 19 + Math.random() * 8;
        this.triggerFlyingAmbush(4 + Math.min(8, this.wave));
      }
    }

    // Regular ground wave spawns (slightly throttled while fighting the wave boss)
    const activeBoss = this.enemies.some((e) => e.isBoss && e.alive);
    const effectiveCap = activeBoss ? Math.min(comp.targetEnemyCap, 48) : comp.targetEnemyCap;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < effectiveCap) {
      this.spawnTimer = activeBoss ? comp.spawnIntervalSec * 1.45 : comp.spawnIntervalSec;
      const batch = Math.min(4, Math.max(1, Math.floor(1 + this.wave * 0.35 * this.difficulty.enemyCountMult)));
      for (let b = 0; b < batch; b++) {
        if (this.enemies.length >= effectiveCap) break;
        const roll = Math.random();
        let cat: 'small' | 'medium' | 'large' = 'small';
        if (roll < comp.largeShare) cat = 'large';
        else if (roll < comp.largeShare + comp.mediumShare) cat = 'medium';

        const def = pickCreatureForWave(this.biome.id, this.wave, cat, Math.random);
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.max(this.viewW, this.viewH) * 0.56 + 60 + Math.random() * 140;
        this.spawnEnemyAt(def, this.player.x + Math.cos(ang) * dist, this.player.y + Math.sin(ang) * dist, false);
      }
    }
  }

  private updateFlyingVultos(dt: number) {
    for (let i = this.flyingVultos.length - 1; i >= 0; i--) {
      const v = this.flyingVultos[i];
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.wingPhase += dt * 26;
      v.life -= dt;
      if (v.life <= 0) {
        this.flyingVultos.splice(i, 1);
      }
    }

    // Spawn the flying creatures right after the fast vulto silhouettes cross the screen!
    for (let i = this.pendingFlyingSquads.length - 1; i >= 0; i--) {
      const squad = this.pendingFlyingSquads[i];
      squad.timer -= dt;
      if (squad.timer <= 0) {
        for (let k = 0; k < squad.count; k++) {
          const def = pickCreatureForWave(this.biome.id, this.wave, 'flying', Math.random);
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.max(this.viewW, this.viewH) * 0.48 + 40;
          const enemy = this.spawnEnemyAt(
            def,
            this.player.x + Math.cos(ang) * dist,
            this.player.y + Math.sin(ang) * dist,
            false
          );
          enemy.altitude = 92; // dives down into active combat altitude
        }
        this.pendingFlyingSquads.splice(i, 1);
      }
    }
  }

  private spawnBossForWave(wave: number) {
    const bossDef = getBossForWave(wave);
    const def = pickCreatureForWave(this.biome.id, wave, bossDef.isFlying ? 'flying' : 'large', Math.random);
    const spot = this.findOpenSpawnSpot(310, 420);
    const boss = this.spawnEnemyAt(def, spot.x, spot.y, true, bossDef);
    boss.bossName = bossDef.name;
    boss.bossTitle = `${bossDef.epithet} · Onda ${wave}`;
    boss.bossDef = bossDef;
    boss.altitude = bossDef.isFlying ? 240 : 180; // Dramatic aerial descent or heavy drop-slam during cutscene!
    boss.radius = bossDef.radius;
    boss.facingRight = boss.x < this.player.x;

    // Start 3.0s Cinematic Boss Entrance Cutscene!
    this.bossCutsceneBossId = boss.id;
    this.bossCutsceneTimer = 0;
    this.bossCutsceneSlamDone = false;
    this.bossCutsceneInfo = {
      bossName: bossDef.name,
      bossTitle: bossDef.title,
      epithet: bossDef.epithet,
      quote: bossDef.cutsceneQuote,
      wave,
      accentColor: bossDef.cutsceneColor,
      archetype: bossDef.archetype,
      progress: 0,
    };
    this.phase = 'boss_cutscene';
    this.keys.clear();
    this.mouseDown = false;
    document.body.dataset.state = 'boss_cutscene';
    soundEngine.playBossEntranceRoar(bossDef.isFlying);
    this.emitHud(true);
  }

  private updateBossCutscene(dt: number) {
    this.bossCutsceneTimer += dt;
    const progress = Math.min(1, this.bossCutsceneTimer / this.bossCutsceneDuration);
    const boss = this.enemies.find((e) => e.id === this.bossCutsceneBossId && e.alive);

    if (boss && boss.bossDef) {
      boss.animTime += dt * (boss.bossDef.isFlying ? 1.15 : 4.2);
      boss.bossOrbAngle += dt * 2.8;
      // Smoothly pan camera & zoom directly onto the arriving Boss
      const camLerp = 1 - Math.exp(-5.5 * dt);
      this.camX += (boss.x - this.camX) * camLerp;
      this.camY += (boss.y - 26 - this.camY) * camLerp;
      this.camZoom += (Math.max(1.22, this.userZoom * 1.28) - this.camZoom) * camLerp;

      if (boss.bossDef.isFlying) {
        // Sinister dragon swoops smoothly down into combat altitude while beating wings!
        const descend = Math.min(1, progress / 0.62);
        const eased = 1 - Math.pow(1 - descend, 3);
        boss.altitude = 240 - (240 - 46) * eased;
        if (!this.bossCutsceneSlamDone && progress >= 0.42) {
          this.bossCutsceneSlamDone = true;
          this.vfx.spawnGroundStrike(boss.x, boss.y, 145, boss.bossDef.cutsceneColor, '#fde047', true);
          this.trauma = Math.min(0.6, this.trauma + 0.28);
        }
      } else {
        // Heavy Profane Titan / Bloated Glutton drops into the arena with a 3D crater impact!
        const drop = Math.min(1, progress / 0.34);
        boss.altitude = Math.max(0, 180 * (1 - drop * drop));
        if (!this.bossCutsceneSlamDone && drop >= 1) {
          this.bossCutsceneSlamDone = true;
          this.decals.spawn(boss.x, boss.y, 64, '#180f12', 'crater', 45);
          this.vfx.spawnGroundStrike(boss.x, boss.y, 158, boss.bossDef.cutsceneColor, '#fef08a', true);
          soundEngine.playCinematicDropSlam();
          this.trauma = Math.min(0.65, this.trauma + 0.34);
        }
      }
    }

    if (this.bossCutsceneInfo) {
      this.bossCutsceneInfo = { ...this.bossCutsceneInfo, progress };
    }

    if (this.bossCutsceneTimer >= this.bossCutsceneDuration || !boss) {
      this.skipBossCutscene();
    }
  }

  private spawnEnemyAt(
    def: CreatureDefinition,
    x: number,
    y: number,
    isBoss: boolean,
    bossDef?: WaveBossDefinition
  ): EnemyActor {
    const comp = computeWaveComposition(this.wave, this.difficulty.id);
    const rarityTier: CreatureRarityTier = isBoss
      ? 'normal'
      : rollCreatureRarityTier(this.wave, this.difficulty.id, Math.random());
    const tierCfg = getCreatureTierConfig(rarityTier);

    const maxHp =
      isBoss && bossDef
        ? Math.round(def.hp * comp.hpScale * bossDef.hpMult)
        : Math.round(def.hp * comp.hpScale * tierCfg.hpMult);
    const damage =
      isBoss && bossDef
        ? Math.round(def.damage * comp.damageScale * bossDef.damageMult)
        : Math.round(def.damage * comp.damageScale * tierCfg.damageMult);
    const speed =
      isBoss && bossDef
        ? Math.round(def.speed * comp.speedScale * bossDef.speedMult)
        : Math.round(def.speed * comp.speedScale * tierCfg.speedMult);

    const enemy: EnemyActor = {
      id: this.nextEntityId++,
      def,
      x,
      y,
      radius: isBoss && bossDef ? bossDef.radius : Math.round(def.radius * tierCfg.scaleMult),
      alive: true,
      hp: maxHp,
      maxHp,
      damage,
      speed,
      vx: 0,
      vy: 0,
      altitude: isBoss && bossDef ? (bossDef.isFlying ? 46 : 0) : def.category === 'flying' ? 32 : 0,
      facingRight: x < this.player.x,
      anim: 'walk',
      animTime: Math.random() * 10,
      hitFlash: 0,
      attackCooldown: isBoss ? 1.4 : 0.6 + Math.random() * 0.8,
      telegraphTimer: 0,
      telegraphType: 'none',
      chargeDirX: 0,
      chargeDirY: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      deathTimer: 0,
      deathAngle: 0,
      deathSpin: 0,
      deathVx: 0,
      deathVy: 0,
      isBoss,
      bossPhase: 1,
      rarityTier,
      bossDef,
      bossOrbAngle: Math.random() * Math.PI * 2,
      bossAttackIndex: 0,
    };
    this.enemies.push(enemy);
    if (!this.discoveredInRun.has(def.id)) {
      this.discoveredInRun.add(def.id);
      this.callbacks.onCreatureDiscovered(def.id);
    }
    return enemy;
  }

  private updateEnemies(dt: number) {
    this.spatialHash.clear();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.alive) this.spatialHash.insert(e);
    }

    let attackTokens = 4; // crowd attack token pool so huge waves remain fair & readable

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      // Death knockback slide & topple collapse
      if (!e.alive) {
        e.deathTimer -= dt;
        e.x += e.deathVx * dt;
        e.y += e.deathVy * dt;
        e.deathVx *= 0.88;
        e.deathVy *= 0.88;
        e.deathAngle += e.deathSpin * dt;
        if (e.deathTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      // Distance Culling / Despawn far stragglers (never despawn bosses)
      if (!e.isBoss && dist > 1500) {
        this.enemies.splice(i, 1);
        continue;
      }

      // LOD: distant off-screen enemies use simplified movement & skip full animation ticks
      const isOffscreen = Math.abs(e.x - this.camX) > this.viewW * 0.62 || Math.abs(e.y - this.camY) > this.viewH * 0.62;
      if (isOffscreen && !e.isBoss) {
        e.x += (dx / dist) * e.speed * 0.85 * dt;
        e.y += (dy / dist) * e.speed * 0.85 * dt;
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      // Flying descent toward cruise altitude
      if (e.def.category === 'flying' && e.altitude > 26) {
        e.altitude = Math.max(26, e.altitude - dt * 115);
      }

      // Burn DoT
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        if (this.frameCount % 20 === 0) {
          this.damageEnemy(e, Math.max(2, Math.round(e.burnDps * 0.33)), 0, 0, 0, 0, '#fb923c');
          if (!e.alive) continue;
        }
      }

      const speedMult = e.slowTimer > 0 ? 0.45 : 1;
      const dirX = dx / dist;
      const dirY = dy / dist;
      e.facingRight = dx >= 0;

      // Boss phase escalation at 50% HP + orbiting hellfire spheres spin
      if (e.isBoss) {
        e.bossOrbAngle += dt * (e.bossPhase === 2 ? 3.2 : 2.15);
        if (e.bossDef?.isFlying) {
          e.altitude = 46 + Math.sin(this.elapsedSeconds * 3.2 + e.id) * 6;
        }
        if (e.bossPhase === 1 && e.hp < e.maxHp * 0.5) {
          e.bossPhase = 2;
          e.speed = Math.round(e.speed * 1.24);
          soundEngine.playBossEntranceRoar(Boolean(e.bossDef?.isFlying));
          this.triggerExplosion(e.x, e.y, 140, 0, e.bossDef?.cutsceneColor ?? '#dc2626', '#fbbf24');
        }
      }

      // Telegraph windup resolution
      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        e.anim = 'attack';
        e.animTime += dt * (e.bossDef?.isFlying ? 1.4 : 9);
        if (e.telegraphTimer <= 0) {
          if (e.isBoss && e.bossDef && e.bossActiveAttack) {
            this.executeBossAttack(e, e.bossActiveAttack, dx, dy, dist);
            e.bossActiveAttack = undefined;
          } else if (e.telegraphType === 'charge' || e.telegraphType === 'swoop') {
            e.vx = e.chargeDirX * e.speed * 2.9;
            e.vy = e.chargeDirY * e.speed * 2.9;
          } else if (e.telegraphType === 'shoot') {
            const bolts = e.isBoss ? 5 : 1;
            const baseAng = Math.atan2(dy, dx);
            for (let b = 0; b < bolts; b++) {
              const ang = baseAng + (b - (bolts - 1) / 2) * 0.24;
              this.projectiles.push({
                active: true,
                fromPlayer: false,
                x: e.x,
                y: e.y - 12 - e.altitude,
                vx: Math.cos(ang) * 320,
                vy: Math.sin(ang) * 320,
                radius: e.isBoss ? 7 : 5,
                damage: e.damage,
                pierce: 1,
                rangeLeft: 560,
                areaRadius: 0,
                critChance: 0,
                knockback: 40,
                lifesteal: 0,
                color: e.def.palette.eye,
                secondaryColor: '#fef2f2',
                mechanic: 'enemy_bolt',
                hitIds: new Set<number>(),
                life: 2.4,
              });
            }
          } else if (e.telegraphType === 'slam') {
            const slamRad = e.isBoss ? 125 : 85;
            this.vfx.spawnGroundStrike(e.x, e.y, slamRad, '#dc2626', '#fbbf24', e.isBoss);
            if (dist < slamRad + this.player.radius) {
              this.hurtPlayer(Math.round(e.damage * 1.25));
            }
          }
          e.telegraphType = 'none';
          e.attackCooldown = (e.isBoss ? (e.bossPhase === 2 ? 1.55 : 2.1) : 2.8) / this.difficulty.attackRateMult;
        }
      } else {
        // Distinct AI Movement & Attack Policies
        let desiredVx = dirX * e.speed * speedMult;
        let desiredVy = dirY * e.speed * speedMult;

        if (e.isBoss && e.bossDef) {
          // Flying Dragons circle menacingly at mid-range; Ground Titans stalk directly
          if (e.bossDef.isFlying && dist < 240) {
            const strafe = (e.bossAttackIndex % 2 === 0 ? 1 : -1) * 0.85;
            desiredVx = (dirX * 0.25 - dirY * strafe) * e.speed * speedMult;
            desiredVy = (dirY * 0.25 + dirX * strafe) * e.speed * speedMult;
          }
          if (e.attackCooldown <= 0 && dist < 520) {
            const attacks = e.bossDef.attacks;
            const chosen = attacks[e.bossAttackIndex % attacks.length];
            e.bossAttackIndex++;
            e.bossActiveAttack = chosen;
            if (chosen === 'belly_slam' || chosen === 'devour_pull' || chosen === 'void_singularity') {
              e.telegraphType = 'slam';
              e.telegraphTimer = 0.68;
            } else if (chosen === 'dragon_dive_bomb' || chosen === 'shadow_blink') {
              e.telegraphType = 'swoop';
              e.telegraphTimer = 0.56;
              e.chargeDirX = dirX;
              e.chargeDirY = dirY;
            } else {
              e.telegraphType = 'shoot';
              e.telegraphTimer = 0.55;
            }
          }
        } else if (e.def.ai === 'flanker') {
          const perp = (e.id % 2 === 0 ? 1 : -1) * 0.62;
          desiredVx = (dirX - dirY * perp) * e.speed * speedMult;
          desiredVy = (dirY + dirX * perp) * e.speed * speedMult;
        } else if (e.def.ai === 'ranged' || e.def.ai === 'toxic_spitter') {
          if (dist < 220) {
            desiredVx = -dirX * e.speed * 0.65 * speedMult;
            desiredVy = -dirY * e.speed * 0.65 * speedMult;
          } else if (dist < 350) {
            desiredVx *= 0.25;
            desiredVy *= 0.25;
          }
          if (dist < 420 && e.attackCooldown <= 0 && attackTokens > 0) {
            attackTokens--;
            e.telegraphType = 'shoot';
            e.telegraphTimer = 0.52;
          }
        } else if (e.def.ai === 'charger' || e.def.ai === 'swooper') {
          if (dist < 250 && dist > 65 && e.attackCooldown <= 0 && attackTokens > 0) {
            attackTokens--;
            e.telegraphType = e.def.ai === 'swooper' ? 'swoop' : 'charge';
            e.telegraphTimer = 0.45;
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
          }
        } else if (e.def.ai === 'juggernaut') {
          if (dist < 95 && e.attackCooldown <= 0 && attackTokens > 0) {
            attackTokens--;
            e.telegraphType = 'slam';
            e.telegraphTimer = 0.62;
          }
        } else if (e.def.ai === 'summoner') {
          desiredVx *= 0.65;
          desiredVy *= 0.65;
          if (e.attackCooldown <= 0 && this.enemies.length < 180) {
            e.attackCooldown = 6.5;
            for (let s = 0; s < 2; s++) {
              const minion = pickCreatureForWave(this.biome.id, this.wave, 'small', Math.random);
              this.spawnEnemyAt(minion, e.x + (Math.random() - 0.5) * 48, e.y + (Math.random() - 0.5) * 48, false);
            }
          }
        }

        // Smooth velocity blend (preserves knockback & lunge momentum)
        const blend = Math.min(1, dt * 6);
        e.vx += (desiredVx - e.vx) * blend;
        e.vy += (desiredVy - e.vy) * blend;
        e.x += e.vx * dt;
        e.y += e.vy * dt;

        e.anim = e.hitFlash > 0 ? 'hurt' : Math.hypot(e.vx, e.vy) > e.speed * 1.15 ? 'run' : 'walk';
        e.animTime += dt * (6 + e.speed * 0.03);
      }

      // Soft separation between nearby enemies (spatial hash accelerated)
      const neighbors = this.spatialHash.queryRadius(e.x, e.y, e.radius * 1.1, this.queryBuf);
      for (let n = 0; n < Math.min(5, neighbors.length); n++) {
        const other = neighbors[n];
        if (other.id === e.id) continue;
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const sd2 = sdx * sdx + sdy * sdy;
        const minR = (e.radius + other.radius) * 0.72;
        if (sd2 < minR * minR && sd2 > 0.01) {
          const sd = Math.sqrt(sd2);
          const push = (minR - sd) * 0.35;
          e.x += (sdx / sd) * push;
          e.y += (sdy / sd) * push;
        }
      }

      // Enemy puddle water splashes when creatures wade through puddles!
      if (e.def.category !== 'flying' && (this.frameCount + e.id) % 12 === 0 && Math.hypot(e.vx, e.vy) > 25) {
        const ePuddles = this.world.getNearbyPuddles(e.x, e.y);
        for (let pi = 0; pi < ePuddles.length; pi++) {
          if (this.isPointNearPuddle(e.x, e.y + 2, ePuddles[pi], 6)) {
            const col = ePuddles[pi].isLava ? '#fb923c' : this.biome.waterReflectTint;
            this.vfx.spawnWaterSplash(e.x, e.y + 2, col, 3, 0.72);
            if (this.waterRipples.length < 48) {
              this.waterRipples.push({
                x: e.x,
                y: e.y + 2,
                radius: 4,
                maxRadius: 18,
                life: 0.42,
                maxLife: 0.42,
                color: col,
              });
            }
            break;
          }
        }
      }

      // Contact damage to player
      if (dist < e.radius + this.player.radius && this.player.invulnTimer <= 0) {
        this.hurtPlayer(e.damage);
      }
    }
  }

  private executeBossAttack(e: EnemyActor, attack: BossAttackKind, dx: number, dy: number, dist: number) {
    const baseAng = Math.atan2(dy, dx);
    const col = e.bossDef?.cutsceneColor ?? '#dc2626';
    const spawnBossBolt = (ang: number, spd: number, rad: number, color: string, secondary = '#fef08a') => {
      this.projectiles.push({
        active: true,
        fromPlayer: false,
        x: e.x,
        y: e.y - 16 - e.altitude,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: rad,
        damage: e.damage,
        pierce: 1,
        rangeLeft: 660,
        areaRadius: 0,
        critChance: 0,
        knockback: 55,
        lifesteal: 0,
        color,
        secondaryColor: secondary,
        mechanic: 'enemy_bolt',
        hitIds: new Set<number>(),
        life: 2.8,
      });
    };

    switch (attack) {
      case 'belly_slam': {
        const rad = e.bossPhase === 2 ? 168 : 140;
        this.decals.spawn(e.x, e.y, rad * 0.48, '#1a1110', 'crater', 20);
        this.vfx.spawnGroundStrike(e.x, e.y, rad, col, '#bef264', true);
        soundEngine.playExplosion();
        if (dist < rad + this.player.radius) this.hurtPlayer(Math.round(e.damage * 1.35));
        const ringCount = e.bossPhase === 2 ? 10 : 7;
        for (let k = 0; k < ringCount; k++) {
          spawnBossBolt((k / ringCount) * Math.PI * 2, 260, 7, '#84cc16', '#ecfccb');
        }
        break;
      }
      case 'bile_barrage': {
        const count = e.bossPhase === 2 ? 7 : 5;
        for (let b = 0; b < count; b++) {
          const ang = baseAng + (b - (count - 1) / 2) * 0.22;
          spawnBossBolt(ang, 310 + (b % 2) * 45, 7, '#a3e635', '#fef9c3');
        }
        soundEngine.playWeaponFire('acid');
        break;
      }
      case 'devour_pull': {
        // Pulls Hunter slightly inward and emits a visceral shockwave
        const pull = Math.min(82, dist * 0.28);
        if (dist > 70) {
          this.player.x -= (dx / dist) * pull;
          this.player.y -= (dy / dist) * pull;
        }
        this.vfx.spawnGroundStrike(e.x, e.y, 130, '#dc2626', '#fca5a5', false);
        soundEngine.playBossRoar();
        break;
      }
      case 'dragon_orb_volley': {
        // Fires blazing fireballs directly from the Dragon's orbiting hellfire spheres!
        const orbs = e.bossDef?.orbitingOrbs ?? 5;
        const volley = e.bossPhase === 2 ? orbs + 3 : orbs;
        for (let k = 0; k < volley; k++) {
          const ang = baseAng + (k - (volley - 1) / 2) * 0.2;
          spawnBossBolt(ang, 355, 9, '#f97316', '#fef08a');
        }
        soundEngine.playExplosion();
        break;
      }
      case 'dragon_flame_sweep': {
        const flames = e.bossPhase === 2 ? 11 : 8;
        for (let k = 0; k < flames; k++) {
          const ang = baseAng + (k - (flames - 1) / 2) * 0.14;
          spawnBossBolt(ang, 290 + k * 14, 8, '#ef4444', '#fde047');
        }
        soundEngine.playWeaponFire('flamethrower');
        break;
      }
      case 'dragon_dive_bomb': {
        e.vx = e.chargeDirX * e.speed * 3.2;
        e.vy = e.chargeDirY * e.speed * 3.2;
        this.vfx.spawnGroundStrike(e.x, e.y, 135, col, '#fde047', true);
        soundEngine.playFlyingVultoWhoosh();
        break;
      }
      case 'radiant_cross': {
        const rays = e.bossPhase === 2 ? 8 : 4;
        for (let k = 0; k < rays; k++) {
          const ang = (k / rays) * Math.PI * 2 + e.bossOrbAngle * 0.3;
          spawnBossBolt(ang, 360, 8, '#fbbf24', '#ffffff');
          spawnBossBolt(ang, 260, 7, '#f59e0b', '#fef08a');
        }
        soundEngine.playWeaponFire('celestial_annihilator');
        break;
      }
      case 'feather_fan': {
        const count = e.bossPhase === 2 ? 9 : 6;
        for (let k = 0; k < count; k++) {
          const ang = baseAng + (k - (count - 1) / 2) * 0.17;
          spawnBossBolt(ang, 390, 6, '#f43f5e', '#fde68a');
        }
        soundEngine.playWeaponFire('bone_launcher');
        break;
      }
      case 'steam_mortar': {
        for (let k = 0; k < (e.bossPhase === 2 ? 6 : 4); k++) {
          const ang = baseAng + (Math.random() - 0.5) * 0.7;
          spawnBossBolt(ang, 285 + Math.random() * 90, 9, '#ea580c', '#fed7aa');
        }
        this.vfx.spawnGroundStrike(e.x, e.y, 115, '#f97316', '#fde047', false);
        soundEngine.playWeaponFire('pressure_cannon');
        break;
      }
      case 'swarm_summon': {
        const count = e.bossPhase === 2 ? 4 : 3;
        for (let s = 0; s < count && this.enemies.length < 140; s++) {
          const minion = pickCreatureForWave(this.biome.id, this.wave, 'small', Math.random);
          const a = (s / count) * Math.PI * 2;
          this.spawnEnemyAt(minion, e.x + Math.cos(a) * 66, e.y + Math.sin(a) * 52, false);
        }
        this.vfx.spawnGroundStrike(e.x, e.y, 96, col, '#e9d5ff', false);
        soundEngine.playBossRoar();
        break;
      }
      case 'void_singularity': {
        const bolts = e.bossPhase === 2 ? 12 : 8;
        for (let k = 0; k < bolts; k++) {
          const ang = (k / bolts) * Math.PI * 2 + e.bossOrbAngle;
          spawnBossBolt(ang, 310, 8, '#a855f7', '#f5d0fe');
        }
        this.vfx.spawnGroundStrike(e.x, e.y, 145, '#9333ea', '#e9d5ff', true);
        soundEngine.playWeaponFire('gravity');
        break;
      }
      case 'shadow_blink': {
        const blinkAng = baseAng + (Math.random() < 0.5 ? 1.1 : -1.1);
        e.x = this.player.x + Math.cos(blinkAng) * 210;
        e.y = this.player.y + Math.sin(blinkAng) * 165;
        this.vfx.spawnGroundStrike(e.x, e.y, 105, '#c084fc', '#f5d0fe', false);
        for (let k = 0; k < 5; k++) {
          spawnBossBolt(Math.atan2(this.player.y - e.y, this.player.x - e.x) + (k - 2) * 0.24, 345, 7, '#c084fc', '#ffffff');
        }
        soundEngine.playWeaponFire('dimensional');
        break;
      }
    }
  }

  private hurtPlayer(rawDamage: number) {
    if (this.player.invulnTimer > 0 || this.phase !== 'playing') return;
    let dmg = calculatePlayerDamageTaken(rawDamage, this.player.armor);

    if (this.player.shield > 0) {
      const absorbed = Math.min(this.player.shield, dmg);
      this.player.shield -= absorbed;
      dmg -= absorbed;
    }

    if (dmg > 0) {
      this.player.hp = Math.max(0, this.player.hp - dmg);
      this.player.hitFlash = 0.22;
      this.player.invulnTimer = 0.55;
      // Edge-only arterial blood splatter spike that fades out smoothly!
      this.damageBloodAlpha = Math.min(1, this.damageBloodAlpha + 0.58 + Math.min(0.42, dmg / Math.max(38, this.player.maxHp)));
      if (this.save.settings.screenShake) {
        this.trauma = Math.min(0.75, this.trauma + 0.24);
      }
      soundEngine.playPlayerHurt();
      if (this.save.settings.damageNumbers) {
        this.dmgNumbers.spawn(this.player.x, this.player.y - 24, dmg, false, '#f87171');
      }
    }

    if (this.player.hp <= 0) {
      this.player.anim = 'death';
      this.defeatDelayTimer = 0.55;
    }
    this.emitHud(true);
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (!pr.active) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Homing bone launcher logic
      if (pr.fromPlayer && pr.mechanic === 'bone_launcher') {
        const target = this.findNearestEnemy(pr.x, pr.y, 260);
        if (target) {
          const spd = Math.hypot(pr.vx, pr.vy) || 600;
          const desiredAng = Math.atan2(target.y - pr.y, target.x - pr.x);
          const curAng = Math.atan2(pr.vy, pr.vx);
          let diff = desiredAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = curAng + Math.max(-dt * 5.2, Math.min(dt * 5.2, diff));
          pr.vx = Math.cos(nextAng) * spd;
          pr.vy = Math.sin(nextAng) * spd;
        }
      }

      const stepX = pr.vx * dt;
      const stepY = pr.vy * dt;
      pr.x += stepX;
      pr.y += stepY;
      pr.rangeLeft -= Math.hypot(stepX, stepY);
      pr.life -= dt;

      // Trail sparks for plasma / flame / apocalypse
      if (this.frameCount % 2 === 0 && (pr.mechanic === 'flamethrower' || pr.mechanic === 'plasma' || pr.mechanic === 'apocalypse' || pr.mechanic === 'fire_cannon')) {
        this.particles.spawn({
          x: pr.x,
          y: pr.y,
          z: 10,
          vx: (Math.random() - 0.5) * 30,
          vy: (Math.random() - 0.5) * 30,
          vz: 12,
          size: pr.mechanic === 'flamethrower' ? 6 : 4,
          life: 0.2,
          color: pr.color,
          kind: 'flame',
          gravity: -10,
          rot: 0,
          vrot: 0,
        });
      }

      if (pr.rangeLeft <= 0 || pr.life <= 0) {
        if (pr.fromPlayer && pr.areaRadius > 0 && pr.mechanic !== 'flamethrower' && pr.mechanic !== 'electric') {
          this.handleProjectileAreaImpact(pr);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        // Check dynamic map chests (shooting them opens them too!)
        for (let ci = 0; ci < this.mapChests.length; ci++) {
          const ch = this.mapChests[ci];
          if (ch.opened) continue;
          if (Math.hypot(ch.x - pr.x, ch.y - pr.y) < 32 + pr.radius) {
            ch.hp -= pr.damage;
            if (ch.hp <= 0) {
              this.openDynamicMapChest(ch);
            }
            pr.pierce -= 1;
            if (pr.pierce <= 0) {
              pr.active = false;
              break;
            }
          }
        }
        if (!pr.active) continue;

        // Check destructible props (crates, explosive barrels, closed epic chests)
        const props = this.world.getNearbyProps(pr.x, pr.y);
        for (const prop of props) {
          if (prop.kind !== 'destructible' || prop.destroyed || prop.opened) continue;
          if (Math.hypot(prop.x - pr.x, prop.y - pr.y) < prop.radius + pr.radius + 6) {
            prop.hp -= pr.damage;
            if (prop.hp <= 0) {
              if (prop.destructibleType === 'chest') {
                this.openEpicChest(prop);
              } else {
                this.destroyProp(prop);
              }
            }
            pr.pierce -= 1;
            if (pr.pierce <= 0) {
              pr.active = false;
              break;
            }
          }
        }
        if (!pr.active) continue;

        // Check enemies via Spatial Hash
        const hits = this.spatialHash.queryRadius(pr.x, pr.y, pr.radius + 8, this.queryBuf);
        for (let h = 0; h < hits.length; h++) {
          const e = hits[h];
          if (pr.hitIds.has(e.id)) continue;
          pr.hitIds.add(e.id);

          const spd = Math.hypot(pr.vx, pr.vy) || 1;
          const kx = pr.vx / spd;
          const ky = pr.vy / spd;

          if (pr.mechanic === 'cryo') e.slowTimer = 2.8;
          if (pr.mechanic === 'flamethrower' || pr.mechanic === 'fire_cannon') {
            e.burnTimer = Math.max(e.burnTimer, pr.mechanic === 'flamethrower' ? 3.8 : 2.6);
            e.burnDps = Math.max(e.burnDps, Math.round(pr.damage * (pr.mechanic === 'flamethrower' ? 0.65 : 0.35)));
          }

          this.damageEnemy(e, pr.damage, pr.critChance, pr.knockback, kx, ky, pr.color, pr.lifesteal);

          // Chain lightning jump!
          if (pr.mechanic === 'electric') {
            this.triggerChainLightning(e, Math.round(pr.damage * 0.72), 3);
          }

          // Explosive / Acid / Gravity / Frag impact
          if (pr.areaRadius > 0 && pr.mechanic !== 'flamethrower' && pr.mechanic !== 'electric') {
            this.handleProjectileAreaImpact(pr);
          }

          pr.pierce -= 1;
          if (pr.pierce <= 0) {
            pr.active = false;
            break;
          }
        }
      } else {
        // Enemy projectile hitting player
        if (Math.hypot(pr.x - this.player.x, pr.y - (this.player.y - 12)) < pr.radius + this.player.radius) {
          this.hurtPlayer(pr.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private handleProjectileAreaImpact(pr: Projectile) {
    if (pr.mechanic === 'acid') {
      this.hazards.push({
        active: true,
        x: pr.x,
        y: pr.y,
        radius: pr.areaRadius,
        dps: Math.round(pr.damage * 0.55),
        life: 4.5,
        maxLife: 4.5,
        kind: 'acid',
        fromPlayer: true,
      });
      this.decals.spawn(pr.x, pr.y, pr.areaRadius * 0.8, '#4d7c0f', 'acid', 6);
      return;
    }

    if (pr.mechanic === 'gravity') {
      this.hazards.push({
        active: true,
        x: pr.x,
        y: pr.y,
        radius: pr.areaRadius,
        dps: Math.round(pr.damage * 0.45),
        life: 3.2,
        maxLife: 3.2,
        kind: 'gravity',
        fromPlayer: true,
      });
      return;
    }

    this.triggerExplosion(pr.x, pr.y, pr.areaRadius, Math.round(pr.damage * 0.75), pr.color, pr.secondaryColor);

    // Fragmentation shrapnel burst
    if (pr.mechanic === 'frag') {
      for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        this.projectiles.push({
          active: true,
          fromPlayer: true,
          x: pr.x,
          y: pr.y,
          vx: Math.cos(a) * 520,
          vy: Math.sin(a) * 520,
          radius: 3,
          damage: Math.round(pr.damage * 0.45),
          pierce: 1,
          rangeLeft: 180,
          areaRadius: 0,
          critChance: pr.critChance,
          knockback: 90,
          lifesteal: 0,
          color: '#fbbf24',
          secondaryColor: '#fff',
          mechanic: 'shrapnel',
          hitIds: new Set<number>(),
          life: 0.45,
        });
      }
    }
  }

  private triggerChainLightning(origin: EnemyActor, dmg: number, jumps: number) {
    let prevX = origin.x;
    let prevY = origin.y - 12;
    const visited = new Set<number>([origin.id]);

    for (let j = 0; j < jumps; j++) {
      const nearby = this.spatialHash.queryRadius(prevX, prevY, 150, this.queryBuf);
      const next = nearby.find((e) => !visited.has(e.id));
      if (!next) break;
      visited.add(next.id);
      this.vfx.spawnDarkCoreLightning(prevX, prevY, next.x, next.y - 12, '#082f49', '#e0f2fe', '#38bdf8', 6.5, 0.18);
      this.damageEnemy(next, dmg, this.player.critChance, 40, 0, 0, '#38bdf8');
      prevX = next.x;
      prevY = next.y - 12;
    }
  }

  private triggerExplosion(x: number, y: number, radius: number, damage: number, color: string, secondary: string) {
    soundEngine.playExplosion();
    if (this.save.settings.screenShake) {
      this.trauma = Math.min(0.75, this.trauma + 0.15);
    }
    this.decals.spawn(x, y, radius * 0.65, '#171110', 'scorch', 14);
    this.vfx.spawnGroundStrike(x, y, radius, color, secondary, radius >= 95);

    if (damage > 0) {
      const hits = this.spatialHash.queryRadius(x, y, radius, this.queryBuf);
      for (const e of hits) {
        const dx = e.x - x;
        const dy = e.y - y;
        const d = Math.hypot(dx, dy) || 1;
        this.damageEnemy(e, damage, this.player.critChance, 220, dx / d, dy / d, color);
      }
    }
  }

  private openEpicChest(prop: WorldProp) {
    if (prop.opened || prop.destroyed) return;
    prop.opened = true;
    const tier = prop.chestTier ?? 'demonic';
    soundEngine.playLevelUp();
    this.vfx.spawnChestBurst(prop.x, prop.y, tier === 'legendary');
    if (this.save.settings.screenShake) {
      this.trauma = Math.min(0.6, this.trauma + 0.16);
    }
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.4;
      this.xpOrbs.push({
        active: true,
        x: prop.x + Math.cos(ang) * 28,
        y: prop.y + Math.sin(ang) * 20,
        value: tier === 'legendary' ? 40 : 25,
        kind: i === 0 ? 'heart' : 'xp',
        bobPhase: i,
      });
    }
    this.pendingChestTier = tier;
    this.pendingChestRewardTimer = 0.34;
  }

  private openChestRewardModal(tier: 'demonic' | 'legendary') {
    const choices = generateChestRewards(this.weapons, this.powers, tier, Math.random);
    this.chestReward = {
      tier,
      title: tier === 'legendary' ? 'BAÚ LENDÁRIO DO INFERNO' : 'BAÚ DEMONÍACO SELADO',
      choices,
    };
    this.phase = 'chest_reward';
    this.keys.clear();
    this.mouseDown = false;
    document.body.dataset.state = 'chest_reward';
    this.emitHud(true);
  }

  private destroyProp(prop: WorldProp) {
    if (prop.destructibleType === 'chest') {
      this.openEpicChest(prop);
      return;
    }
    prop.destroyed = true;
    if (prop.destructibleType === 'barrel') {
      this.triggerExplosion(prop.x, prop.y, 130, Math.round(90 * this.player.damageMult), '#f97316', '#fde047');
    } else {
      soundEngine.playEnemyHit(true);
      this.xpOrbs.push({
        active: true,
        x: prop.x,
        y: prop.y,
        value: 20,
        kind: Math.random() < 0.4 ? 'heart' : 'xp',
        bobPhase: 0,
      });
    }
  }

  private damageEnemy(
    e: EnemyActor,
    rawDamage: number,
    critChance: number,
    knockback: number,
    kx: number,
    ky: number,
    impactColor: string,
    lifesteal = 0
  ) {
    if (!e.alive) return;
    const res = calculateDamage({
      baseDamage: rawDamage,
      damageMultiplier: 1,
      critChance,
      critRoll: Math.random(),
      targetResistance: this.difficulty.resistance + (e.def.traits.armored ? 0.12 : 0),
    });

    e.hp -= res.amount;
    e.hitFlash = 0.085;
    const kbResist = e.isBoss ? 0.12 : e.def.category === 'large' ? 0.35 : 1;
    e.vx += kx * knockback * kbResist;
    e.vy += ky * knockback * kbResist;

    if (this.save.settings.damageNumbers) {
      this.dmgNumbers.spawn(e.x, e.y - e.altitude, res.amount, res.isCrit, res.isCrit ? '#fbbf24' : '#f8fafc');
    }

    // Determine arterial blood palette (caustic green-lime for toxic creatures, rich visceral crimson for others)
    const isToxic =
      e.def.ai === 'toxic_spitter' ||
      e.def.palette.eye === '#84cc16' ||
      e.def.palette.eye === '#a3e635' ||
      e.def.name.toLowerCase().includes('tóxic');
    const bloodBright = isToxic ? '#bef264' : '#ef4444';
    const bloodMain = isToxic ? '#84cc16' : '#dc2626';
    const bloodDark = isToxic ? '#4d7c0f' : '#991b1b';
    const bloodPool = isToxic ? '#3f6212' : '#7f1d1d';
    const hitAngle = kx !== 0 || ky !== 0 ? Math.atan2(ky, kx) : Math.random() * Math.PI * 2;

    // Directional arterial hit spray
    const hitDrops = res.isCrit ? 9 : 5;
    for (let i = 0; i < hitDrops; i++) {
      const a = hitAngle + (Math.random() - 0.5) * 1.15;
      const spd = 95 + Math.random() * 190;
      this.particles.spawn({
        x: e.x,
        y: e.y - 12 - e.altitude,
        z: 10 + Math.random() * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 55 + Math.random() * 95,
        size: 3 + Math.random() * 2.5,
        life: 0.32 + Math.random() * 0.22,
        color: i === 0 ? impactColor : i % 2 === 0 ? bloodBright : bloodMain,
        kind: 'blood',
        gravity: 340,
        rot: 0,
        vrot: 0,
      });
    }

    if (e.hp <= 0) {
      e.alive = false;
      e.anim = 'death';
      e.deathTimer = 0.42;
      e.deathVx = kx * 180;
      e.deathVy = ky * 140;
      e.deathSpin = (kx >= 0 ? 1 : -1) * 4.5;
      this.kills += 1;
      this.combo += 1;
      this.comboTimer = 3.2;
      this.score += Math.round((e.isBoss ? 2500 : e.def.xpValue * 10) * (1 + Math.min(3, this.combo * 0.02)));
      this.soulsCollected += e.isBoss ? 35 : e.def.category === 'large' ? 4 : 1;

      if (lifesteal > 0 && Math.random() < lifesteal * 3) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
      }

      soundEngine.playEnemyHit(true);
      if (e.isBoss || e.def.category === 'large') {
        this.hitstopTimer = Math.max(this.hitstopTimer, e.isBoss ? 0.055 : 0.024);
        if (this.save.settings.screenShake) {
          this.trauma = Math.min(0.75, this.trauma + (e.isBoss ? 0.3 : 0.1));
        }
      }

      // Crisp crimson kill-pop impact shockwave ring
      this.particles.spawn({
        x: e.x,
        y: e.y - 6,
        z: 4,
        vx: 0,
        vy: 0,
        vz: 0,
        size: e.isBoss ? 86 : e.def.category === 'large' ? 48 : 34,
        life: 0.2,
        color: bloodMain,
        kind: 'ring',
        gravity: 0,
        rot: 0,
        vrot: 0,
      });

      // Multi-lobe splattered ground blood pool + directional forward splatter puddles
      const basePoolR = e.isBoss ? 40 : e.def.category === 'large' ? 22 : 14 + Math.random() * 8;
      this.decals.spawn(e.x, e.y, basePoolR, bloodPool, 'blood', 28, hitAngle);
      for (let s = 1; s <= 2; s++) {
        const dist = basePoolR * (0.8 + s * 0.65);
        const spread = (Math.random() - 0.5) * 0.6;
        this.decals.spawn(
          e.x + Math.cos(hitAngle + spread) * dist,
          e.y + Math.sin(hitAngle + spread) * dist * 0.72,
          basePoolR * (0.48 - s * 0.1),
          s === 1 ? bloodDark : bloodPool,
          'blood',
          24,
          hitAngle + spread
        );
      }

      // High-velocity arterial blood fountain + tumbling bone shards & dark flesh chunks
      const burstCount = e.isBoss ? 42 : e.def.category === 'large' ? 26 : 19;
      for (let g = 0; g < burstCount; g++) {
        const directional = g < burstCount * 0.65;
        const a = directional
          ? hitAngle + (Math.random() - 0.5) * 1.35
          : Math.random() * Math.PI * 2;
        const spd = directional ? 130 + Math.random() * 240 : 65 + Math.random() * 185;
        const isBone = g % 5 === 0;
        const isFleshChunk = g % 5 === 1;
        this.particles.spawn({
          x: e.x + (Math.random() - 0.5) * 8,
          y: e.y - 10,
          z: 8 + Math.random() * 8,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd * 0.78,
          vz: 85 + Math.random() * 150,
          size: isBone ? 4.5 : isFleshChunk ? 4 + Math.random() * 2 : 3.2 + Math.random() * 2.5,
          life: isBone || isFleshChunk ? 0.55 + Math.random() * 0.35 : 0.38 + Math.random() * 0.28,
          color: isBone
            ? e.def.palette.bone
            : isFleshChunk
            ? '#450a0a'
            : g % 3 === 0
            ? bloodBright
            : g % 2 === 0
            ? bloodMain
            : bloodDark,
          kind: isBone ? 'bone' : isFleshChunk ? 'debris' : 'blood',
          gravity: isBone || isFleshChunk ? 400 : 350,
          rot: Math.random() * 6,
          vrot: (Math.random() - 0.5) * 16,
        });
      }

      // Drop Energy Orbs (STRICT ORB-ONLY LEVELING! Mystic / Legendary / Celestial drop glowing 2x XP spheres!)
      if (e.isBoss) {
        const bossOrbs = 8;
        for (let o = 0; o < bossOrbs; o++) {
          const ang = (o / bossOrbs) * Math.PI * 2;
          this.xpOrbs.push({
            active: true,
            x: e.x + Math.cos(ang) * 44,
            y: e.y + Math.sin(ang) * 32,
            value: 34 + this.wave * 8,
            kind: 'xp',
            bobPhase: o,
            isDoubleXp: true,
            rarityTier: 'celestial',
          });
        }
        this.xpOrbs.push({ active: true, x: e.x + 28, y: e.y, value: 45, kind: 'heart', bobPhase: 1 });
        this.xpOrbs.push({ active: true, x: e.x - 28, y: e.y, value: 1, kind: 'magnet', bobPhase: 2 });
        // Guaranteed Legendary Treasure Chest on every Wave Boss defeat!
        this.spawnMapChest('legendary', e.x, e.y);

        // Advance cleanly to next wave (or Victory on final Wave 10 Boss defeat!)
        if (this.wave >= TOTAL_WAVES) {
          this.finishRun(true);
          return;
        } else {
          this.wave += 1;
          this.waveTimer = 0;
          this.bossSpawnedThisWave = false;
          if (this.wave === 2) {
            this.triggerFlyingAmbush(6);
          }
          this.emitHud(true);
        }
      } else {
        const tierCfg = getCreatureTierConfig(e.rarityTier);
        const isDouble = tierCfg.isDoubleXp;
        const orbValue = Math.round(e.def.xpValue * tierCfg.xpOrbMult);
        for (let o = 0; o < tierCfg.orbCount; o++) {
          const spreadAng = (o / Math.max(1, tierCfg.orbCount)) * Math.PI * 2;
          const spreadR = tierCfg.orbCount > 1 ? 16 : 0;
          this.xpOrbs.push({
            active: true,
            x: e.x + Math.cos(spreadAng) * spreadR,
            y: e.y + Math.sin(spreadAng) * spreadR * 0.75,
            value: orbValue,
            kind: 'xp',
            bobPhase: Math.random() * 6,
            isDoubleXp: isDouble,
            rarityTier: e.rarityTier,
          });
        }
      }
    } else {
      soundEngine.playEnemyHit(false);
    }
  }

  private updateHazards(dt: number) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.life <= 0) {
        this.hazards.splice(i, 1);
        continue;
      }

      if (h.kind === 'mine') {
        const near = this.spatialHash.queryRadius(h.x, h.y, 44, this.queryBuf);
        if (near.length > 0) {
          this.triggerExplosion(h.x, h.y, h.radius, h.dps, '#ef4444', '#fb923c');
          this.hazards.splice(i, 1);
        }
      } else if (h.kind === 'gravity') {
        const pulled = this.spatialHash.queryRadius(h.x, h.y, h.radius, this.queryBuf);
        for (const e of pulled) {
          const dx = h.x - e.x;
          const dy = h.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          if (!e.isBoss) {
            e.x += (dx / d) * 180 * dt;
            e.y += (dy / d) * 180 * dt;
          }
          if (this.frameCount % 18 === 0) {
            this.damageEnemy(e, Math.max(4, Math.round(h.dps * 0.3)), 0.1, 0, 0, 0, '#a855f7');
          }
        }
      } else if (h.kind === 'acid' && this.frameCount % 16 === 0) {
        const hits = this.spatialHash.queryRadius(h.x, h.y, h.radius, this.queryBuf);
        for (const e of hits) {
          this.damageEnemy(e, Math.max(4, Math.round(h.dps * 0.32)), 0.05, 0, 0, 0, '#84cc16');
        }
      }
    }
  }

  private updateXpOrbs(dt: number) {
    const px = this.player.x;
    const py = this.player.y;
    const pickupR = this.player.pickupRadius;

    for (let i = this.xpOrbs.length - 1; i >= 0; i--) {
      const orb = this.xpOrbs[i];
      orb.bobPhase += dt * 4.5;
      const dx = px - orb.x;
      const dy = py - orb.y;
      const d = Math.hypot(dx, dy);

      if (d < pickupR) {
        const pull = 390 + (1 - d / pickupR) * 260;
        orb.x += (dx / (d || 1)) * pull * dt;
        orb.y += (dy / (d || 1)) * pull * dt;
      }

      if (d < 22) {
        if (orb.kind === 'xp') {
          this.player.xp += orb.value;
          soundEngine.playXpPickup(Boolean(orb.isDoubleXp));
          if (orb.isDoubleXp && this.save.settings.damageNumbers) {
            this.dmgNumbers.spawn(
              this.player.x,
              this.player.y - 38,
              orb.value,
              true,
              orb.rarityTier === 'celestial' ? '#fef08a' : orb.rarityTier === 'legendary' ? '#fbbf24' : '#e879f9'
            );
          }
          if (this.player.xp >= this.player.xpToNext && this.pendingChestRewardTimer <= 0 && this.phase === 'playing') {
            this.triggerLevelUp();
          }
        } else if (orb.kind === 'heart') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.25));
          soundEngine.playXpPickup(false);
        } else if (orb.kind === 'magnet') {
          // Pull every XP orb on screen immediately!
          for (const other of this.xpOrbs) {
            if (other.kind === 'xp') {
              other.x = px + (other.x - px) * 0.18;
              other.y = py + (other.y - py) * 0.18;
            }
          }
          soundEngine.playLevelUp();
        }
        this.xpOrbs.splice(i, 1);
      }
    }
  }

  private triggerLevelUp() {
    this.player.xp -= this.player.xpToNext;
    this.player.level += 1;
    this.player.xpToNext = xpRequiredForLevel(this.player.level);
    this.levelUpChoices = generateLevelUpChoices(this.weapons, this.powers, Math.random, 3);
    this.phase = 'levelup';
    this.keys.clear();
    this.mouseDown = false;
    soundEngine.playLevelUp();
    this.emitHud(true);
  }

  private finishRun(victory: boolean) {
    const soulsEarned = Math.round(
      (this.soulsCollected + this.wave * 15 + (victory ? 180 : 0)) *
        this.difficulty.soulRewardMult *
        this.player.soulMult
    );
    const boss = this.enemies.find((e) => e.isBoss && e.alive);
    const summary: RunSummary = {
      victory,
      score: this.score,
      bestScore: Math.max(this.save.bestScore, this.score),
      waveReached: this.wave,
      totalWaves: TOTAL_WAVES,
      kills: this.kills,
      levelReached: this.player.level,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      soulsEarned,
      biomeName: this.biome.name,
      difficultyName: this.difficulty.name,
      suitName: this.suit.name,
      bossHpRemainingPct: boss ? Math.round((boss.hp / boss.maxHp) * 100) : undefined,
    };
    this.runSummary = summary;
    this.phase = victory ? 'victory' : 'gameover';
    document.body.dataset.state = 'gameover';
    this.callbacks.onRunFinished(summary);
    this.emitHud(true);
  }

  private updateParticles(dt: number) {
    for (let i = 0; i < this.particles.capacity; i++) {
      const p = this.particles.items[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vz -= p.gravity * dt;
      p.z += p.vz * dt;
      if (p.z < 0) {
        if (p.kind === 'blood' && Math.abs(p.vz) > 75 && Math.random() < 0.25) {
          this.decals.spawn(p.x, p.y, 3 + Math.random() * 2.5, p.color, 'blood', 14, Math.atan2(p.vy, p.vx));
        }
        p.z = 0;
        p.vz *= -0.35;
        p.vx *= 0.6;
        p.vy *= 0.6;
      }
      p.rot += p.vrot * dt;
    }

    for (let i = 0; i < this.dmgNumbers.items.length; i++) {
      const d = this.dmgNumbers.items[i];
      if (!d.active) continue;
      d.life -= dt;
      d.y += d.vy * dt;
      d.vy *= 0.92;
      if (d.life <= 0) d.active = false;
    }

    for (let i = 0; i < this.decals.items.length; i++) {
      const d = this.decals.items[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) d.active = false;
    }

    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].life -= dt;
      if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
    }

    for (let i = this.activeLasers.length - 1; i >= 0; i--) {
      this.activeLasers[i].life -= dt;
      if (this.activeLasers[i].life <= 0) this.activeLasers.splice(i, 1);
    }

    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].life -= dt;
      if (this.dashGhosts[i].life <= 0) this.dashGhosts.splice(i, 1);
    }

    for (let i = this.waterRipples.length - 1; i >= 0; i--) {
      const rp = this.waterRipples[i];
      rp.life -= dt;
      const t = 1 - Math.max(0, rp.life / rp.maxLife);
      rp.radius = 3 + (rp.maxRadius - 3) * t;
      if (rp.life <= 0) this.waterRipples.splice(i, 1);
    }

    this.vfx.update(dt);
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): EnemyActor | null {
    let best: EnemyActor | null = null;
    let bestD2 = maxRange * maxRange;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private emitHud(force: boolean) {
    if (!force && this.phase === 'title') return;
    const bossActor = this.enemies.find((e) => e.isBoss && e.alive);
    const boss: BossHudInfo | null = bossActor
      ? {
          name: bossActor.bossName ?? bossActor.def.name,
          title: bossActor.bossTitle ?? 'Chefe Demoníaco',
          hp: Math.max(0, Math.round(bossActor.hp)),
          maxHp: bossActor.maxHp,
          phase: bossActor.bossPhase,
        }
      : null;

    const waveBossCountdownSec = boss
      ? 0
      : Math.max(0, Math.ceil(WAVE_BOSS_TRIGGER_SEC - this.waveTimer));
    const activeChestCount = this.mapChests.filter((c) => !c.opened).length;

    const objectiveText = boss
      ? `Derrote ${boss.name} (${boss.title})`
      : `Chefe da Onda ${this.wave} em ${waveBossCountdownSec}s · Colete esferas de XP`;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.player.hp),
      maxHp: Math.round(this.player.maxHp),
      shield: Math.round(this.player.shield),
      xp: Math.round(this.player.xp),
      xpToNext: this.player.xpToNext,
      level: this.player.level,
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      waveBossCountdownSec,
      activeChestCount,
      kills: this.kills,
      soulsCollected: this.soulsCollected,
      orbsOnGround: this.xpOrbs.length,
      combo: this.combo,
      score: this.score,
      objectiveText,
      activeWeaponIndex: this.activeWeaponIndex,
      weapons: this.weapons.map((w) => ({ ...w })),
      powers: this.powers.map((p) => ({ ...p })),
      boss,
      bossCutscene: this.bossCutsceneInfo,
      flyingWarningTimer: this.flyingWarningTimer,
      dodgeCooldownPct: Math.max(0, Math.min(1, 1 - this.player.dodgeCooldown / 1.45)),
      introProgress: Math.min(1, this.introTime / 4.55),
      introCaption: this.introCaption,
      levelUpChoices: this.levelUpChoices,
      chestReward: this.chestReward,
      runSummary: this.runSummary,
      biomeName: this.biome.name,
      difficultyName: this.difficulty.name,
      suitId: this.suit.id,
      cameraZoom: this.userZoom,
      damageBloodAlpha: Number(this.damageBloodAlpha.toFixed(3)),
      lowHpDesat: Number(computeLowHpDesaturation(this.player.hp, this.player.maxHp).toFixed(3)),
      rainIntensity: Number(this.rainIntensity.toFixed(2)),
    });
  }

  // =========================================================================
  // 2.5D TOP-DOWN PIXEL-ART RENDERING PIPELINE (WITH DYNAMIC GAMEPLAY VFX!)
  // =========================================================================

  private render() {
    if (this.phase === 'title') return;
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    // Background void clear
    ctx.fillStyle = '#09080a';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Gentle trauma-squared screen shake (capped low to prevent uncomfortable camera vibration)
    const shakeMag = this.save.settings.screenShake ? this.trauma * this.trauma * 4.5 : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    // World camera transform
    ctx.save();
    ctx.translate(Math.round(this.viewW / 2 + shakeX), Math.round(this.viewH / 2 + shakeY));
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(Math.round(-this.camX), Math.round(-this.camY));

    const viewWorldW = this.viewW / this.camZoom + 220;
    const viewWorldH = this.viewH / this.camZoom + 220;
    const chunks = this.world.getActiveChunks(this.camX, this.camY, viewWorldW, viewWorldH, this.frameCount);

    // 1. Procedural Blended Terrain Chunks
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      ctx.drawImage(ch.groundCanvas, ch.cx * 512, ch.cy * 512);
    }

    // 1.5 Wet Ground Specular Rain Sheen + Reflective Interactive Water Puddles & Ripples
    if (this.groundWetness > 0.12) {
      this.renderWetGroundSheen(ctx, chunks, viewWorldW, viewWorldH);
    }
    this.renderWaterPuddles(ctx, chunks, viewWorldW, viewWorldH);

    // 2. Persistent Combat Decals (organic multi-lobe blood splatters, scorch craters, acid puddles)
    for (let i = 0; i < this.decals.items.length; i++) {
      const d = this.decals.items[i];
      if (!d.active) continue;
      if (Math.abs(d.x - this.camX) > viewWorldW * 0.6 || Math.abs(d.y - this.camY) > viewWorldH * 0.6) continue;
      ctx.save();
      const fade = Math.min(1, (d.life / d.maxLife) * 1.6);
      if (d.kind === 'blood') {
        ctx.translate(d.x, d.y);
        // Jagged organic arterial splatter polygon (zero cartoon circles or glossy blobs!)
        const verts = 9;
        ctx.globalAlpha = fade * 0.72;
        ctx.fillStyle = '#2d0609';
        ctx.beginPath();
        for (let v = 0; v < verts; v++) {
          const a = (v / verts) * Math.PI * 2 + d.angle * 0.3;
          const jag = 0.62 + Math.abs(Math.sin(d.seed * 3.1 + v * 2.7)) * 0.64;
          const rx = Math.cos(a) * d.radius * jag * 1.15;
          const ry = Math.sin(a) * d.radius * jag * 0.62;
          if (v === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();

        // Inner dark arterial blood stain
        ctx.globalAlpha = fade * 0.76;
        ctx.fillStyle = d.color === '#dc2626' ? '#7f1d1d' : d.color;
        ctx.beginPath();
        for (let v = 0; v < verts; v++) {
          const a = (v / verts) * Math.PI * 2 + d.angle * 0.3 + 0.12;
          const jag = 0.45 + Math.abs(Math.cos(d.seed * 2.3 + v * 3.1)) * 0.52;
          const rx = Math.cos(a) * d.radius * jag * 0.92;
          const ry = Math.sin(a) * d.radius * jag * 0.48;
          if (v === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();

        // Directional micro-droplet streaks radiated from impact
        const drops = d.radius >= 10 ? 4 : 2;
        for (let l = 0; l < drops; l++) {
          const la = d.angle + ((l - (drops - 1) / 2) * 0.85) + Math.sin(d.seed + l * 2.1) * 0.35;
          const ldist = d.radius * (0.95 + ((d.seed * (l + 3)) % 10) * 0.06);
          const dx = Math.cos(la) * ldist;
          const dy = Math.sin(la) * ldist * 0.58;
          ctx.fillRect(Math.round(dx - 1.5), Math.round(dy - 1), 3, 2);
        }
      } else {
        ctx.globalAlpha = Math.min(0.62, (d.life / d.maxLife) * 0.65);
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.radius, d.radius * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2.5 Hollywood Ground-Fracture Webs (cracked glowing scorch earth beneath actors!)
    this.vfx.renderGroundLayer(ctx);

    // 3. Active Ground Hazards (Acid pools, Gravity vortexes, Proximity Mines)
    for (const h of this.hazards) {
      ctx.save();
      if (h.kind === 'gravity') {
        const pulse = 0.85 + Math.sin(this.elapsedSeconds * 9) * 0.15;
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(h.x, h.y, h.radius * pulse, h.radius * 0.62 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(88, 28, 135, 0.35)';
        ctx.fill();
      } else if (h.kind === 'acid') {
        ctx.fillStyle = 'rgba(101, 163, 13, 0.34)';
        ctx.beginPath();
        ctx.ellipse(h.x, h.y, h.radius, h.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'mine') {
        ctx.fillStyle = '#27272a';
        ctx.fillRect(h.x - 6, h.y - 4, 12, 8);
        ctx.fillStyle = this.frameCount % 20 < 10 ? '#ef4444' : '#7f1d1d';
        ctx.fillRect(h.x - 2, h.y - 2, 4, 4);
      }
      ctx.restore();
    }

    // 4. Faceted Crystalline Soul Shards & Pickups on ground (zero cartoon circles!)
    for (const orb of this.xpOrbs) {
      if (Math.abs(orb.x - this.camX) > viewWorldW * 0.56 || Math.abs(orb.y - this.camY) > viewWorldH * 0.56) continue;
      const bob = Math.sin(orb.bobPhase) * 2.5;
      const ox = Math.round(orb.x);
      const oy = Math.round(orb.y - 5 + bob);
      // Grounded dark contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(ox, orb.y + 4, 5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      if (orb.kind === 'xp') {
        const isDouble = Boolean(orb.isDoubleXp);
        const tier = orb.rarityTier ?? 'normal';
        const beamCol =
          tier === 'celestial'
            ? 'rgba(254, 240, 138, 0.45)'
            : tier === 'legendary'
            ? 'rgba(251, 191, 36, 0.38)'
            : tier === 'mystic'
            ? 'rgba(217, 70, 239, 0.36)'
            : 'rgba(220, 38, 38, 0.22)';
        const outerCol =
          tier === 'celestial'
            ? '#f59e0b'
            : tier === 'legendary'
            ? '#b45309'
            : tier === 'mystic'
            ? '#7e22ce'
            : '#7f1d1d';
        const innerCol =
          tier === 'celestial'
            ? '#fef08a'
            : tier === 'legendary'
            ? '#fbbf24'
            : tier === 'mystic'
            ? '#e879f9'
            : '#ef4444';
        const coreCol = isDouble ? '#ffffff' : '#fecaca';
        const sz = isDouble ? 1.4 : 1;

        if (isDouble) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = innerCol;
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.55 + Math.sin(this.elapsedSeconds * 8 + orb.bobPhase) * 0.25;
          ctx.beginPath();
          ctx.arc(ox, oy, 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = beamCol;
        ctx.fillRect(ox - (isDouble ? 1.5 : 1), oy - (isDouble ? 18 : 11), isDouble ? 3 : 2, isDouble ? 24 : 16);
        ctx.fillStyle = outerCol;
        ctx.beginPath();
        ctx.moveTo(ox, oy - 7 * sz);
        ctx.lineTo(ox + 4 * sz, oy);
        ctx.lineTo(ox, oy + 6 * sz);
        ctx.lineTo(ox - 4 * sz, oy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = innerCol;
        ctx.beginPath();
        ctx.moveTo(ox, oy - 6 * sz);
        ctx.lineTo(ox + 2.5 * sz, oy - 0.5);
        ctx.lineTo(ox, oy + 4 * sz);
        ctx.lineTo(ox - 2.5 * sz, oy - 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = coreCol;
        ctx.fillRect(ox - 1, oy - 4, 2, 2);
      } else if (orb.kind === 'heart') {
        // Crimson blood-vial / relic crystal
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.moveTo(ox, oy - 7);
        ctx.lineTo(ox + 5, oy - 1);
        ctx.lineTo(ox, oy + 6);
        ctx.lineTo(ox - 5, oy - 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f87171';
        ctx.fillRect(ox - 2, oy - 4, 4, 4);
      } else if (orb.kind === 'magnet') {
        // Arcane steel-cyan lodestone diamond
        ctx.fillStyle = '#0369a1';
        ctx.beginPath();
        ctx.moveTo(ox, oy - 8);
        ctx.lineTo(ox + 5, oy);
        ctx.lineTo(ox, oy + 7);
        ctx.lineTo(ox - 5, oy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(ox - 1.5, oy - 4, 3, 5);
      }
    }

    // 5. Depth-Sorted 2.5D Render Queue (Props + Enemies + Companions + Articulated Hunter)
    type DepthItem = { y: number; draw: () => void };
    const queue: DepthItem[] = [];

    // World props (biological trees, buried rocks, torches, ribcages, destructibles)
    for (let c = 0; c < chunks.length; c++) {
      const props = chunks[c].props;
      for (let i = 0; i < props.length; i++) {
        const prop = props[i];
        if (prop.destroyed) continue;
        if (Math.abs(prop.x - this.camX) > viewWorldW * 0.58 || Math.abs(prop.y - this.camY) > viewWorldH * 0.58) continue;
        queue.push({
          y: prop.y,
          draw: () => {
            if (prop.kind === 'destructible') {
              const isChest = prop.destructibleType === 'chest';
              const chestTier = prop.chestTier ?? 'demonic';
              const atlasDest = isChest
                ? getAtlasEpicChest(chestTier, Boolean(prop.opened)) ??
                  getAtlasSceneryProp(this.biome.id, 'destructible', prop.variant, prop.destructibleType)
                : getAtlasSceneryProp(this.biome.id, 'destructible', prop.variant, prop.destructibleType);
              const spr = atlasDest ?? getPropPickupSprite(prop.destructibleType ?? 'crate');
              ctx.fillStyle = 'rgba(0,0,0,0.52)';
              ctx.beginPath();
              ctx.ellipse(prop.x, prop.y + 4, isChest ? 22 : 16, isChest ? 9 : 7, 0, 0, Math.PI * 2);
              ctx.fill();
              const targetH = isChest ? 44 : 34;
              const ratio = targetH / spr.height;
              const dw = Math.round(spr.width * ratio);
              ctx.drawImage(spr, Math.round(prop.x - dw / 2), Math.round(prop.y - targetH + 7), dw, targetH);

              if (isChest && !prop.opened) {
                // Refined Gothic Steampunk ember motes & soft radiant ground halo (zero blocky bars!)
                const pulse = 0.8 + Math.sin(this.elapsedSeconds * 4.2 + prop.x) * 0.2;
                const isLeg = chestTier === 'legendary';
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.strokeStyle = isLeg ? `rgba(251, 191, 36, ${0.42 * pulse})` : `rgba(220, 38, 38, ${0.38 * pulse})`;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.ellipse(prop.x, prop.y + 3, 25 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
                ctx.stroke();

                // Rising diamond embers around sealed chest
                for (let eIdx = 0; eIdx < 4; eIdx++) {
                  const phase = (this.elapsedSeconds * 0.85 + eIdx * 0.25 + prop.x * 0.01) % 1;
                  const ex = prop.x + Math.sin(phase * 6.5 + eIdx * 2) * 16;
                  const ey = prop.y - 6 - phase * 42;
                  ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.9;
                  ctx.fillStyle = isLeg ? '#fde047' : '#fb923c';
                  ctx.fillRect(Math.round(ex), Math.round(ey), 2.5, 4);
                }
                ctx.restore();
              } else if (isChest && prop.opened) {
                // Gentle golden shimmer hovering over opened treasure vault
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                for (let eIdx = 0; eIdx < 2; eIdx++) {
                  const phase = (this.elapsedSeconds * 0.65 + eIdx * 0.5) % 1;
                  const ex = prop.x + Math.sin(phase * 5 + eIdx * 3) * 10;
                  const ey = prop.y - 14 - phase * 22;
                  ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
                  ctx.fillStyle = '#fef08a';
                  ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);
                }
                ctx.restore();
              }
            } else {
              const spr = this.world.getPropSprite(prop);
              const usingAtlas = isAtlasReady();
              let targetH = spr.height * prop.scale;
              if (usingAtlas) {
                const isNonSoil =
                  this.biome.id === 'steampunk_ruins' ||
                  this.biome.id === 'demon_graveyard' ||
                  this.biome.id === 'infernal_lava' ||
                  this.biome.id === 'infestation_craters';
                const baseH =
                  prop.kind === 'bio_tree'
                    ? 126
                    : prop.kind === 'ruin_pillar'
                    ? isNonSoil
                      ? 106
                      : 92
                    : prop.kind === 'altar'
                    ? 92
                    : prop.kind === 'ribcage'
                    ? this.biome.id === 'steampunk_ruins'
                      ? 78
                      : 66
                    : prop.kind === 'buried_rock'
                    ? 60
                    : 56; // torch brazier / iron streetlamp
                targetH = baseH * prop.scale;
              }
              const ratio = targetH / spr.height;
              const w = Math.round(spr.width * ratio);
              const h = Math.round(targetH);
              const footSink =
                prop.kind === 'bio_tree'
                  ? 18
                  : prop.kind === 'buried_rock' || prop.kind === 'ribcage'
                  ? 14
                  : prop.kind === 'ruin_pillar' || prop.kind === 'altar'
                  ? 12
                  : 10;
              ctx.drawImage(spr, Math.round(prop.x - w / 2), Math.round(prop.y - h + footSink * prop.scale), w, h);
              this.world.drawPropForegroundGrounding(ctx, prop, w);

              // Cinematic multi-layered flickering brazier fire & embers (gameplay-only VFX!)
              if (prop.kind === 'torch') {
                const t = this.elapsedSeconds * 15 + prop.x * 0.1;
                const flickY = Math.sin(t) * 3.2;
                const flickX = Math.cos(t * 1.3) * 1.8;
                const flameY = prop.y - h * 0.56;
                // Outer crimson-orange tongue
                ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
                ctx.beginPath();
                ctx.moveTo(prop.x - 9, flameY + 4);
                ctx.quadraticCurveTo(prop.x - 7, flameY - 12, prop.x + flickX, flameY - 22 + flickY);
                ctx.quadraticCurveTo(prop.x + 7, flameY - 12, prop.x + 9, flameY + 4);
                ctx.closePath();
                ctx.fill();
                // Mid bright orange flame
                ctx.fillStyle = '#f97316';
                ctx.beginPath();
                ctx.moveTo(prop.x - 6, flameY + 3);
                ctx.quadraticCurveTo(prop.x - 4, flameY - 8, prop.x + flickX * 0.7, flameY - 16 + flickY * 0.7);
                ctx.quadraticCurveTo(prop.x + 4, flameY - 8, prop.x + 6, flameY + 3);
                ctx.closePath();
                ctx.fill();
                // Hot white-gold core
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.ellipse(prop.x + flickX * 0.3, flameY - 3, 3.5, 5.5, 0, 0, Math.PI * 2);
                ctx.fill();
                // Rising spark embers
                for (let s = 0; s < 2; s++) {
                  const spT = (this.elapsedSeconds * 1.4 + prop.x * 0.03 + s * 0.5) % 1;
                  const sx = prop.x + Math.sin(spT * 8 + s * 3) * 7;
                  const sy = flameY - 8 - spT * 28;
                  ctx.fillStyle = `rgba(254, 215, 170, ${1 - spT})`;
                  ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
                }
              }
            }
          },
        });
      }
    }

    // Dynamic Map Chests (Beacon Light Pillar + Nano Banana Epic/Legendary Chest!)
    for (let ci = 0; ci < this.mapChests.length; ci++) {
      const ch = this.mapChests[ci];
      if (Math.abs(ch.x - this.camX) > viewWorldW * 0.6 || Math.abs(ch.y - this.camY) > viewWorldH * 0.6) continue;
      queue.push({
        y: ch.y,
        draw: () => {
          const isLeg = ch.tier === 'legendary';
          const pulse = 0.82 + Math.sin(this.elapsedSeconds * 4.6 + ch.id) * 0.18;
          const spr = getAtlasEpicChest(ch.tier, ch.opened) ?? getPropPickupSprite('chest');

          // Ground shadow
          ctx.fillStyle = 'rgba(0,0,0,0.58)';
          ctx.beginPath();
          ctx.ellipse(ch.x, ch.y + 5, 25, 10, 0, 0, Math.PI * 2);
          ctx.fill();

          // Dramatic Vertical Beacon Pillar for sealed chests!
          if (!ch.opened) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const beamGrad = ctx.createLinearGradient(ch.x, ch.y, ch.x, ch.y - 220);
            beamGrad.addColorStop(0, isLeg ? 'rgba(251,191,36,0.44)' : 'rgba(220,38,38,0.38)');
            beamGrad.addColorStop(0.5, isLeg ? 'rgba(253,224,71,0.16)' : 'rgba(249,115,22,0.12)');
            beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = beamGrad;
            ctx.fillRect(ch.x - 14 * pulse, ch.y - 220, 28 * pulse, 224);

            ctx.strokeStyle = isLeg ? `rgba(251,191,36,${0.65 * pulse})` : `rgba(239,68,68,${0.55 * pulse})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(ch.x, ch.y + 4, 29 * pulse, 13 * pulse, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          const targetH = 50 * Math.min(1, ch.spawnAnim);
          const ratio = targetH / Math.max(1, spr.height);
          const dw = Math.round(spr.width * ratio);
          ctx.drawImage(spr, Math.round(ch.x - dw / 2), Math.round(ch.y - targetH + 8), dw, Math.round(targetH));
        },
      });
    }

    // Ground enemies & bosses (flying enemies & flying dragon bosses draw on top after queue)
    const flyingToDraw: EnemyActor[] = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (Math.abs(e.x - this.camX) > viewWorldW * 0.65 || Math.abs(e.y - this.camY) > viewWorldH * 0.65) continue;
      if (e.def.category === 'flying' || e.bossDef?.isFlying) {
        flyingToDraw.push(e);
        continue;
      }
      queue.push({
        y: e.y,
        draw: () => this.drawEnemy(ctx, e),
      });
    }

    // Companions (turrets & mechanical hounds)
    for (const c of this.companions) {
      if (c.kind === 'drone') continue;
      queue.push({
        y: c.y,
        draw: () => {
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.ellipse(c.x, c.y + 3, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          const spr =
            c.kind === 'turret'
              ? getTurretSprite(Math.floor(c.animTime))
              : getMechHoundSprite(Math.floor(c.animTime), c.facingRight);
          ctx.drawImage(spr, Math.round(c.x - 18), Math.round(c.y - 28), 36, 36);
        },
      });
    }

    // Silky Dash Afterimages (sampled smoothly along dash trajectory!)
    for (let g = 0; g < this.dashGhosts.length; g++) {
      const ghost = this.dashGhosts[g];
      const frac = Math.max(0, Math.min(1, ghost.life / ghost.maxLife));
      queue.push({
        y: ghost.y - 1.5,
        draw: () => {
          const wDef = getWeaponById(ghost.weaponId);
          ctx.save();
          // Subtle directional kinetic aura ribbon behind each afterimage
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = frac * frac * 0.28;
          ctx.fillStyle = ghost.tint;
          ctx.beginPath();
          ctx.ellipse(ghost.x, ghost.y - 24, 16 + (1 - frac) * 10, 26, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = frac * frac * 0.56;
          drawArticulatedHunter(ctx, this.suit, {
            x: ghost.x,
            y: ghost.y,
            scale: 1.55,
            anim: 'dodge',
            gaitPhase: ghost.gaitPhase,
            idleTime: this.player.idleTime,
            facingRight: ghost.facingRight,
            aimAngle: ghost.aimAngle,
            recoilOffset: 0,
            reloadProgress: 0,
            weapon: wDef,
            weaponLevel: ghost.weaponLevel,
            hitFlash: false,
            squashX: 1.08,
            squashY: 0.94,
          });
          ctx.restore();
        },
      });
    }

    // Articulated Steampunk Hunter (with separate animated armor parts!)
    queue.push({
      y: this.player.y,
      draw: () => this.drawPlayer(ctx),
    });

    queue.sort((a, b) => a.y - b.y);
    for (let i = 0; i < queue.length; i++) {
      queue[i].draw();
    }

    // 6. Aerial Layer: Flying Creatures, Flying Dragon Bosses, Orbiting Serras Giratórias, Crânios, Anjo de Ferro & Drones!
    this.renderOrbitalPowers(ctx);
    for (const e of flyingToDraw) {
      this.drawEnemy(ctx, e);
    }
    for (const c of this.companions) {
      if (c.kind !== 'drone') continue;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 24, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      const spr = getDroneSprite(Math.floor(c.animTime));
      ctx.drawImage(spr, Math.round(c.x - 14), Math.round(c.y - 14), 28, 28);
    }

    // 7. Hollywood Plasma Spear & Comet Projectiles (ZERO cartoon circles or flat dots!)
    for (const pr of this.projectiles) {
      if (Math.abs(pr.x - this.camX) > viewWorldW * 0.56 || Math.abs(pr.y - this.camY) > viewWorldH * 0.56) continue;
      // Realistic Flamethrower uses billowing volumetric fire plumes (spawnFlameStreamPuff) + hot translucent core jet
      if (pr.mechanic === 'flamethrower') {
        const ang = Math.atan2(pr.vy, pr.vx);
        const age = 1 - Math.max(0, Math.min(1, pr.life / 0.58));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(pr.x, pr.y);
        ctx.rotate(ang);
        const rLen = 16 + age * 22;
        const rRad = 6 + age * 14;
        const grad = ctx.createRadialGradient(0, 0, 1, -rLen * 0.2, 0, rLen);
        grad.addColorStop(0, `rgba(255, 250, 220, ${(1 - age) * 0.72})`);
        grad.addColorStop(0.38, `rgba(249, 115, 22, ${(1 - age) * 0.54})`);
        grad.addColorStop(0.75, `rgba(220, 38, 38, ${(1 - age) * 0.28})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(-rLen * 0.15, 0, rLen, rRad, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }
      // Spinning Metallic Hell-Sawblade projectile for Lançador de Serras Infernais!
      if (pr.mechanic === 'saw_launcher') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(this.elapsedSeconds * 24 + pr.x * 0.05);
        this.drawSawbladeShape(ctx, 14, '#f97316', '#fde047');
        ctx.restore();
        continue;
      }

      const ang = Math.atan2(pr.vy, pr.vx);
      const isHeavy =
        pr.mechanic === 'plasma' ||
        pr.mechanic === 'gravity' ||
        pr.mechanic === 'dimensional' ||
        pr.mechanic === 'apocalypse' ||
        pr.mechanic === 'pressure_cannon' ||
        pr.mechanic === 'fire_cannon' ||
        pr.mechanic === 'heart_cannon' ||
        pr.mechanic === 'celestial_annihilator';
      const isAcid = pr.mechanic === 'acid';
      const spearLen = !pr.fromPlayer
        ? 26
        : isHeavy
        ? 48
        : isAcid
        ? 34
        : pr.mechanic === 'shotgun' || pr.mechanic === 'minigun' || pr.mechanic === 'organic_minigun'
        ? 30
        : 36;
      const spearW = !pr.fromPlayer ? 5.8 : isHeavy ? 10 : isAcid ? 8.5 : 5.5;
      renderCinematicSpearProjectile(
        ctx,
        pr.x,
        pr.y,
        ang,
        spearLen,
        spearW,
        pr.color,
        pr.secondaryColor || '#fff7ed',
        this.elapsedSeconds + pr.x * 0.02,
        1
      );
    }

    // 7.2 Continuous Auto-Tracking Multi-Beam Laser Weapons!
    for (let i = 0; i < this.activeLasers.length; i++) {
      const b = this.activeLasers[i];
      renderCinematicLaserBeam(
        ctx,
        b.x1,
        b.y1,
        b.x2,
        b.y2,
        b.primaryColor,
        b.secondaryColor,
        this.elapsedSeconds + i * 0.37,
        b.power
      );
    }

    // Multi-segment cinematic jagged chain-lightning bolts (outer aura + blazing white inner core)
    for (const bolt of this.lightningBolts) {
      const segs = 4;
      const pts: Array<[number, number]> = [[bolt.x1, bolt.y1]];
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const jx = (Math.random() - 0.5) * 26;
        const jy = (Math.random() - 0.5) * 26;
        pts.push([bolt.x1 + (bolt.x2 - bolt.x1) * t + jx, bolt.y1 + (bolt.y2 - bolt.y1) * t + jy]);
      }
      pts.push([bolt.x2, bolt.y2]);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Wide outer electric glow
      ctx.strokeStyle = bolt.color;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      // Mid vibrant arc
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Blazing white plasma core
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    }

    // 8. Cinematic Pooled Gameplay Particles (dual shockwaves, layered fireballs, directional sparks, shells, smoke)
    for (let i = 0; i < this.particles.capacity; i++) {
      const pt = this.particles.items[i];
      if (!pt.active) continue;
      if (Math.abs(pt.x - this.camX) > viewWorldW * 0.56 || Math.abs(pt.y - this.camY) > viewWorldH * 0.56) continue;
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.save();
      ctx.globalAlpha = pt.kind === 'smoke' ? alpha * 0.42 : alpha;
      if (pt.kind === 'ring') {
        const progress = 1 - alpha;
        const r = pt.size * (0.18 + progress * 0.86);
        // Outer luminous shockwave band
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(2.5, 9 * alpha);
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r, r * 0.64, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Hot inner highlight rim
        ctx.strokeStyle = '#fffbeb';
        ctx.globalAlpha = alpha * 0.68;
        ctx.lineWidth = Math.max(1, 2.5 * alpha);
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, r * 0.92, r * 0.59, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'shell') {
        ctx.translate(pt.x, pt.y - pt.z);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-2.5, -1, 5.5, 2.2);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(1, -1, 2, 2.2);
      } else if (pt.kind === 'spark') {
        const ang = Math.atan2(pt.vy, pt.vx);
        const spd = Math.min(22, Math.hypot(pt.vx, pt.vy) * 0.045 + pt.size * 1.4);
        ctx.translate(pt.x, pt.y - pt.z);
        ctx.rotate(ang);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-spd, -1.2, spd * 1.2, 2.4);
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(-2, -0.8, 4, 1.6);
      } else if (pt.kind === 'flame') {
        const ang = Math.atan2(pt.vy - pt.vz * 0.4, pt.vx);
        const len = pt.size * (1.2 + alpha * 1.1);
        const w = Math.max(1.8, pt.size * 0.55 * alpha);
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(pt.x, pt.y - pt.z);
        ctx.rotate(ang);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(len * 0.6, 0);
        ctx.lineTo(0, -w);
        ctx.lineTo(-len, 0);
        ctx.lineTo(0, w);
        ctx.closePath();
        ctx.fill();
        if (alpha > 0.35) {
          ctx.fillStyle = '#fffbeb';
          ctx.fillRect(-len * 0.2, -w * 0.3, len * 0.5, Math.max(1, w * 0.6));
        }
      } else if (pt.kind === 'smoke') {
        const sz = pt.size * (1.5 - alpha * 0.45);
        ctx.translate(pt.x, pt.y - pt.z);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, sz * 0.82, sz * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'blood') {
        const vyVis = pt.vy - pt.vz * 0.4;
        const spd = Math.hypot(pt.vx, vyVis);
        const ang = Math.atan2(vyVis, pt.vx);
        const len = Math.max(pt.size * 1.15, Math.min(18, spd * 0.055 + pt.size));
        const thick = Math.max(1.8, pt.size * 0.58);
        ctx.translate(pt.x, pt.y - pt.z);
        ctx.rotate(ang);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, len * 0.55, thick * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        if (spd > 95) {
          ctx.fillStyle = '#fca5a5';
          ctx.fillRect(len * 0.1, -thick * 0.25, len * 0.24, Math.max(1, thick * 0.45));
        }
      } else if (pt.kind === 'bone' || pt.kind === 'debris') {
        ctx.translate(pt.x, pt.y - pt.z);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        const sz = pt.size;
        ctx.fillRect(-sz * 0.7, -sz * 0.35, sz * 1.4, sz * 0.7);
      } else {
        ctx.fillStyle = pt.color;
        const sz = pt.size;
        ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - pt.z - sz / 2), Math.round(sz), Math.round(sz));
      }
      ctx.restore();
    }

    // 8.5 Hollywood VFX Studio Layer (Dark-core lightning, angular energy spikes, plasma wisps, sub-emitting shards)
    this.vfx.renderForegroundLayer(ctx, this.elapsedSeconds);

    // 9. Cinematic Intro Sky-Beam Light Shaft!
    if (this.phase === 'intro' && this.introTime < 1.55) {
      const beamAlpha = this.introTime < 1.25 ? Math.min(0.85, this.introTime * 2.2) : Math.max(0, 1 - (this.introTime - 1.25) / 0.3);
      const beamW = this.introTime < 1.25 ? 88 : 88 + (this.introTime - 1.25) * 260;
      const grad = ctx.createLinearGradient(this.player.x - beamW / 2, 0, this.player.x + beamW / 2, 0);
      grad.addColorStop(0, 'rgba(255, 180, 120, 0)');
      grad.addColorStop(0.3, `rgba(251, 146, 60, ${beamAlpha * 0.45})`);
      grad.addColorStop(0.5, `rgba(255, 245, 230, ${beamAlpha * 0.92})`);
      grad.addColorStop(0.7, `rgba(251, 146, 60, ${beamAlpha * 0.45})`);
      grad.addColorStop(1, 'rgba(255, 180, 120, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(this.player.x - beamW / 2, this.player.y - 1100, beamW, 1140);
    }

    // 10. Dynamic Additive Torch, Hunter Lantern Key-Light, & Muzzle Lighting
    if (this.save.settings.qualityMode !== 'performance') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // Warm Steampunk Hunter Lantern Key-Light Pool: keeps hero & nearby creatures vividly lit & readable!
      const lanternGlow = this.getGlowSprite('#f59e0b');
      ctx.globalAlpha = 0.44;
      ctx.drawImage(lanternGlow, Math.round(this.player.x - 245), Math.round(this.player.y - 220), 490, 440);
      ctx.globalAlpha = 1;

      let lightDraws = 0;
      for (let c = 0; c < chunks.length && lightDraws < 10; c++) {
        const lights = chunks[c].lights;
        for (let l = 0; l < lights.length && lightDraws < 10; l++) {
          const lt = lights[l];
          if (Math.abs(lt.x - this.camX) > viewWorldW * 0.52 || Math.abs(lt.y - this.camY) > viewWorldH * 0.52) continue;
          const flick = 0.92 + Math.sin(this.elapsedSeconds * 7 + lt.flickerPhase) * 0.08;
          const rad = Math.round(lt.radius * flick);
          const glow = this.getGlowSprite(lt.color);
          ctx.drawImage(glow, Math.round(lt.x - rad), Math.round(lt.y - rad), rad * 2, rad * 2);
          lightDraws++;
        }
      }
      if (this.player.muzzleFlashTimer > 0) {
        const mx = this.player.x + Math.cos(this.player.aimAngle) * 32;
        const my = this.player.y - 18 + Math.sin(this.player.aimAngle) * 26;
        const glow = this.getGlowSprite('#fb923c');
        ctx.drawImage(glow, Math.round(mx - 110), Math.round(my - 110), 220, 220);
      }
      ctx.restore();
    }

    // 11. Floating Pixel Damage Numbers
    if (this.save.settings.damageNumbers) {
      ctx.save();
      ctx.textAlign = 'center';
      for (let i = 0; i < this.dmgNumbers.items.length; i++) {
        const d = this.dmgNumbers.items[i];
        if (!d.active) continue;
        const alpha = Math.min(1, (d.life / d.maxLife) * 1.6);
        ctx.globalAlpha = alpha;
        ctx.font = d.isCrit ? '800 18px "JetBrains Mono", monospace' : '700 14px "JetBrains Mono", monospace';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#090708';
        ctx.strokeText(d.text, d.x, d.y);
        ctx.fillStyle = d.color;
        ctx.fillText(d.text, d.x, d.y);
      }
      ctx.restore();
    }

    ctx.restore(); // end world camera space

    // 12. Screen-Space Volumetric Fog Band & Atmospheric Vignette
    this.renderAtmosphericOverlays(ctx);

    // 12.5 Off-Screen Incoming Creature & Boss Directional Threat Indicators!
    if (this.phase === 'playing') {
      this.renderThreatIndicators(ctx);
    }

    // 13. FOREGROUND FLYING CREATURE "VULTO" SILHOUETTES (fast dark shadows passing right across camera!)
    if (this.flyingVultos.length > 0) {
      this.renderFlyingVultos(ctx);
    }

    // 14. Cinematic dark opening fade
    if (this.phase === 'intro' && this.introTime < 0.45) {
      ctx.fillStyle = `rgba(6, 5, 7, ${Math.max(0, 1 - this.introTime / 0.45)})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    const activeW = this.weapons[this.activeWeaponIndex];
    const weaponDef = activeW ? getWeaponById(activeW.weaponId) : getWeaponById('espingarda_infernal');

    // Ground contact shadow + subtle crimson targeting ring under boots
    const shadowScale = Math.max(0.25, 1 - p.z / 700);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 3, 18 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.z < 5) {
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 3, 19, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mechanical shield dome VFX
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.62)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 18, 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dynamic Suit Elemental Gameplay Aura (matches legendary roster visual energy — rendered ONLY in gameplay!)
    this.renderSuitElementalAura(ctx, p.x, p.y - p.z);

    // Draw Modular Articulated Steampunk Hunter (Nano Banana 2-frame walk/attack + articulated armor parts!)
    drawArticulatedHunter(ctx, this.suit, {
      x: p.x,
      y: p.y - p.z,
      scale: 1.55,
      anim: p.anim,
      gaitPhase: p.gaitPhase,
      idleTime: p.idleTime,
      facingRight: p.facingRight,
      aimAngle: p.aimAngle,
      recoilOffset: p.recoilOffset,
      reloadProgress: activeW?.reloadProgress ?? 0,
      weapon: weaponDef,
      weaponLevel: activeW?.level ?? 1,
      hitFlash: p.hitFlash > 0,
      squashX: p.squashX,
      squashY: p.squashY,
    });

    // Cinematic Multi-Layered Gameplay-Only Muzzle Flash Starburst & Blast Cone!
    if (p.muzzleFlashTimer > 0) {
      const mx = p.x + Math.cos(p.aimAngle) * 30;
      const my = p.y - 24 + Math.sin(p.aimAngle) * 20;
      const flashScale = 0.8 + (p.muzzleFlashTimer / 0.085) * 0.55;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(p.aimAngle);
      ctx.scale(flashScale, flashScale);

      // Outer crimson/weapon-colored heat bloom
      ctx.fillStyle = p.muzzleColor + '88';
      ctx.beginPath();
      ctx.moveTo(-2, -9);
      ctx.lineTo(34, -15);
      ctx.lineTo(44, 0);
      ctx.lineTo(34, 15);
      ctx.lineTo(-2, 9);
      ctx.closePath();
      ctx.fill();

      // Starburst radial cross-flare spikes
      ctx.fillStyle = p.muzzleColor;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(6, -4);
      ctx.lineTo(34, 0);
      ctx.lineTo(6, 4);
      ctx.lineTo(0, 14);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();

      // Blazing white-yellow incandescent core
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.ellipse(9, 0, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Compact diegetic reload bar over hunter while reloading
    if (activeW?.reloading && this.phase === 'playing') {
      ctx.fillStyle = 'rgba(10, 8, 10, 0.8)';
      ctx.fillRect(p.x - 18, p.y - 68, 36, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(p.x - 17, p.y - 67, Math.round(34 * activeW.reloadProgress), 3);
    }
  }

  /**
   * Renders subtle premium suit-specific elemental effects strictly during gameplay
   * (electric sparks, soul wisps, bio spores, infernal embers, void motes, celestial radiance).
   */
  private renderSuitElementalAura(ctx: CanvasRenderingContext2D, px: number, py: number) {
    const id = this.suit.id;
    const t = this.elapsedSeconds;

    if (id === 'cacador_eletrico') {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) {
        const a = t * 5 + i * Math.PI;
        const x1 = px + Math.cos(a) * 16;
        const y1 = py - 28 + Math.sin(a * 1.4) * 14;
        const x2 = px + Math.cos(a + 0.9) * 24;
        const y2 = py - 24 + Math.sin(a * 1.4 + 1.1) * 16;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo((x1 + x2) / 2 + Math.sin(t * 40 + i) * 5, (y1 + y2) / 2 - 4);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (
      id === 'exterminador_biologico' ||
      id === 'senhor_peste' ||
      id === 'cacador_almas' ||
      id === 'guerreiro_demoniaco' ||
      id === 'executor_infernal' ||
      id === 'senhor_abismo' ||
      id === 'peregrino_caos' ||
      id === 'cacador_celestial'
    ) {
      const col =
        id === 'exterminador_biologico' || id === 'senhor_peste'
          ? '#84cc16'
          : id === 'cacador_almas'
          ? '#22d3ee'
          : id === 'senhor_abismo' || id === 'peregrino_caos'
          ? '#a855f7'
          : id === 'cacador_celestial'
          ? '#fde047'
          : '#f97316';
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const phase = (t * 0.9 + i * 0.2) % 1;
        const angle = i * 1.3 + t * 1.8;
        const ox = Math.cos(angle) * (14 + phase * 10);
        const oy = -10 - phase * 42;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.85;
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(px + ox), Math.round(py + oy), 3, 3);
      }
      ctx.restore();
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyActor) {
    // Ground contact shadow (offset downward for flying creatures!)
    ctx.fillStyle = e.def.category === 'flying' ? 'rgba(0, 0, 0, 0.36)' : 'rgba(0, 0, 0, 0.54)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + 4, e.radius * 1.02, e.radius * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle ground contrast separation rim + Mystic / Legendary / Celestial luminous aura rings!
    if (e.alive) {
      const tierCfg = getCreatureTierConfig(e.rarityTier);
      const isSpecial = !e.isBoss && e.rarityTier !== 'normal';
      const auraCol = e.isBoss
        ? e.bossDef?.cutsceneColor ?? 'rgba(251, 191, 36, 0.5)'
        : isSpecial
        ? tierCfg.glowColor
        : e.def.ai === 'toxic_spitter'
        ? 'rgba(163, 230, 53, 0.22)'
        : e.def.category === 'flying'
        ? 'rgba(244, 114, 182, 0.20)'
        : e.def.category === 'large'
        ? 'rgba(251, 146, 60, 0.24)'
        : 'rgba(248, 113, 113, 0.20)';
      ctx.save();
      if (isSpecial || e.isBoss) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55 + Math.sin(this.elapsedSeconds * 6 + e.id) * 0.2;
      }
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = e.isBoss ? 2.8 : isSpecial ? 2.2 : 1.3;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 4, e.radius * (isSpecial ? 1.24 : 1.08), e.radius * 0.54, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Attack Telegraph Ground Ring / Sight Line!
    if (e.telegraphTimer > 0 && e.alive) {
      ctx.save();
      if (e.telegraphType === 'slam') {
        const r = e.isBoss ? 145 : 85;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.88)';
        ctx.fillStyle = 'rgba(220, 38, 38, 0.24)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y, r, r * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (e.telegraphType === 'charge' || e.telegraphType === 'swoop') {
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.82)';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - e.altitude);
        ctx.lineTo(e.x + e.chargeDirX * 150, e.y - e.altitude + e.chargeDirY * 150);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Resolve Boss Sprite (8-frame smooth flying dragon / 4 sinister profane titans!) OR Regular/Mystic/Legendary/Celestial Creature Sprite
    const isAttacking = e.anim === 'attack' || e.telegraphTimer > 0;
    const frame2 = Math.floor(e.animTime * 0.95) % 2;
    const bossAtlasSpr =
      e.isBoss && e.bossDef
        ? getAtlasBossSprite(
            e.bossDef.archetype,
            this.elapsedSeconds + e.id * 0.17,
            e.bossDef.tintHex,
            e.bossDef.cutsceneColor
          )
        : null;
    const spr =
      bossAtlasSpr ?? getCreatureSprite(e.def, isAttacking ? 'attack' : e.anim, frame2, e.facingRight, e.isBoss, e.rarityTier);

    let w: number;
    let h: number;
    if (bossAtlasSpr && e.bossDef) {
      const targetH = Math.round(118 * e.bossDef.scale);
      const ratio = targetH / Math.max(1, spr.height);
      w = Math.round(spr.width * ratio);
      h = Math.round(targetH);
    } else if (isAtlasReady()) {
      const tierCfg = getCreatureTierConfig(e.rarityTier);
      const targetH = Math.round(
        (e.isBoss
          ? 148
          : e.def.category === 'large'
          ? 74
          : e.def.category === 'flying'
          ? 58
          : e.def.category === 'small'
          ? 38
          : 54) * tierCfg.scaleMult
      );
      const ratio = targetH / Math.max(1, spr.height);
      w = Math.round(spr.width * ratio);
      h = Math.round(targetH);
    } else {
      const drawScale = e.isBoss ? 2.2 : e.def.category === 'large' ? 1.55 : 1.38;
      w = Math.round(spr.width * drawScale);
      h = Math.round(spr.height * drawScale);
    }

    const isFlyingVisual = e.def.category === 'flying' || Boolean(e.bossDef?.isFlying);
    const bob = isFlyingVisual
      ? Math.sin(this.elapsedSeconds * 4.5 + e.id) * 5.5
      : e.alive
      ? Math.abs(Math.sin(e.animTime * 2.2)) * -3.0
      : 0;
    const lungeX = isAttacking && e.alive && !bossAtlasSpr ? (e.facingRight ? 5 : -5) * frame2 : 0;

    // Back-layer orbiting Hellfire Spheres for Profane Dragons & Void Bosses ("dragao com bolas")
    const orbitCount = e.isBoss && e.alive ? e.bossDef?.orbitingOrbs ?? 0 : 0;
    const drawBossOrbs = (frontPass: boolean) => {
      if (orbitCount <= 0) return;
      const orbColor = e.bossDef?.orbColor ?? '#f97316';
      const orbRx = w * 0.56;
      const orbRy = h * 0.24;
      const cy = e.y - h * 0.45 - e.altitude + bob;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < orbitCount; k++) {
        const a = e.bossOrbAngle + (k / orbitCount) * Math.PI * 2;
        const isFront = Math.sin(a) >= 0;
        if (isFront !== frontPass) continue;
        const ox = e.x + Math.cos(a) * orbRx;
        const oy = cy + Math.sin(a) * orbRy;
        const orbR = isFront ? 12 : 9;
        // Trailing plasma arc
        const prevA = a - 0.26;
        const px = e.x + Math.cos(prevA) * orbRx;
        const py = cy + Math.sin(prevA) * orbRy;
        ctx.strokeStyle = orbColor;
        ctx.lineWidth = isFront ? 4.5 : 3;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(ox, oy);
        ctx.stroke();

        // Blazing hellfire sphere core
        const grad = ctx.createRadialGradient(ox, oy, 1, ox, oy, orbR * 1.9);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.32, '#fef08a');
        grad.addColorStop(0.62, orbColor);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ox, oy, orbR * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    drawBossOrbs(false);

    // Radiant golden Celestial halo crown behind Celestial creatures!
    if (e.alive && !e.isBoss && e.rarityTier === 'celestial') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hy = e.y - h * 0.88 - e.altitude + bob;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(e.x, hy, w * 0.34, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    if (!e.alive) {
      const deathProgress = 1 - Math.max(0, Math.min(1, e.deathTimer / 0.42));
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(deathProgress, 1.55));
      ctx.translate(e.x, e.y);
      ctx.rotate(e.deathAngle * Math.min(1, deathProgress * 1.8));
      const squashY = 1 - deathProgress * 0.45;
      const stretchX = 1 + deathProgress * 0.16;
      ctx.scale(stretchX, squashY);
      ctx.drawImage(spr, Math.round(-w / 2), Math.round(-h + 8 - e.altitude), w, h);
      if (deathProgress < 0.22) {
        ctx.globalAlpha = (1 - deathProgress / 0.22) * 0.72;
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(Math.round(-w * 0.34), Math.round(-h * 0.78), Math.round(w * 0.68), Math.round(h * 0.64));
      }
    } else {
      ctx.drawImage(spr, Math.round(e.x - w / 2 + lungeX), Math.round(e.y - h + 8 - e.altitude + bob), w, h);
      if (e.hitFlash > 0) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#fff5eb';
        ctx.fillRect(Math.round(e.x - w * 0.28), Math.round(e.y - h * 0.72 - e.altitude + bob), Math.round(w * 0.56), Math.round(h * 0.56));
      } else if (e.slowTimer > 0) {
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(Math.round(e.x - w * 0.28), Math.round(e.y - h * 0.7 - e.altitude + bob), Math.round(w * 0.56), Math.round(h * 0.55));
      }

      // Live Burning Flames directly engulfing enemies ignited by Flamethrower / Fire Nova / Orbital Laser!
      if (e.burnTimer > 0) {
        const burnT = this.elapsedSeconds * 16 + e.id * 2.1;
        const baseY = e.y - 6 - e.altitude + bob;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let f = 0; f < 3; f++) {
          const fx = e.x + (f - 1) * (w * 0.22) + Math.sin(burnT + f * 2.3) * 3;
          const fh = (14 + (f === 1 ? 8 : 2) + Math.sin(burnT * 1.4 + f) * 4) * (e.isBoss ? 1.5 : 1);
          const fw = (5.5 + (f === 1 ? 2.5 : 0)) * (e.isBoss ? 1.4 : 1);
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.moveTo(fx - fw, baseY);
          ctx.quadraticCurveTo(fx - fw * 0.8, baseY - fh * 0.6, fx + Math.sin(burnT * 1.7 + f) * 3, baseY - fh);
          ctx.quadraticCurveTo(fx + fw * 0.8, baseY - fh * 0.6, fx + fw, baseY);
          ctx.closePath();
          ctx.fill();

          ctx.globalAlpha = 0.9;
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(fx - fw * 0.65, baseY);
          ctx.quadraticCurveTo(fx - fw * 0.4, baseY - fh * 0.45, fx, baseY - fh * 0.72);
          ctx.quadraticCurveTo(fx + fw * 0.4, baseY - fh * 0.45, fx + fw * 0.65, baseY);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#fef08a';
          ctx.fillRect(Math.round(fx - 1.5), Math.round(baseY - fh * 0.35), 3, Math.round(fh * 0.3));
        }
        ctx.restore();
      }
    }
    ctx.restore();

    drawBossOrbs(true);

    // Compact enemy HP bar + Mystic/Legendary/Celestial 2x XP tier tag
    if (e.alive && !e.isBoss) {
      if (e.rarityTier !== 'normal') {
        const tierCfg = getCreatureTierConfig(e.rarityTier);
        ctx.save();
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#09060a';
        const tagY = Math.round(e.y - h - e.altitude - 6);
        const tag = `${tierCfg.label.toUpperCase()} · 2×XP`;
        ctx.strokeText(tag, e.x, tagY);
        ctx.fillStyle = tierCfg.glowColor;
        ctx.fillText(tag, e.x, tagY);
        ctx.restore();
      }
      if (e.hp < e.maxHp) {
        const bw = Math.max(22, e.radius * 1.4);
        const bx = Math.round(e.x - bw / 2);
        const by = Math.round(e.y - h - e.altitude + 2);
        ctx.fillStyle = 'rgba(10, 8, 10, 0.85)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
        ctx.fillStyle = e.rarityTier !== 'normal' ? getCreatureTierConfig(e.rarityTier).glowColor : '#dc2626';
        ctx.fillRect(bx, by, Math.round(bw * Math.max(0, e.hp / e.maxHp)), 3);
      }
    }
  }

  private drawSawbladeShape(ctx: CanvasRenderingContext2D, radius: number, rimColor: string, sparkColor: string) {
    const teeth = 10;
    ctx.fillStyle = '#181317';
    ctx.beginPath();
    for (let t = 0; t < teeth * 2; t++) {
      const a = (t / (teeth * 2)) * Math.PI * 2;
      const r = t % 2 === 0 ? radius : radius * 0.64;
      const vx = Math.cos(a) * r;
      const vy = Math.sin(a) * r;
      if (t === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner gleaming metallic disc & fiery hub
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderOrbitalPowers(ctx: CanvasRenderingContext2D) {
    // 1. Serras Giratórias (Spinning Razor Sawblades orbiting the Hunter!)
    const sawPower = this.powers.find((p) => p.powerId === 'spinning_saws');
    if (sawPower) {
      const sawCount = getSpinningSawCount(sawPower.level);
      const orbitRadius = (76 + sawPower.level * 10) * Math.min(1.35, this.player.areaMult);
      const orbitSpeed = 3.2 + sawPower.level * 0.42;

      // Subtle glowing kinetic orbit ring
      ctx.save();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(this.player.x, this.player.y - 8, orbitRadius, orbitRadius * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let s = 0; s < sawCount; s++) {
        const ang = this.elapsedSeconds * orbitSpeed + (s / sawCount) * Math.PI * 2;
        const sx = this.player.x + Math.cos(ang) * orbitRadius;
        const sy = this.player.y - 8 + Math.sin(ang) * (orbitRadius * 0.72);
        // Trailing fiery motion arc
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.48)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sx, sy, 15, this.elapsedSeconds * 20, this.elapsedSeconds * 20 + 2.2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.elapsedSeconds * 22 + s);
        this.drawSawbladeShape(ctx, 13 + sawPower.level * 0.6, '#f97316', '#fef08a');
        ctx.restore();
      }
      ctx.restore();
    }

    // 2. Crânios Flamejantes (Orbiting Flaming Horned Skulls!)
    const skullPower = this.powers.find((p) => p.powerId === 'orbital_skulls');
    if (skullPower) {
      const skullCount = getOrbitalSkullCount(skullPower.level);
      for (let k = 0; k < skullCount; k++) {
        const ang = -this.elapsedSeconds * 1.9 + (k / skullCount) * Math.PI * 2;
        const kx = this.player.x + Math.cos(ang) * 96;
        const ky = this.player.y - 26 + Math.sin(ang) * 66;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(kx, ky, 2, kx, ky, 20);
        g.addColorStop(0, '#fef08a');
        g.addColorStop(0.45, 'rgba(249,115,22,0.75)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(kx, ky, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        // Crisp gothic bone skull
        ctx.fillStyle = '#e7e5e4';
        ctx.beginPath();
        ctx.arc(kx, ky - 1, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(kx - 4, ky + 3, 8, 4);
        // Burning eyes
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(kx - 4, ky - 2, 2.5, 2.5);
        ctx.fillRect(kx + 1.5, ky - 2, 2.5, 2.5);
        ctx.restore();
      }
    }

    // 3. Anjo de Ferro (Autonomous Winged Golden Blades!)
    for (let i = 0; i < this.bladeSentinels.length; i++) {
      const s = this.bladeSentinels[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      // Golden radiant blade silhouette
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-4, -7);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-4, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private getGlowSprite(color: string): HTMLCanvasElement {
    const existing = this.glowSpriteCache.get(color);
    if (existing) return existing;
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const gctx = c.getContext('2d')!;
    const grad = gctx.createRadialGradient(48, 48, 2, 48, 48, 48);
    grad.addColorStop(0, color + '55');
    grad.addColorStop(0.48, color + '1e');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 96, 96);
    this.glowSpriteCache.set(color, c);
    return c;
  }

  private ensureVignetteCanvas(): HTMLCanvasElement {
    const vw = Math.max(160, Math.ceil(this.viewW / 4));
    const vh = Math.max(90, Math.ceil(this.viewH / 4));
    const key = `${vw}x${vh}:${this.biome.id}`;
    if (this.vignetteCanvas && this.vignetteKey === key) return this.vignetteCanvas;
    const c = document.createElement('canvas');
    c.width = vw;
    c.height = vh;
    const vctx = c.getContext('2d')!;

    // Bottom simulated volumetric biome fog
    const fogGrad = vctx.createLinearGradient(0, vh * 0.65, 0, vh);
    fogGrad.addColorStop(0, 'rgba(0,0,0,0)');
    fogGrad.addColorStop(1, this.biome.fogColor);
    vctx.fillStyle = fogGrad;
    vctx.fillRect(0, vh * 0.6, vw, vh * 0.4);

    // Softened cinematic edge vignette (keeps center & mid-field crisp and well-lit for high readability!)
    const vig = vctx.createRadialGradient(
      vw / 2,
      vh / 2,
      Math.min(vw, vh) * 0.42,
      vw / 2,
      vh / 2,
      Math.max(vw, vh) * 0.84
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.68, 'rgba(0,0,0,0.08)');
    vig.addColorStop(1, this.biome.ambientLight);
    vctx.globalAlpha = 0.72;
    vctx.fillStyle = vig;
    vctx.fillRect(0, 0, vw, vh);
    vctx.globalAlpha = 1;

    this.vignetteCanvas = c;
    this.vignetteKey = key;
    return c;
  }

  /**
   * Renders rain-slicked specular wet ground sheen catching torchlight & overcast sky.
   */
  private renderWetGroundSheen(
    ctx: CanvasRenderingContext2D,
    chunks: WorldChunk[],
    viewWorldW: number,
    viewWorldH: number
  ) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Subtle specular reflection gleam around torches and ambient biome light pools on wet terrain
    const wetAlpha = Math.min(0.24, this.groundWetness * 0.22);
    for (let c = 0; c < chunks.length; c++) {
      const lights = chunks[c].lights;
      for (let l = 0; l < lights.length; l++) {
        const lt = lights[l];
        if (Math.abs(lt.x - this.camX) > viewWorldW * 0.54 || Math.abs(lt.y - this.camY) > viewWorldH * 0.54) continue;
        const grad = ctx.createRadialGradient(lt.x, lt.y + 18, 4, lt.x, lt.y + 18, lt.radius * 0.75);
        grad.addColorStop(0, this.biome.waterReflectTint + '38');
        grad.addColorStop(0.55, lt.color + '1c');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = wetAlpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(lt.x, lt.y + 18, lt.radius * 0.72, lt.radius * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Renders biome-themed Water Puddles with live clipped upside-down reflections (Hunter + Creatures + Torches),
   * wet rim borders, rain-enhanced sky sheen, and concentric expanding water ripples!
   */
  private renderWaterPuddles(
    ctx: CanvasRenderingContext2D,
    chunks: WorldChunk[],
    viewWorldW: number,
    viewWorldH: number
  ) {
    const t = this.elapsedSeconds;
    const reflectBoost = 1 + this.groundWetness * 0.55;

    for (let c = 0; c < chunks.length; c++) {
      const puddles = chunks[c].puddles;
      if (!puddles || puddles.length === 0) continue;

      for (let pIdx = 0; pIdx < puddles.length; pIdx++) {
        const pd = puddles[pIdx];
        if (
          Math.abs(pd.x - this.camX) > viewWorldW * 0.56 + pd.rx ||
          Math.abs(pd.y - this.camY) > viewWorldH * 0.56 + pd.ry
        ) {
          continue;
        }

        const tracePuddlePath = (scale = 1) => {
          const segs = 24;
          ctx.beginPath();
          for (let s = 0; s <= segs; s++) {
            const a = (s / segs) * Math.PI * 2;
            const rMod =
              1 +
              0.16 * Math.sin(a * 2 + pd.seed) +
              0.1 * Math.cos(a * 3 - pd.seed * 1.3) +
              0.05 * Math.sin(a * 5 + pd.seed * 0.7);
            const vx = pd.x + Math.cos(a) * pd.rx * scale * rMod;
            const vy = pd.y + Math.sin(a) * pd.ry * scale * rMod;
            if (s === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
        };

        ctx.save();
        // 1. Dark damp shoreline rim (expands slightly when raining!)
        ctx.fillStyle = pd.isLava ? 'rgba(42, 14, 8, 0.72)' : 'rgba(6, 10, 14, 0.54)';
        tracePuddlePath(1.1 + this.groundWetness * 0.05);
        ctx.fill();

        // 2. Clip everything inside organic puddle silhouette
        tracePuddlePath(1);
        ctx.clip();

        // Deep water / blood / acid / magma basin fill
        const basinGrad = ctx.createLinearGradient(pd.x, pd.y - pd.ry, pd.x, pd.y + pd.ry);
        if (pd.isLava) {
          basinGrad.addColorStop(0, '#7c2d12');
          basinGrad.addColorStop(0.5, '#ea580c');
          basinGrad.addColorStop(1, '#facc15');
        } else {
          basinGrad.addColorStop(0, this.biome.waterTint);
          basinGrad.addColorStop(0.55, '#070c12');
          basinGrad.addColorStop(1, this.biome.waterTint);
        }
        ctx.globalAlpha = pd.isLava ? 0.88 : 0.78 + this.groundWetness * 0.14;
        ctx.fillStyle = basinGrad;
        ctx.fillRect(pd.x - pd.rx * 1.6, pd.y - pd.ry * 1.6, pd.rx * 3.2, pd.ry * 3.2);

        // 3. Sky / Cloud Reflection Streak across puddle surface (intensifies dramatically when raining!)
        if (!pd.isLava) {
          const skyGrad = ctx.createLinearGradient(pd.x - pd.rx, pd.y - pd.ry, pd.x + pd.rx, pd.y + pd.ry);
          skyGrad.addColorStop(0, 'rgba(0,0,0,0)');
          skyGrad.addColorStop(0.35, this.biome.waterReflectTint + '44');
          skyGrad.addColorStop(0.52, '#f8fafc36');
          skyGrad.addColorStop(0.7, this.biome.waterReflectTint + '28');
          skyGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = Math.min(0.85, (0.36 + this.groundWetness * 0.36));
          ctx.fillStyle = skyGrad;
          ctx.fillRect(pd.x - pd.rx * 1.5, pd.y - pd.ry * 1.5, pd.rx * 3, pd.ry * 3);

          // Live Upside-Down Hunter Reflection when near/on puddle!
          const pDist = Math.hypot(this.player.x - pd.x, this.player.y - pd.y);
          if (pDist < pd.rx + 125) {
            const activeW = this.weapons[this.activeWeaponIndex];
            const wDef = activeW ? getWeaponById(activeW.weaponId) : getWeaponById('espingarda_infernal');
            const waveShift = Math.sin(t * 5.2 + pd.seed) * 1.8;
            ctx.save();
            ctx.globalAlpha = Math.min(0.52, 0.28 * reflectBoost);
            ctx.translate(this.player.x + waveShift, this.player.y + 4);
            ctx.scale(1, -0.66);
            drawArticulatedHunter(ctx, this.suit, {
              x: 0,
              y: 0,
              scale: 1.55,
              anim: this.player.anim,
              gaitPhase: this.player.gaitPhase,
              idleTime: this.player.idleTime,
              facingRight: this.player.facingRight,
              aimAngle: this.player.aimAngle,
              recoilOffset: 0,
              reloadProgress: 0,
              weapon: wDef,
              weaponLevel: activeW?.level ?? 1,
              hitFlash: false,
            });
            ctx.restore();
          }

          // Live Upside-Down Reflection of up to 4 nearby creatures!
          let reflectedCount = 0;
          for (let ei = 0; ei < this.enemies.length && reflectedCount < 4; ei++) {
            const e = this.enemies[ei];
            if (!e.alive || e.def.category === 'flying') continue;
            if (Math.abs(e.x - pd.x) > pd.rx + 70 || Math.abs(e.y - pd.y) > pd.ry + 65) continue;
            const frame2 = Math.floor(e.animTime * 0.95) % 2;
            const spr = getCreatureSprite(e.def, e.anim, frame2, e.facingRight, e.isBoss);
            const targetH = e.isBoss ? 110 : e.def.category === 'large' ? 68 : e.def.category === 'small' ? 34 : 50;
            const ratio = targetH / spr.height;
            const rw = Math.round(spr.width * ratio);
            const rh = Math.round(targetH);
            ctx.save();
            ctx.globalAlpha = Math.min(0.42, 0.22 * reflectBoost);
            ctx.translate(e.x + Math.sin(t * 4.8 + e.id) * 1.5, e.y + 6);
            ctx.scale(1, -0.58);
            ctx.drawImage(spr, Math.round(-rw / 2), Math.round(-rh + 6), rw, rh);
            ctx.restore();
            reflectedCount++;
          }
        }

        // 4. Shimmering animated water/magma surface glints
        ctx.globalAlpha = pd.isLava ? 0.55 : 0.32 + this.groundWetness * 0.24;
        ctx.fillStyle = pd.isLava ? '#fef08a' : this.biome.waterReflectTint;
        for (let s = 0; s < 4; s++) {
          const sx = pd.x + Math.sin(pd.seed + s * 2.1 + t * 0.7) * (pd.rx * 0.58);
          const sy = pd.y + Math.cos(pd.seed + s * 1.7 + t * 0.5) * (pd.ry * 0.45);
          const sw = 10 + Math.sin(t * 3.1 + s * 2) * 5;
          ctx.fillRect(Math.round(sx - sw / 2), Math.round(sy), Math.round(sw), 1.6);
        }

        // 5. Crisp wet inner rim specular edge
        ctx.globalAlpha = pd.isLava ? 0.42 : 0.28 + this.groundWetness * 0.24;
        ctx.strokeStyle = pd.isLava ? '#fdba74' : this.biome.waterReflectTint;
        ctx.lineWidth = 1.4;
        tracePuddlePath(0.96);
        ctx.stroke();

        ctx.restore();
      }
    }

    // Concentric expanding Water Ripples from footsteps, dash splashes & falling raindrops!
    if (this.waterRipples.length > 0) {
      ctx.save();
      for (let i = 0; i < this.waterRipples.length; i++) {
        const rp = this.waterRipples[i];
        const alpha = Math.max(0, Math.min(1, rp.life / rp.maxLife));
        ctx.globalAlpha = alpha * 0.62;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.radius, rp.radius * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderAtmosphericOverlays(ctx: CanvasRenderingContext2D) {
    // Fast single-blit quarter-res cached fog + cinematic vignette
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.ensureVignetteCanvas(), 0, 0, this.viewW, this.viewH);
    ctx.restore();

    // Dynamic Rain System (angled atmospheric rain streaks + wet storm sheen)
    if (this.rainIntensity > 0.04) {
      const activeCount = Math.min(this.rainDrops.length, Math.round(28 + this.rainIntensity * 122));
      ctx.save();
      ctx.strokeStyle = this.biome.rainColor;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i < activeCount; i++) {
        const d = this.rainDrops[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.vx * 0.022, d.y + d.len);
      }
      ctx.globalAlpha = Math.min(0.68, 0.22 + this.rainIntensity * 0.44);
      ctx.stroke();

      // Subtle cool wet atmospheric storm haze near top of screen during heavy rain
      if (this.rainIntensity > 0.35) {
        const haze = ctx.createLinearGradient(0, 0, 0, this.viewH * 0.36);
        haze.addColorStop(0, `rgba(148, 197, 255, ${(this.rainIntensity - 0.3) * 0.09})`);
        haze.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = haze;
        ctx.fillRect(0, 0, this.viewW, this.viewH * 0.36);
      }
      ctx.restore();
    }

    // Subtle floating dust/ash motes
    const fogShift = (this.elapsedSeconds * 24) % this.viewW;
    ctx.fillStyle = 'rgba(232, 210, 190, 0.24)';
    for (let i = 0; i < 14; i++) {
      const ax = (fogShift + i * 137) % this.viewW;
      const ay = (this.elapsedSeconds * (12 + (i % 4) * 5) + i * 97) % this.viewH;
      ctx.fillRect(Math.round(ax), Math.round(ay), 2, 2);
    }
  }

  /**
   * Renders the huge dark blurred winged silhouettes ("vultos") sweeping rapidly
   * across the foreground of the screen right before flying enemies appear!
   */
  private renderFlyingVultos(ctx: CanvasRenderingContext2D) {
    ctx.save();
    for (const v of this.flyingVultos) {
      const sx = v.x * this.viewW;
      const sy = v.y * this.viewH;
      const flap = Math.sin(v.wingPhase) * 34 * v.scale;
      const alpha = Math.min(0.82, (v.life / v.maxLife) * 1.4);
      const dir = v.vx >= 0 ? 1 : -1;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(dir * v.scale, v.scale);

      // Motion-blur ghost streak trailing behind the vulto
      ctx.fillStyle = `rgba(6, 4, 8, ${alpha * 0.32})`;
      ctx.beginPath();
      ctx.ellipse(-65, 0, 95, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Massive dark demonic bat/winged silhouette passing right in front of camera
      ctx.fillStyle = `rgba(8, 5, 9, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(32, 0); // beak/head
      ctx.lineTo(6, -16);
      ctx.lineTo(-42, -74 + flap); // upper wingtip
      ctx.lineTo(-22, -26 + flap * 0.4);
      ctx.lineTo(-56, -12); // tail spine
      ctx.lineTo(-22, 24 - flap * 0.4);
      ctx.lineTo(-42, 74 - flap); // lower wingtip
      ctx.lineTo(6, 16);
      ctx.closePath();
      ctx.fill();

      // Subtle fierce red eye glint streaking past
      ctx.fillStyle = `rgba(239, 68, 68, ${alpha * 0.9})`;
      ctx.fillRect(14, -4, 7, 3);
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Renders crisp Gothic Steampunk perimeter direction indicators showing exactly
   * where incoming off-screen hordes and bosses are approaching from!
   */
  private renderThreatIndicators(ctx: CanvasRenderingContext2D) {
    const samples = this.enemies.map((e) => ({
      x: e.x,
      y: e.y,
      alive: e.alive,
      isBoss: e.isBoss,
      isFlying: e.def.category === 'flying',
    }));

    const indicators =
      samples.length > 0
        ? computeThreatIndicators(
            samples,
            this.camX,
            this.camY,
            this.viewW,
            this.viewH,
            this.camZoom,
            36
          )
        : [];
    const hasOpenableChests = this.mapChests.some((c) => !c.opened);
    if (indicators.length === 0 && !hasOpenableChests) return;

    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSeconds * 7.5);
    ctx.save();

    for (let i = 0; i < indicators.length; i++) {
      const ind = indicators[i];
      // Avoid overlapping the top HUD bar or bottom weapon dock corners
      const clampedY = Math.max(66, Math.min(this.viewH - 72, ind.y));
      const clampedX = Math.max(26, Math.min(this.viewW - 26, ind.x));

      const isBoss = ind.hasBoss;
      const scale = isBoss ? 1.28 + pulse * 0.14 : 0.88 + ind.urgency * 0.28;
      const alpha = isBoss ? 0.95 : 0.55 + ind.urgency * 0.4;
      const fillCol = isBoss ? '#f59e0b' : ind.hasFlying ? '#f472b6' : '#ef4444';
      const glowCol = isBoss ? '#fef08a' : '#fca5a5';

      ctx.save();
      ctx.translate(clampedX, clampedY);
      ctx.rotate(ind.angle);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      // Dark outer wrought-iron shadow backing for sharp contrast over any biome
      ctx.fillStyle = 'rgba(10, 6, 8, 0.86)';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-9, -11);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-9, 11);
      ctx.closePath();
      ctx.fill();

      // Primary crimson/amber gothic chevron pointer
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.moveTo(12.5, 0);
      ctx.lineTo(-6.5, -8.5);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-6.5, 8.5);
      ctx.closePath();
      ctx.fill();

      // Bright inner tip specular edge
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-1, -3.5);
      ctx.lineTo(1, 0);
      ctx.lineTo(-1, 3.5);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Numeric horde badge / Boss crown tag right behind the pointer
      if (isBoss || ind.count >= 2) {
        const bx = clampedX - Math.cos(ind.angle) * (isBoss ? 22 : 18);
        const by = clampedY - Math.sin(ind.angle) * (isBoss ? 22 : 18);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = isBoss ? '800 10px "JetBrains Mono", monospace' : '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = isBoss ? 'CHEFE' : `${ind.count}`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#090608';
        ctx.strokeText(label, bx, by);
        ctx.fillStyle = isBoss ? '#fde047' : '#fecaca';
        ctx.fillText(label, bx, by);
        ctx.restore();
      }
    }

    // Golden Chest Compass Arrows for off-screen Dynamic Map Chests!
    const halfWorldW = (this.viewW * 0.5) / this.camZoom;
    const halfWorldH = (this.viewH * 0.5) / this.camZoom;
    for (let ci = 0; ci < this.mapChests.length; ci++) {
      const ch = this.mapChests[ci];
      if (ch.opened) continue;
      const dx = ch.x - this.camX;
      const dy = ch.y - this.camY;
      if (Math.abs(dx) < halfWorldW * 0.9 && Math.abs(dy) < halfWorldH * 0.9) continue;

      const ang = Math.atan2(dy, dx);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const maxX = this.viewW * 0.5 - 38;
      const maxY = this.viewH * 0.5 - 78;
      const tx = Math.abs(cos) > 0.001 ? maxX / Math.abs(cos) : 9999;
      const ty = Math.abs(sin) > 0.001 ? maxY / Math.abs(sin) : 9999;
      const t = Math.min(tx, ty);
      const cx = this.viewW * 0.5 + cos * t;
      const cy = this.viewH * 0.5 + sin * t;
      const isLeg = ch.tier === 'legendary';

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(10, 6, 8, 0.88)';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-9, -10);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = isLeg ? '#fbbf24' : '#f97316';
      ctx.beginPath();
      ctx.moveTo(11.5, 0);
      ctx.lineTo(-6, -7.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-6, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const lx = cx - cos * 22;
      const ly = cy - sin * 22;
      ctx.font = '800 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#090608';
      ctx.strokeText('BAÚ', lx, ly);
      ctx.fillStyle = isLeg ? '#fef08a' : '#fed7aa';
      ctx.fillText('BAÚ', lx, ly);
    }

    ctx.restore();
  }
}
