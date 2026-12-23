/**
 * HELLFALL HOLLYWOOD VFX STUDIO ENGINE
 * Multi-layered additive particle, sub-particle emitter, plasma spear, dark-core lightning,
 * ground-fracture web, directional energy spike, and swept dust-plume rendering engine.
 * ZERO cartoon circles or flat dots — built for crisp AAA cinematic intensity!
 */

export type VfxPresetId =
  | 'plasma_spears'
  | 'infernal_strike'
  | 'crimson_comet'
  | 'arc_overload'
  | 'chest_supernova'
  | 'blood_execution';

export interface VfxPresetInfo {
  id: VfxPresetId;
  name: string;
  subtitle: string;
  primaryColor: string;
  secondaryColor: string;
}

export const VFX_PRESETS: VfxPresetInfo[] = [
  {
    id: 'plasma_spears',
    name: 'Lanças de Plasma',
    subtitle: 'Projéteis flamejantes em ponta de flecha com rastro turbulento e sub-faíscas',
    primaryColor: '#ef4444',
    secondaryColor: '#fde047',
  },
  {
    id: 'infernal_strike',
    name: 'Raio Infernal no Solo',
    subtitle: 'Raio de núcleo negro com borda dourada, espinhos de impacto e cratera 3D afundada no solo',
    primaryColor: '#dc2626',
    secondaryColor: '#fbbf24',
  },
  {
    id: 'crimson_comet',
    name: 'Cometa Carmesim',
    subtitle: 'Disparo de alto impacto com núcleo incandescente e estilhaços de brasa',
    primaryColor: '#f43f5e',
    secondaryColor: '#fff1f2',
  },
  {
    id: 'arc_overload',
    name: 'Sobrecarga Elétrica',
    subtitle: 'Descarga voltaica bifurcada com núcleo escuro e arcos ciano-brancos',
    primaryColor: '#38bdf8',
    secondaryColor: '#e0f2fe',
  },
  {
    id: 'chest_supernova',
    name: 'Supernova de Baú',
    subtitle: 'Abertura épica com feixe dourado-carmesim, espinhos radiais e chuva de brasas',
    primaryColor: '#f59e0b',
    secondaryColor: '#fef08a',
  },
  {
    id: 'blood_execution',
    name: 'Execução Sangrenta',
    subtitle: 'Jato arterial direcional com gotículas esticadas, neblina escarlate e estilhaços',
    primaryColor: '#dc2626',
    secondaryColor: '#7f1d1d',
  },
];

interface VfxRibbonSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  length: number;
  width: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  kind: 'ember_shard' | 'energy_spike' | 'dust_plume' | 'plasma_wisp' | 'spear_bolt' | 'soil_chunk' | 'flame_plume' | 'water_drop';
  gravity: number;
  drag: number;
  emitSubSparks: boolean;
  subTimer: number;
  seed: number;
}

interface VfxDarkLightning {
  points: Array<[number, number]>;
  coreColor: string;
  rimColor: string;
  outerColor: string;
  width: number;
  life: number;
  maxLife: number;
}

/**
 * 3D Sunken Ground Deformation Crater:
 * Raised displaced earth rim + deep recessed 3D concave shadowed bowl + sunlit lower inner slope
 * + fading molten sediment pit (ZERO ugly flat yellow lines!).
 */
interface VfxSunkenCrater {
  x: number;
  y: number;
  rx: number;
  ry: number;
  depth: number;
  rimVertices: Array<{ ang: number; mult: number }>;
  glowColor: string;
  life: number;
  maxLife: number;
  heatLife: number;
}

interface VfxImpactBurst {
  x: number;
  y: number;
  radius: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  spikes: Array<{ angle: number; len: number; width: number; darkCore: boolean }>;
}

/**
 * Dedicated multi-layer cinematic VFX engine with automatic sub-particle emission.
 * Designed to run seamlessly inside gameplay (world-space) AND inside the interactive VFX Studio tab!
 */
export class VfxStudioEngine {
  private sparks: VfxRibbonSpark[] = [];
  private sparkCursor = 0;
  private lightnings: VfxDarkLightning[] = [];
  private craters: VfxSunkenCrater[] = [];
  private bursts: VfxImpactBurst[] = [];
  private readonly capacity: number;

  constructor(capacity = 520) {
    this.capacity = capacity;
    for (let i = 0; i < capacity; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        prevX: 0,
        prevY: 0,
        prevZ: 0,
        length: 12,
        width: 2,
        life: 0,
        maxLife: 1,
        color: '#ef4444',
        coreColor: '#fffbeb',
        kind: 'ember_shard',
        gravity: 220,
        drag: 0.96,
        emitSubSparks: false,
        subTimer: 0,
        seed: i * 1.37,
      });
    }
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) {
      this.sparks[i].active = false;
    }
    this.lightnings.length = 0;
    this.craters.length = 0;
    this.bursts.length = 0;
  }

  getActiveCount(): number {
    let n = this.lightnings.length + this.craters.length + this.bursts.length;
    for (let i = 0; i < this.capacity; i++) {
      if (this.sparks[i].active) n++;
    }
    return n;
  }

  private allocSpark(): VfxRibbonSpark {
    for (let i = 0; i < this.capacity; i++) {
      const idx = (this.sparkCursor + i) % this.capacity;
      if (!this.sparks[idx].active) {
        this.sparkCursor = (idx + 1) % this.capacity;
        return this.sparks[idx];
      }
    }
    const item = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.capacity;
    return item;
  }

  /**
   * Spawns a directional Hollywood muzzle blast: sharp plasma spear cone, flame wisps, and hot ember shards!
   */
  spawnMuzzleBlast(
    x: number,
    y: number,
    angle: number,
    primaryColor: string,
    secondaryColor = '#fff7ed',
    intensity = 1
  ) {
    // 1. Sharp directional flame-wisp streaks (not balls!)
    const wispCount = Math.round(5 * intensity);
    for (let i = 0; i < wispCount; i++) {
      const s = this.allocSpark();
      const spread = (Math.random() - 0.5) * 0.58;
      const spd = (190 + Math.random() * 240) * intensity;
      s.active = true;
      s.x = x;
      s.y = y;
      s.z = 12;
      s.prevX = x;
      s.prevY = y;
      s.prevZ = 12;
      s.vx = Math.cos(angle + spread) * spd;
      s.vy = Math.sin(angle + spread) * spd;
      s.vz = (Math.random() - 0.2) * 40;
      s.length = (16 + Math.random() * 18) * intensity;
      s.width = 2.6 + Math.random() * 2.2;
      s.life = 0.14 + Math.random() * 0.1;
      s.maxLife = s.life;
      s.color = primaryColor;
      s.coreColor = secondaryColor;
      s.kind = 'plasma_wisp';
      s.gravity = 25;
      s.drag = 0.86;
      s.emitSubSparks = false;
      s.subTimer = 0;
      s.seed = Math.random() * 100;
    }

    // 2. Razor-sharp diamond ember shards flying ahead
    const shardCount = Math.round(7 * intensity);
    for (let i = 0; i < shardCount; i++) {
      const s = this.allocSpark();
      const spread = (Math.random() - 0.5) * 0.95;
      const spd = (150 + Math.random() * 290) * intensity;
      s.active = true;
      s.x = x;
      s.y = y;
      s.z = 12;
      s.prevX = x;
      s.prevY = y;
      s.prevZ = 12;
      s.vx = Math.cos(angle + spread) * spd;
      s.vy = Math.sin(angle + spread) * spd;
      s.vz = 30 + Math.random() * 90;
      s.length = 6 + Math.random() * 7;
      s.width = 1.6 + Math.random() * 1.4;
      s.life = 0.24 + Math.random() * 0.24;
      s.maxLife = s.life;
      s.color = i % 2 === 0 ? primaryColor : '#fbbf24';
      s.coreColor = '#fffbeb';
      s.kind = 'ember_shard';
      s.gravity = 290;
      s.drag = 0.93;
      s.emitSubSparks = false;
      s.subTimer = 0;
      s.seed = Math.random() * 100;
    }
  }

  /**
   * Reference Image 3 Signature Effect:
   * Hollywood Ground-Impact Strike with dark-core molten lightning, sharp upward/radial energy spikes,
   * glowing cracked-earth fracture web, swept dust plumes, and sub-particle ember rain!
   */
  spawnGroundStrike(
    x: number,
    y: number,
    radius: number,
    primaryColor = '#dc2626',
    secondaryColor = '#fbbf24',
    withSkyBolt = true
  ) {
    // 1. Dark-core blazing sky lightning bolt striking exact impact point (sweeping Reference 3 S-curve!)
    if (withSkyBolt) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const startX = x + side * (75 + Math.random() * 60);
      const startY = y - 245 - Math.random() * 55;
      this.spawnDarkCoreLightning(startX, startY, x, y, '#090306', secondaryColor, primaryColor, 17, 0.58);
      // Secondary jagged offshoot fork near impact
      this.spawnDarkCoreLightning(
        x + side * 42,
        y - 115,
        x + side * 12,
        y - 18,
        '#090306',
        secondaryColor,
        primaryColor,
        9,
        0.46
      );
    }

    // 2. 3D Sunken Ground Deformation Crater (recessed 3D bowl with raised earth rim & displaced clods — ZERO ugly lines!)
    const rimVertices: Array<{ ang: number; mult: number }> = [];
    const rimVerts = 16;
    for (let v = 0; v < rimVerts; v++) {
      rimVertices.push({
        ang: (v / rimVerts) * Math.PI * 2,
        mult: 0.86 + Math.random() * 0.28,
      });
    }
    const rx = Math.max(24, Math.min(78, radius * 0.56));
    const ry = rx * 0.56;
    this.craters.push({
      x,
      y,
      rx,
      ry,
      depth: Math.max(7, rx * 0.26),
      rimVertices,
      glowColor: secondaryColor,
      life: 7.5,
      maxLife: 7.5,
      heatLife: 1.4,
    });
    if (this.craters.length > 26) {
      this.craters.shift();
    }

    // Displaced 3D soil/rock chunks blasting upward from the sunken crater pit
    for (let cl = 0; cl < 9; cl++) {
      const s = this.allocSpark();
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 145;
      s.active = true;
      s.x = x + Math.cos(ang) * (rx * 0.35);
      s.y = y + Math.sin(ang) * (ry * 0.35);
      s.z = 3;
      s.prevX = s.x;
      s.prevY = s.y;
      s.prevZ = 3;
      s.vx = Math.cos(ang) * spd;
      s.vy = Math.sin(ang) * spd * 0.55;
      s.vz = 140 + Math.random() * 170;
      s.length = 4 + Math.random() * 5;
      s.width = 3.2 + Math.random() * 3;
      s.life = 0.62 + Math.random() * 0.32;
      s.maxLife = s.life;
      s.color = '#2b201b';
      s.coreColor = '#524036';
      s.kind = 'soil_chunk';
      s.gravity = 520;
      s.drag = 0.96;
      s.emitSubSparks = false;
      s.subTimer = 0;
      s.seed = Math.random() * 100;
    }

    // 3. Sharp Hollywood Angular Energy Impact Spikes (bold dark-crimson + molten gold blades!)
    const spikes: VfxImpactBurst['spikes'] = [];
    const spikeCount = 16;
    for (let i = 0; i < spikeCount; i++) {
      const t = i / (spikeCount - 1);
      const ang = -Math.PI * 0.94 + t * Math.PI * 0.88 + (Math.random() - 0.5) * 0.14;
      spikes.push({
        angle: ang,
        len: radius * (0.62 + Math.random() * 0.72),
        width: 7.5 + Math.random() * 10.5,
        darkCore: i % 2 === 0,
      });
    }
    this.bursts.push({
      x,
      y,
      radius,
      color: primaryColor,
      coreColor: '#fffbeb',
      life: 0.44,
      maxLife: 0.44,
      spikes,
    });

    // 4. Swept Directional Ground Dust Plumes (curved debris fans erupting outward)
    for (let d = 0; d < 10; d++) {
      const s = this.allocSpark();
      const side = d < 5 ? -1 : 1;
      const ang = side < 0 ? -Math.PI + 0.12 + Math.random() * 0.55 : -0.12 - Math.random() * 0.55;
      const spd = radius * (1.2 + Math.random() * 1.1);
      s.active = true;
      s.x = x + side * 8;
      s.y = y + 2;
      s.z = 2;
      s.prevX = s.x;
      s.prevY = s.y;
      s.prevZ = 2;
      s.vx = Math.cos(ang) * spd;
      s.vy = Math.sin(ang) * spd * 0.45;
      s.vz = 40 + Math.random() * 75;
      s.length = 22 + Math.random() * 26;
      s.width = 6 + Math.random() * 6;
      s.life = 0.42 + Math.random() * 0.24;
      s.maxLife = s.life;
      s.color = '#786c63';
      s.coreColor = '#a89a8e';
      s.kind = 'dust_plume';
      s.gravity = 95;
      s.drag = 0.89;
      s.emitSubSparks = false;
      s.subTimer = 0;
      s.seed = Math.random() * 100;
    }

    // 5. High-Velocity Parent Energy Shards that continuously shed sub-particle micro-embers!
    for (let p = 0; p < 14; p++) {
      const s = this.allocSpark();
      const ang = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 260;
      s.active = true;
      s.x = x;
      s.y = y;
      s.z = 8;
      s.prevX = x;
      s.prevY = y;
      s.prevZ = 8;
      s.vx = Math.cos(ang) * spd;
      s.vy = Math.sin(ang) * spd * 0.65;
      s.vz = 95 + Math.random() * 165;
      s.length = 12 + Math.random() * 14;
      s.width = 2.4 + Math.random() * 1.8;
      s.life = 0.42 + Math.random() * 0.34;
      s.maxLife = s.life;
      s.color = p % 2 === 0 ? primaryColor : secondaryColor;
      s.coreColor = '#fffbeb';
      s.kind = 'ember_shard';
      s.gravity = 320;
      s.drag = 0.94;
      s.emitSubSparks = p < 7; // sub-particle emitter!
      s.subTimer = 0.03;
      s.seed = Math.random() * 100;
    }
  }

  /**
   * Spawns a Hollywood jagged dark-core lightning arc (Reference Image 3 style) between any 2 points!
   */
  spawnDarkCoreLightning(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    coreColor = '#0c0509',
    rimColor = '#fbbf24',
    outerColor = '#dc2626',
    width = 8,
    life = 0.24
  ) {
    const segs = 7;
    const pts: Array<[number, number]> = [[x1, y1]];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const perpX = -dy / dist;
    const perpY = dx / dist;

    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const amp = Math.sin(t * Math.PI) * Math.min(46, dist * 0.22);
      const jitter = (Math.random() - 0.5) * 2 * amp;
      pts.push([x1 + dx * t + perpX * jitter, y1 + dy * t + perpY * jitter]);
    }
    pts.push([x2, y2]);

    this.lightnings.push({
      points: pts,
      coreColor,
      rimColor,
      outerColor,
      width,
      life,
      maxLife: life,
    });
  }

  /**
   * Spawns a dramatic volley of blazing plasma spears (Reference Image 1 & 2) — used for
   * high-tier weapons, powers, and the interactive VFX Studio preview!
   */
  spawnPlasmaSpearVolley(
    x: number,
    y: number,
    aimAngle: number,
    count = 5,
    primaryColor = '#ef4444',
    secondaryColor = '#fff1f2'
  ) {
    for (let i = 0; i < count; i++) {
      const s = this.allocSpark();
      const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.72;
      const a = aimAngle + spread;
      const spd = 460 + Math.random() * 180;
      s.active = true;
      s.x = x;
      s.y = y;
      s.z = 14;
      s.prevX = x;
      s.prevY = y;
      s.prevZ = 14;
      s.vx = Math.cos(a) * spd;
      s.vy = Math.sin(a) * spd;
      s.vz = 0;
      s.length = 44 + Math.random() * 24;
      s.width = 7 + Math.random() * 3.5;
      s.life = 0.52 + Math.random() * 0.18;
      s.maxLife = s.life;
      s.color = primaryColor;
      s.coreColor = secondaryColor;
      s.kind = 'spear_bolt';
      s.gravity = 0;
      s.drag = 0.985;
      s.emitSubSparks = true;
      s.subTimer = 0.025;
      s.seed = Math.random() * 100;
    }
  }

  /**
   * Spawns an Epic Treasure Chest Opening Supernova (golden-crimson sky pillar, lightning,
   * upward spikes, and fountain of sub-emitting embers).
   */
  spawnChestBurst(x: number, y: number, legendary = false) {
    const primary = legendary ? '#ef4444' : '#f59e0b';
    const secondary = legendary ? '#fde047' : '#fef3c7';
    this.spawnGroundStrike(x, y, legendary ? 128 : 96, primary, secondary, true);

    // Tall vertical radiant beam sparks rising into the sky
    for (let i = 0; i < 18; i++) {
      const s = this.allocSpark();
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 28;
      s.y = y + (Math.random() - 0.5) * 12;
      s.z = 6;
      s.prevX = s.x;
      s.prevY = s.y;
      s.prevZ = 6;
      s.vx = (Math.random() - 0.5) * 65;
      s.vy = (Math.random() - 0.5) * 35;
      s.vz = 150 + Math.random() * 240;
      s.length = 18 + Math.random() * 22;
      s.width = 2.4 + Math.random() * 2;
      s.life = 0.55 + Math.random() * 0.35;
      s.maxLife = s.life;
      s.color = i % 2 === 0 ? secondary : primary;
      s.coreColor = '#ffffff';
      s.kind = 'plasma_wisp';
      s.gravity = 80;
      s.drag = 0.95;
      s.emitSubSparks = i < 6;
      s.subTimer = 0.04;
      s.seed = Math.random() * 100;
    }
  }

  /**
   * Triggers any named VFX Studio preset at (x, y) aimed toward aimAngle.
   */
  triggerPreset(preset: VfxPresetId, x: number, y: number, aimAngle = -0.25) {
    switch (preset) {
      case 'plasma_spears':
        this.spawnMuzzleBlast(x, y, aimAngle, '#ef4444', '#fef08a', 1.25);
        this.spawnPlasmaSpearVolley(x, y, aimAngle, 6, '#ef4444', '#fff5f5');
        break;
      case 'infernal_strike':
        this.spawnGroundStrike(x, y, 118, '#dc2626', '#fbbf24', true);
        break;
      case 'crimson_comet':
        this.spawnMuzzleBlast(x, y, aimAngle, '#f43f5e', '#ffffff', 1.4);
        this.spawnPlasmaSpearVolley(x, y, aimAngle, 3, '#e11d48', '#fff1f2');
        break;
      case 'arc_overload':
        this.spawnGroundStrike(x, y, 95, '#0284c7', '#7dd3fc', true);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
          this.spawnDarkCoreLightning(
            x,
            y - 10,
            x + Math.cos(a) * 140,
            y + Math.sin(a) * 90,
            '#082f49',
            '#e0f2fe',
            '#38bdf8',
            7,
            0.28
          );
        }
        break;
      case 'chest_supernova':
        this.spawnChestBurst(x, y, true);
        break;
      case 'blood_execution':
        this.spawnGroundStrike(x, y, 76, '#991b1b', '#f87171', false);
        this.spawnMuzzleBlast(x, y, aimAngle, '#dc2626', '#fca5a5', 1.5);
        break;
    }
  }

  /**
   * Realistic volumetric flamethrower stream plumes (pressurized white-gold ignition -> orange curl -> crimson smoke).
   */
  spawnFlameStreamPuff(x: number, y: number, angle: number, speed: number, level = 1) {
    const count = 2 + (level >= 4 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const s = this.allocSpark();
      const spread = (Math.random() - 0.5) * (0.2 + level * 0.02);
      const spd = speed * (0.82 + Math.random() * 0.36);
      s.active = true;
      s.x = x + Math.cos(angle) * 6;
      s.y = y + Math.sin(angle) * 6;
      s.z = 11 + Math.random() * 4;
      s.prevX = s.x;
      s.prevY = s.y;
      s.prevZ = s.z;
      s.vx = Math.cos(angle + spread) * spd;
      s.vy = Math.sin(angle + spread) * spd;
      s.vz = 14 + Math.random() * 28;
      s.length = 14 + Math.random() * 14 + level * 2.5;
      s.width = 9 + Math.random() * 8 + level * 1.6;
      s.life = 0.38 + Math.random() * 0.22;
      s.maxLife = s.life;
      s.color = i === 0 ? '#f97316' : '#dc2626';
      s.coreColor = level >= 5 ? '#ffffff' : '#fef08a';
      s.kind = 'flame_plume';
      s.gravity = -35; // hot fire rises gently!
      s.drag = 0.935;
      s.emitSubSparks = Math.random() < 0.35;
      s.subTimer = 0.04;
      s.seed = Math.random() * 100;
    }
  }

  /**
   * Upward water droplet splash when hunter or creatures step near/through puddles.
   */
  spawnWaterSplash(x: number, y: number, color = '#93c5fd', count = 5, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const s = this.allocSpark();
      const ang = Math.random() * Math.PI * 2;
      const spd = (26 + Math.random() * 68) * speedScale;
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 10;
      s.y = y + (Math.random() - 0.5) * 6;
      s.z = 1;
      s.prevX = s.x;
      s.prevY = s.y;
      s.prevZ = 1;
      s.vx = Math.cos(ang) * spd;
      s.vy = Math.sin(ang) * spd * 0.55;
      s.vz = (115 + Math.random() * 125) * speedScale; // pops briskly upward!
      s.length = 4.5 + Math.random() * 3.5;
      s.width = 1.8 + Math.random() * 1.4;
      s.life = 0.34 + Math.random() * 0.2;
      s.maxLife = s.life;
      s.color = color;
      s.coreColor = '#f8fafc';
      s.kind = 'water_drop';
      s.gravity = 560;
      s.drag = 0.97;
      s.emitSubSparks = false;
      s.subTimer = 0;
      s.seed = Math.random() * 100;
    }
  }

  update(dt: number) {
    for (let i = 0; i < this.capacity; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }

      s.prevX = s.x;
      s.prevY = s.y;
      s.prevZ = s.z;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vz -= s.gravity * dt;
      s.z += s.vz * dt;
      if (s.z < 0) {
        s.z = 0;
        s.vz *= -0.3;
        s.vx *= 0.7;
        s.vy *= 0.7;
      }
      const damp = Math.pow(s.drag, dt * 60);
      s.vx *= damp;
      s.vy *= damp;

      // Sub-particle emitter: flying spears & parent sparks continuously shed trailing ember micro-shards!
      if (s.emitSubSparks) {
        s.subTimer -= dt;
        if (s.subTimer <= 0) {
          s.subTimer = s.kind === 'spear_bolt' ? 0.022 : 0.048;
          const sub = this.allocSpark();
          sub.active = true;
          sub.x = s.x + (Math.random() - 0.5) * 6;
          sub.y = s.y + (Math.random() - 0.5) * 6;
          sub.z = s.z;
          sub.prevX = sub.x;
          sub.prevY = sub.y;
          sub.prevZ = sub.z;
          sub.vx = -s.vx * 0.14 + (Math.random() - 0.5) * 75;
          sub.vy = -s.vy * 0.14 + (Math.random() - 0.5) * 75;
          sub.vz = 20 + Math.random() * 55;
          sub.length = 4 + Math.random() * 5;
          sub.width = 1.4 + Math.random() * 1.1;
          sub.life = 0.18 + Math.random() * 0.16;
          sub.maxLife = sub.life;
          sub.color = s.color;
          sub.coreColor = s.coreColor;
          sub.kind = 'ember_shard';
          sub.gravity = 190;
          sub.drag = 0.92;
          sub.emitSubSparks = false;
          sub.subTimer = 0;
          sub.seed = Math.random() * 100;
        }
      }
    }

    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }

    for (let i = this.craters.length - 1; i >= 0; i--) {
      this.craters[i].life -= dt;
      this.craters[i].heatLife = Math.max(0, this.craters[i].heatLife - dt);
      if (this.craters[i].life <= 0) this.craters.splice(i, 1);
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      this.bursts[i].life -= dt;
      if (this.bursts[i].life <= 0) this.bursts.splice(i, 1);
    }
  }

  /**
   * Renders 3D Sunken Ground Deformation Craters (raised displaced rim + deep shadowed concave bowl
   * + lower lit slope + fading molten pit floor — ZERO ugly flat radial lines!).
   */
  renderGroundLayer(ctx: CanvasRenderingContext2D) {
    if (this.craters.length === 0) return;
    ctx.save();
    for (const c of this.craters) {
      const alpha = Math.max(0, Math.min(1, c.life / Math.min(1.8, c.maxLife)));
      const heatAlpha = Math.max(0, Math.min(1, c.heatLife / 1.4));

      ctx.save();
      ctx.translate(c.x, c.y);

      const traceRim = (scaleX: number, scaleY: number, offY = 0) => {
        ctx.beginPath();
        for (let i = 0; i < c.rimVertices.length; i++) {
          const v = c.rimVertices[i];
          const px = Math.cos(v.ang) * c.rx * scaleX * v.mult;
          const py = Math.sin(v.ang) * c.ry * scaleY * v.mult + offY;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      // 1. Displaced outer raised earth mound rim (casts slight outer shadow below)
      ctx.globalAlpha = alpha * 0.56;
      ctx.fillStyle = '#090607';
      traceRim(1.22, 1.24, 3);
      ctx.fill();

      ctx.globalAlpha = alpha * 0.85;
      const rimGrad = ctx.createLinearGradient(0, -c.ry * 1.15, 0, c.ry * 1.15);
      rimGrad.addColorStop(0, '#4a3a32'); // top raised mound catches overhead light
      rimGrad.addColorStop(0.55, '#2b201c');
      rimGrad.addColorStop(1, '#140e0d'); // bottom rim falls into shadow
      ctx.fillStyle = rimGrad;
      traceRim(1.16, 1.16, 0);
      ctx.fill();

      // 2. Recessed 3D concave sunken crater bowl (inverted shading = true sunken depth!)
      ctx.save();
      traceRim(0.95, 0.94, 0);
      ctx.clip();

      // Upper inner crater wall = deep shadow; lower inner slope = catches angled top light!
      const bowlGrad = ctx.createLinearGradient(0, -c.ry, 0, c.ry);
      bowlGrad.addColorStop(0, '#040203'); // overhanging north cliff in pitch shadow
      bowlGrad.addColorStop(0.38, '#120b0b');
      bowlGrad.addColorStop(0.76, '#382a24'); // sunlit southern inner crater wall!
      bowlGrad.addColorStop(1, '#4c3a31');
      ctx.globalAlpha = alpha * 0.96;
      ctx.fillStyle = bowlGrad;
      ctx.fillRect(-c.rx * 1.3, -c.ry * 1.3, c.rx * 2.6, c.ry * 2.6);

      // Stepped inner recessed terrace floor shifted downward by 3D depth offset
      ctx.globalAlpha = alpha * 0.82;
      ctx.fillStyle = '#080506';
      traceRim(0.62, 0.56, c.depth * 0.42);
      ctx.fill();

      // Soft glowing molten sediment deep inside the sunken pit (fades smoothly to scorched earth)
      if (heatAlpha > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        const pitGrad = ctx.createRadialGradient(0, c.depth * 0.35, 2, 0, c.depth * 0.35, c.rx * 0.65);
        pitGrad.addColorStop(0, `rgba(255, 238, 195, ${heatAlpha * 0.72})`);
        pitGrad.addColorStop(0.45, c.glowColor + '66');
        pitGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pitGrad;
        ctx.fillRect(-c.rx, -c.ry, c.rx * 2, c.ry * 2);
      }
      ctx.restore();

      // 3. Subtle crisp bevel highlight along lower outer crater edge to reinforce sunken rim
      ctx.globalAlpha = alpha * 0.34;
      ctx.strokeStyle = '#735b4e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, c.ry * 0.05, c.rx * 0.96, c.ry * 0.94, 0, 0.25, Math.PI - 0.25);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Renders all additive Hollywood spikes, dark-core lightning, plasma spears, dust plumes, and ember shards!
   */
  renderForegroundLayer(ctx: CanvasRenderingContext2D, timeSec: number) {
    ctx.save();

    // 1. Non-Additive Physical Debris: Swept Dust Plumes, 3D Soil Chunks & Sparkling Upward Water Splash Drops
    for (let i = 0; i < this.capacity; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      if (s.kind === 'dust_plume') {
        const alpha = Math.max(0, Math.min(1, s.life / s.maxLife));
        const ang = Math.atan2(s.vy - s.vz * 0.35, s.vx);
        ctx.save();
        ctx.translate(s.x, s.y - s.z);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha * 0.46;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(s.length * 0.5, 0);
        ctx.quadraticCurveTo(0, -s.width * 0.8, -s.length * 0.7, -s.width * 0.25);
        ctx.lineTo(-s.length * 0.9, 0);
        ctx.lineTo(-s.length * 0.7, s.width * 0.25);
        ctx.quadraticCurveTo(0, s.width * 0.8, s.length * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (s.kind === 'soil_chunk') {
        const alpha = Math.max(0, Math.min(1, s.life / s.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha * 0.4;
        ctx.fillStyle = '#050304';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 2, s.width * 0.8, s.width * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.95;
        ctx.translate(s.x, s.y - s.z);
        ctx.rotate(s.seed + (1 - alpha) * 8);
        ctx.fillStyle = s.color;
        ctx.fillRect(-s.width * 0.5, -s.width * 0.5, s.width, s.width * 0.85);
        ctx.fillStyle = s.coreColor;
        ctx.fillRect(-s.width * 0.4, -s.width * 0.45, s.width * 0.55, s.width * 0.35);
        ctx.restore();
      } else if (s.kind === 'water_drop') {
        const alpha = Math.max(0, Math.min(1, s.life / s.maxLife));
        const ang = Math.atan2(s.vy - s.vz * 0.72, s.vx);
        ctx.save();
        ctx.translate(s.x, s.y - s.z);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha * 0.88;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(s.length * 0.65, 0);
        ctx.quadraticCurveTo(0, -s.width, -s.length * 0.65, 0);
        ctx.quadraticCurveTo(0, s.width, s.length * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = alpha * 0.95;
        ctx.fillStyle = s.coreColor;
        ctx.fillRect(0, -0.7, s.length * 0.38, 1.4);
        ctx.restore();
      }
    }

    // 2. Angular Ground-Impact Energy Spikes (Reference Image 3!)
    for (const b of this.bursts) {
      const alpha = Math.max(0, Math.min(1, b.life / b.maxLife));
      const expand = 0.42 + (1 - alpha) * 0.82;
      ctx.save();
      ctx.translate(b.x, b.y);

      // Additive radiant flash core at ground contact
      ctx.globalCompositeOperation = 'lighter';
      const glowR = b.radius * 0.55 * (0.6 + alpha * 0.6);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
      grad.addColorStop(0, `rgba(255, 250, 235, ${alpha * 0.95})`);
      grad.addColorStop(0.35, b.color + 'bb');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Razor-sharp directional energy shards bursting outward
      for (const sp of b.spikes) {
        const len = sp.len * expand;
        const w = sp.width * alpha;
        ctx.save();
        ctx.rotate(sp.angle);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(0, -w * 0.55);
        ctx.lineTo(len, 0);
        ctx.lineTo(0, w * 0.55);
        ctx.closePath();
        ctx.fill();

        // Blazing inner core or dark obsidian-rimmed flame blade (Reference Image 3 look!)
        ctx.globalCompositeOperation = sp.darkCore ? 'source-over' : 'lighter';
        ctx.fillStyle = sp.darkCore ? '#120508' : b.coreColor;
        ctx.beginPath();
        ctx.moveTo(4, -w * 0.28);
        ctx.lineTo(len * 0.72, 0);
        ctx.lineTo(4, w * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 3. Tapered Dark-Core Molten Lightning Bolts (thick at impact base, whip-thin at top!)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const bolt of this.lightnings) {
      const alpha = Math.max(0, Math.min(1, bolt.life / bolt.maxLife));
      const pts = bolt.points;
      if (pts.length < 2) continue;
      ctx.save();
      for (let i = 0; i < pts.length - 1; i++) {
        const segT = (i + 1) / (pts.length - 1); // 0.14 at sky tip -> 1.0 at ground impact!
        const taper = 0.25 + segT * 0.95;
        const w = bolt.width * taper * (0.45 + alpha * 0.55);

        // Wide additive crimson/electric bloom
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.62;
        ctx.strokeStyle = bolt.outerColor;
        ctx.lineWidth = w * 2.25;
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
        ctx.stroke();

        // Blazing molten gold/white inner rim
        ctx.globalAlpha = alpha * 0.98;
        ctx.strokeStyle = bolt.rimColor;
        ctx.lineWidth = w * 1.18;
        ctx.stroke();

        // High-contrast obsidian black core
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alpha * 0.96;
        ctx.strokeStyle = bolt.coreColor;
        ctx.lineWidth = Math.max(1.8, w * 0.56);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Additive Plasma Spears, Realistic Flamethrower Plumes, Turbulent Wisps, & Diamond Ember Shards
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.capacity; i++) {
      const s = this.sparks[i];
      if (!s.active || s.kind === 'dust_plume' || s.kind === 'soil_chunk' || s.kind === 'water_drop') continue;
      const alpha = Math.max(0, Math.min(1, s.life / s.maxLife));
      const ang = Math.atan2(s.vy - s.vz * 0.35, s.vx);

      if (s.kind === 'spear_bolt') {
        renderCinematicSpearProjectile(ctx, s.x, s.y - s.z, ang, s.length, s.width, s.color, s.coreColor, timeSec + s.seed, alpha);
      } else if (s.kind === 'flame_plume') {
        // Realistic turbulent expanding fire plume: white-gold nozzle core -> roaring orange curl -> smoky crimson tip!
        const age = 1 - alpha;
        const expand = 0.65 + age * 1.45;
        const len = s.length * expand;
        const w = s.width * (0.55 + age * 0.95);
        const curl = Math.sin(timeSec * 18 + s.seed) * w * 0.35;
        ctx.save();
        ctx.translate(s.x, s.y - s.z);
        ctx.rotate(ang);
        // Trailing charcoal smoke wisps as flame cools
        if (age > 0.45) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = (age - 0.45) * alpha * 0.85;
          ctx.fillStyle = '#1f1614';
          ctx.beginPath();
          ctx.moveTo(len * 0.2, curl * 0.5);
          ctx.quadraticCurveTo(-len * 0.35, -w * 0.95 + curl, -len * 0.95, curl * 0.3);
          ctx.quadraticCurveTo(-len * 0.35, w * 0.95 + curl, len * 0.2, curl * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.globalCompositeOperation = 'lighter';
        }
        // Outer roaring crimson-orange flame tongue
        ctx.globalAlpha = alpha * 0.68;
        ctx.fillStyle = age < 0.42 ? '#f97316' : '#b91c1c';
        ctx.beginPath();
        ctx.moveTo(len * 0.55, 0);
        ctx.quadraticCurveTo(0, -w * 0.9 + curl, -len * 0.78, curl * 0.4);
        ctx.quadraticCurveTo(0, w * 0.9 + curl, len * 0.55, 0);
        ctx.closePath();
        ctx.fill();
        // Incandescent white-yellow combustion core near ignition
        if (alpha > 0.32) {
          ctx.globalAlpha = (alpha - 0.22) * 0.95;
          ctx.fillStyle = s.coreColor;
          ctx.beginPath();
          ctx.moveTo(len * 0.42, 0);
          ctx.quadraticCurveTo(0, -w * 0.42 + curl * 0.5, -len * 0.42, 0);
          ctx.quadraticCurveTo(0, w * 0.42 + curl * 0.5, len * 0.42, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (s.kind === 'plasma_wisp') {
        ctx.save();
        ctx.translate(s.x, s.y - s.z);
        ctx.rotate(ang);
        const len = s.length * (0.65 + alpha * 0.55);
        const w = s.width * alpha;
        ctx.globalAlpha = alpha * 0.78;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(len * 0.45, 0);
        ctx.quadraticCurveTo(0, -w * 0.9, -len, 0);
        ctx.quadraticCurveTo(0, w * 0.9, len * 0.45, 0);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha * 0.95;
        ctx.fillStyle = s.coreColor;
        ctx.beginPath();
        ctx.moveTo(len * 0.35, 0);
        ctx.lineTo(-len * 0.45, -w * 0.32);
        ctx.lineTo(-len * 0.55, 0);
        ctx.lineTo(-len * 0.45, w * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        // Razor diamond ember shard (Reference Image 2 glowing angular spark flecks!)
        ctx.save();
        ctx.translate(s.x, s.y - s.z);
        ctx.rotate(ang);
        const len = Math.max(4, s.length * (0.55 + alpha * 0.6));
        const w = Math.max(1.2, s.width * alpha);
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(len * 0.65, 0);
        ctx.lineTo(0, -w);
        ctx.lineTo(-len * 0.85, 0);
        ctx.lineTo(0, w);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.coreColor;
        ctx.fillRect(-len * 0.15, -w * 0.35, len * 0.48, Math.max(1, w * 0.7));
        ctx.restore();
      }
    }

    ctx.restore();
  }
}

/**
 * Shared Hollywood Plasma Spear / Comet Projectile Renderer (Reference Images 1 & 2!)
 * Used by BOTH gameplay projectiles in HellfallEngine AND the interactive VFX Studio!
 * Zero cartoon balls — sharp arrowhead tip, blazing white-hot spine, turbulent flame sheath!
 */
export function renderCinematicSpearProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  primaryColor: string,
  coreColor = '#fff7ed',
  timePhase = 0,
  alpha = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';

  const flicker = 0.88 + Math.sin(timePhase * 34) * 0.14;
  const tail = length * flicker;
  const halfW = width * 0.5;

  // 1. Soft elongated outer heat aura ribbon
  ctx.globalAlpha = alpha * 0.34;
  ctx.fillStyle = primaryColor;
  ctx.beginPath();
  ctx.moveTo(halfW * 2.2, 0);
  ctx.quadraticCurveTo(-tail * 0.25, -halfW * 2.1, -tail * 1.15, 0);
  ctx.quadraticCurveTo(-tail * 0.25, halfW * 2.1, halfW * 2.2, 0);
  ctx.closePath();
  ctx.fill();

  // 2. Jagged turbulent energy sheath + sharp arrowhead barbs (Reference Image 1!)
  const w1 = Math.sin(timePhase * 28) * halfW * 0.35;
  const w2 = Math.cos(timePhase * 22) * halfW * 0.3;
  ctx.globalAlpha = alpha * 0.88;
  ctx.fillStyle = primaryColor;
  ctx.beginPath();
  ctx.moveTo(halfW * 2.4, 0); // blazing spear tip
  ctx.lineTo(0, -halfW * 1.25); // upper barb
  ctx.lineTo(-halfW * 0.8, -halfW * 0.55);
  ctx.lineTo(-tail * 0.45, -halfW * 0.72 + w1);
  ctx.lineTo(-tail * 0.95, 0);
  ctx.lineTo(-tail * 0.45, halfW * 0.72 + w2);
  ctx.lineTo(-halfW * 0.8, halfW * 0.55);
  ctx.lineTo(0, halfW * 1.25); // lower barb
  ctx.closePath();
  ctx.fill();

  // 3. Blazing incandescent white-hot inner spearhead & spine (Reference Image 2!)
  ctx.globalAlpha = alpha * 0.98;
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.moveTo(halfW * 1.9, 0);
  ctx.lineTo(-halfW * 0.1, -halfW * 0.55);
  ctx.lineTo(-tail * 0.68, 0);
  ctx.lineTo(-halfW * 0.1, halfW * 0.55);
  ctx.closePath();
  ctx.fill();

  // 4. Tiny floating ember diamond flecks shedding around the wake
  ctx.fillStyle = coreColor;
  ctx.globalAlpha = alpha * 0.78;
  const fx1 = -tail * 0.38;
  const fy1 = -halfW * 1.15 + w1;
  ctx.fillRect(fx1, fy1, 3, 1.5);
  ctx.fillRect(-tail * 0.62, halfW * 0.95 + w2, 2.5, 1.5);

  ctx.restore();
}

/**
 * Renders a high-energy continuous tracking laser beam (additive chromatic aura + pulsing core
 * + white-hot filament + sizzling hexagonal impact flare at target contact!).
 */
export function renderCinematicLaserBeam(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  primaryColor: string,
  secondaryColor: string,
  timeSec: number,
  power = 1
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const pulse = 0.85 + Math.sin(timeSec * 48 + x2 * 0.1) * 0.22;
  const w = (3.4 + power * 1.4) * pulse;

  // 1. Wide outer bloom
  ctx.globalAlpha = 0.34;
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = w * 3.4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // 2. Vibrant chromatic laser sheath
  ctx.globalAlpha = 0.86;
  ctx.strokeStyle = secondaryColor;
  ctx.lineWidth = w * 1.45;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // 3. Blazing incandescent white inner core
  ctx.globalAlpha = 0.98;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.4, w * 0.55);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // 4. Sizzling cross-star impact flare at enemy lock point (no flat circles!)
  const flareLen = (11 + power * 4) * pulse;
  ctx.translate(x2, y2);
  ctx.rotate(timeSec * 5.2);
  ctx.fillStyle = primaryColor;
  ctx.globalAlpha = 0.82;
  for (let k = 0; k < 4; k++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(flareLen, 0);
    ctx.lineTo(0, -2.2);
    ctx.lineTo(-flareLen, 0);
    ctx.lineTo(0, 2.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.98;
  ctx.fillRect(-2.5, -2.5, 5, 5);
  ctx.restore();
}

