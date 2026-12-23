import { biomeAllowsTrees, pickPropKindForBiome } from './rules';
import { getAtlasGroundTile, getAtlasSceneryProp, getRealisticTerrainBank, isAtlasReady } from './spriteAtlas';
import { BiomeDefinition } from './types';

export const CHUNK_SIZE = 512;
const PIXEL_STEP = 4; // crisp 2.5D pixel-art tile resolution inside each chunk

export interface WorldProp {
  id: string;
  x: number;
  y: number; // ground foot Y (used for 2.5D depth sorting)
  radius: number; // solid collision radius
  kind: 'bio_tree' | 'buried_rock' | 'ribcage' | 'altar' | 'torch' | 'ruin_pillar' | 'destructible';
  variant: number;
  scale: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  destructibleType?: 'crate' | 'barrel' | 'chest';
  chestTier?: 'demonic' | 'legendary';
  opened?: boolean;
}

export interface WorldLightSource {
  x: number;
  y: number;
  radius: number;
  color: string;
  flickerPhase: number;
}

export interface WaterPuddle {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotation: number;
  lobes: Array<{ ox: number; oy: number; rx: number; ry: number }>;
  isLava: boolean;
  seed: number;
}

export interface WorldChunk {
  cx: number;
  cy: number;
  key: string;
  groundCanvas: HTMLCanvasElement;
  props: WorldProp[];
  puddles: WaterPuddle[];
  lights: WorldLightSource[];
  lastUsedFrame: number;
}

// Fast deterministic hash for infinite procedural coordinates
function hash2d(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2d(xi, yi, seed);
  const b = hash2d(xi + 1, yi, seed);
  const c = hash2d(xi, yi + 1, seed);
  const d = hash2d(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number): number {
  return (
    smoothNoise(x, y, seed) * 0.58 +
    smoothNoise(x * 2.07, y * 2.07, seed + 31) * 0.28 +
    smoothNoise(x * 4.13, y * 4.13, seed + 97) * 0.14
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class ProceduralWorld {
  private biome: BiomeDefinition;
  private seed: number;
  private chunks = new Map<string, WorldChunk>();
  private propCache = new Map<string, HTMLCanvasElement>();
  private bakedWithAtlas = false;

  constructor(biome: BiomeDefinition, seed = 1337) {
    this.biome = biome;
    this.seed = seed;
  }

  setBiome(biome: BiomeDefinition, seed: number) {
    this.biome = biome;
    this.seed = seed;
    this.chunks.clear();
    this.propCache.clear();
    this.bakedWithAtlas = isAtlasReady();
  }

  getActiveChunks(camX: number, camY: number, viewW: number, viewH: number, frame: number): WorldChunk[] {
    // Auto-rebake terrain chunks once the Nano Banana seamless ground texture finishes loading
    if (!this.bakedWithAtlas && isAtlasReady()) {
      this.chunks.clear();
      this.bakedWithAtlas = true;
    }

    const minCx = Math.floor((camX - viewW * 0.58) / CHUNK_SIZE);
    const maxCx = Math.floor((camX + viewW * 0.58) / CHUNK_SIZE);
    const minCy = Math.floor((camY - viewH * 0.58) / CHUNK_SIZE);
    const maxCy = Math.floor((camY + viewH * 0.58) / CHUNK_SIZE);

    const visible: WorldChunk[] = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = `${cx},${cy}`;
        let chunk = this.chunks.get(key);
        if (!chunk) {
          chunk = this.generateChunk(cx, cy, frame);
          this.chunks.set(key, chunk);
        }
        chunk.lastUsedFrame = frame;
        visible.push(chunk);
      }
    }

    // Unload far chunks to maintain bounded memory across infinite exploration
    if (this.chunks.size > 36) {
      for (const [key, ch] of this.chunks.entries()) {
        if (frame - ch.lastUsedFrame > 180) {
          this.chunks.delete(key);
        }
      }
    }

    return visible;
  }

  getNearbyProps(x: number, y: number): WorldProp[] {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cy = Math.floor(y / CHUNK_SIZE);
    const result: WorldProp[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ch = this.chunks.get(`${cx + dx},${cy + dy}`);
        if (ch) {
          for (const p of ch.props) {
            if (!p.destroyed) result.push(p);
          }
        }
      }
    }
    return result;
  }

  getNearbyPuddles(x: number, y: number): WaterPuddle[] {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cy = Math.floor(y / CHUNK_SIZE);
    const result: WaterPuddle[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ch = this.chunks.get(`${cx + dx},${cy + dy}`);
        if (ch) {
          for (const p of ch.puddles) result.push(p);
        }
      }
    }
    return result;
  }

  private generateChunk(cx: number, cy: number, frame: number): WorldChunk {
    const canvas = document.createElement('canvas');
    canvas.width = CHUNK_SIZE;
    canvas.height = CHUNK_SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;

    const b = this.biome;
    const worldOx = cx * CHUNK_SIZE;
    const worldOy = cy * CHUNK_SIZE;
    const groundTile = getAtlasGroundTile();
    const terrainBank = getRealisticTerrainBank();

    // 1. Realistic Seamless Terrain per Biome (ALL 8 biomes built on crisp realistic textures + distinct biome grading!)
    const grid = 128;
    const small = document.createElement('canvas');
    small.width = grid;
    small.height = grid;
    const sctx = small.getContext('2d')!;
    const img = sctx.createImageData(grid, grid);
    const data = img.data;

    const [baseR, baseG, baseB] = hexToRgb(b.groundBase);
    const [altR, altG, altB] = hexToRgb(b.groundAlt);
    const [patR, patG, patB] = hexToRgb(b.groundPatch);
    const [pudR, pudG, pudB] = hexToRgb(b.puddleColor);
    const [mosR, mosG, mosB] = hexToRgb(b.mossColor);
    const [fisR, fisG, fisB] = hexToRgb(b.fissureColor);

    const style = b.terrainStyle;
    let realisticTile: CanvasImageSource | null = null;
    if (terrainBank) {
      if (style === 'gothic_cobble' || style === 'void_slate') {
        realisticTile = terrainBank.gothicStone;
      } else if (style === 'iron_plating') {
        realisticTile = terrainBank.steampunkIron;
      } else if (style === 'basalt_lava' || style === 'flesh_membrane') {
        realisticTile = terrainBank.volcanicBasalt;
      } else {
        realisticTile = terrainBank.forestFloor;
      }
    } else if (groundTile && (style === 'mossy_loam' || style === 'ash_trench')) {
      realisticTile = groundTile;
    }

    const usePhotoTexture = Boolean(realisticTile);
    if (usePhotoTexture && realisticTile) {
      ctx.imageSmoothingEnabled = true;
      const half = CHUNK_SIZE / 2;
      for (let qy = 0; qy < 2; qy++) {
        const globalQy = cy * 2 + qy;
        const flipY = ((globalQy & 1) === 1) ? -1 : 1;
        for (let qx = 0; qx < 2; qx++) {
          const globalQx = cx * 2 + qx;
          const flipX = ((globalQx & 1) === 1) ? -1 : 1;
          ctx.save();
          ctx.translate(qx * half + half / 2, qy * half + half / 2);
          ctx.scale(flipX, flipY);
          ctx.drawImage(realisticTile, -half / 2, -half / 2, half, half);
          ctx.restore();
        }
      }
      // Subtle dark grounding wash so bright-rimmed creatures and projectiles read unmistakably against realistic ground
      ctx.fillStyle = style === 'basalt_lava' ? 'rgba(12, 8, 9, 0.22)' : 'rgba(10, 10, 14, 0.28)';
      ctx.fillRect(0, 0, CHUNK_SIZE, CHUNK_SIZE);
      ctx.imageSmoothingEnabled = false;
    }

    const baseOverlayAlpha = !usePhotoTexture
      ? 255
      : style === 'iron_plating' || style === 'gothic_cobble' || style === 'basalt_lava'
      ? 72
      : style === 'mossy_loam'
      ? 88
      : 112;

    for (let gy = 0; gy < grid; gy++) {
      const worldY = worldOy + gy * PIXEL_STEP;
      const wy = worldY * 0.0044;
      for (let gx = 0; gx < grid; gx++) {
        const worldX = worldOx + gx * PIXEL_STEP;
        const wx = worldX * 0.0044;
        const elev = fbm(wx, wy, this.seed);
        const moisture = smoothNoise(wx * 1.45 + 19.3, wy * 1.45 - 8.7, this.seed + 211);
        const grain = hash2d(cx * grid + gx, cy * grid + gy, this.seed + 911);

        let r = baseR + (altR - baseR) * Math.min(1, elev * 1.2);
        let g = baseG + (altG - baseG) * Math.min(1, elev * 1.2);
        let bl = baseB + (altB - baseB) * Math.min(1, elev * 1.2);
        let alpha = baseOverlayAlpha;

        if (style === 'gothic_cobble') {
          // Weathered blue-slate gothic crypt flagstones with beveled mortar joints
          const row = Math.floor(gy / 10);
          const col = Math.floor((gx + (row % 2) * 7) / 14);
          const lx = (gx + (row % 2) * 7) % 14;
          const ly = gy % 10;
          const stoneTint = (hash2d(cx * 20 + col, cy * 20 + row, this.seed + 55) - 0.5) * 28;
          r += stoneTint;
          g += stoneTint * 1.05;
          bl += stoneTint * 1.2;
          if (lx === 0 || ly === 0) {
            r *= 0.42;
            g *= 0.44;
            bl *= 0.5;
          } else if (lx === 1 || ly === 1) {
            r += 14;
            g += 17;
            bl += 24;
          }
          if (moisture > 0.68 && lx < 2) {
            r += (mosR - r) * 0.55;
            g += (mosG - g) * 0.55;
            bl += (mosB - bl) * 0.55;
          }
        } else if (style === 'iron_plating') {
          // Riveted Steampunk iron floor panels, rust bands, and drainage seams
          const px = gx % 16;
          const py = gy % 16;
          const plateVar = (hash2d(cx * 10 + Math.floor(gx / 16), cy * 10 + Math.floor(gy / 16), this.seed + 77) - 0.5) * 24;
          r += plateVar;
          g += plateVar * 0.9;
          bl += plateVar * 0.85;
          if (px === 0 || py === 0) {
            r *= 0.36;
            g *= 0.34;
            bl *= 0.34;
          } else if ((px === 2 || px === 14) && (py === 2 || py === 14)) {
            // Iron rivets
            r += 34;
            g += 28;
            bl += 20;
          } else if (px >= 6 && px <= 10 && py % 2 === 0 && moisture > 0.58) {
            // Brass ventilation grate slats
            r *= 0.48;
            g *= 0.4;
            bl *= 0.34;
          }
          if (moisture > 0.64) {
            const rust = Math.min(1, (moisture - 0.64) * 3.2);
            r += (patR - r) * rust * 0.8;
            g += (patG - g) * rust * 0.8;
            bl += (patB - bl) * rust * 0.8;
          }
        } else if (style === 'flesh_membrane') {
          // Sinewy crimson muscle striations & pale cartilage bone ridges
          const wave = Math.sin(wx * 14 + Math.sin(wy * 11) * 2.2);
          const vein = Math.abs(Math.sin(wx * 9 - wy * 13 + elev * 5));
          r += wave * 18;
          g += wave * 5;
          bl += wave * 7;
          if (vein < 0.08) {
            r += (fisR - r) * 0.72;
            g += (fisG - g) * 0.72;
            bl += (fisB - bl) * 0.72;
          } else if (elev > 0.72) {
            // Exposed ivory cartilage ridge
            r += (156 - r) * 0.5;
            g += (138 - g) * 0.5;
            bl += (126 - bl) * 0.5;
          }
        } else if (style === 'basalt_lava') {
          // Hexagonal volcanic basalt islands split by glowing incandescent magma seams
          const seam = Math.abs(fbm(wx * 2.2 + 4.1, wy * 2.2 - 3.3, this.seed + 811) - 0.5);
          if (seam < 0.048) {
            const heat = 1 - seam / 0.048;
            r = 215 + heat * 40;
            g = 72 + heat * 155;
            bl = 14 + heat * 65;
          } else if (seam < 0.085) {
            r = 76;
            g = 24;
            bl = 16;
          } else if (grain > 0.84) {
            r *= 0.74;
            g *= 0.72;
            bl *= 0.72;
          }
        } else if (style === 'void_slate') {
          // Deep obsidian-violet slate with glowing arcane concentric crater rings
          const ringDist = Math.hypot((gx - 64) / 52, (gy - 64) / 52);
          const ring = Math.abs((ringDist * 3.5) % 1 - 0.5);
          if (ring < 0.045 && moisture > 0.48) {
            r += (fisR - r) * 0.65;
            g += (fisG - g) * 0.65;
            bl += (fisB - bl) * 0.65;
          } else if (elev > 0.66) {
            r += (patR - r) * 0.65;
            g += (patG - g) * 0.65;
            bl += (patB - bl) * 0.65;
          }
        } else if (style === 'blood_bog') {
          // Crimson peat bog with saturated arterial mud channels
          if (moisture > 0.54) {
            const pt = Math.min(1, (moisture - 0.54) * 3.1);
            r += (patR - r) * pt;
            g += (patG - g) * pt;
            bl += (patB - bl) * pt;
          }
          if (moisture > 0.72) {
            const lt = Math.min(1, (moisture - 0.72) * 4.5);
            r += (pudR - r) * lt * 0.85;
            g += (pudG - g) * lt * 0.85;
            bl += (pudB - bl) * lt * 0.85;
          }
        } else {
          // mossy_loam (Floresta Biológica) & ash_trench (Planície de Cadáveres)
          if (moisture > 0.55) {
            const pt = Math.min(1, (moisture - 0.55) * 3.0);
            r += (patR - r) * pt;
            g += (patG - g) * pt;
            bl += (patB - bl) * pt;
            alpha = Math.max(alpha, Math.round(135 + pt * 70));
          }
          if (elev > 0.68) {
            r += (mosR - r) * 0.55;
            g += (mosG - g) * 0.55;
            bl += (mosB - bl) * 0.55;
            alpha = Math.max(alpha, 165);
          } else if (elev < 0.28) {
            r *= 0.55;
            g *= 0.55;
            bl *= 0.55;
          }
        }

        if (!usePhotoTexture && grain > 0.88) {
          r *= 0.82;
          g *= 0.82;
          bl *= 0.82;
        }

        const idx = (gy * grid + gx) * 4;
        data[idx] = Math.max(0, Math.min(255, r)) | 0;
        data[idx + 1] = Math.max(0, Math.min(255, g)) | 0;
        data[idx + 2] = Math.max(0, Math.min(255, bl)) | 0;
        data[idx + 3] = alpha;
      }
    }
    sctx.putImageData(img, 0, 0);
    ctx.drawImage(small, 0, 0, CHUNK_SIZE, CHUNK_SIZE);

    // 1.5 Biome-Specific Ground Architecture Details (planks in swamp, rail tracks in ruins, magma vents in lava, crypt paths)
    const lights: WorldLightSource[] = [];
    if (style === 'blood_bog') {
      // Sunken weathered wooden boardwalk planks across the crimson bog
      const plankY = 120 + Math.floor(hash2d(cx, cy, this.seed + 31) * 260);
      for (let px = 36; px < CHUNK_SIZE - 36; px += 22) {
        ctx.fillStyle = '#12080a';
        ctx.fillRect(px - 1, plankY - 1, 16, 36);
        ctx.fillStyle = '#3d241c';
        ctx.fillRect(px, plankY, 14, 34);
        ctx.fillStyle = '#543427';
        ctx.fillRect(px + 1, plankY + 1, 12, 4);
      }
    } else if (style === 'iron_plating') {
      // Continuous industrial rusted steam pipes aligned by column (cx) so pipes never cut off at chunk seams
      const pipeX = 88 + Math.floor(hash2d(cx, 17, this.seed + 59) * 320);
      ctx.fillStyle = '#141110';
      ctx.fillRect(pipeX - 4, 0, 18, CHUNK_SIZE);
      ctx.fillStyle = '#524034';
      ctx.fillRect(pipeX, 0, 10, CHUNK_SIZE);
      ctx.fillStyle = '#8a5d33';
      ctx.fillRect(pipeX + 2, 0, 3, CHUNK_SIZE);
    } else if (style === 'gothic_cobble') {
      // Subtle organic weathered mossy stone cracks (zero rectangular chunk seam borders!)
      ctx.strokeStyle = 'rgba(15, 23, 34, 0.35)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        const sx = Math.floor(hash2d(cx * 11 + k, cy * 19, this.seed + 71) * (CHUNK_SIZE - 90) + 45);
        const sy = Math.floor(hash2d(cx * 23, cy * 13 + k, this.seed + 73) * (CHUNK_SIZE - 90) + 45);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 18, sy + 9);
        ctx.lineTo(sx + 32, sy + 4);
        ctx.stroke();
      }
    }

    // 2. Interactive Reflective Water Areas & Puddles (splash droplets upward when walked near/over!)
    const puddles: WaterPuddle[] = [];
    const isOriginChunk = cx === 0 && cy === 0;
    const isLavaBiome = style === 'basalt_lava';

    const makePuddle = (id: string, px: number, py: number, rx: number, ry: number, seedVal: number): WaterPuddle => {
      const seedNum = seedVal * 100;
      const lobes = [
        { ox: -rx * 0.35, oy: ry * 0.12, rx: rx * 0.52, ry: ry * 0.55 },
        { ox: rx * 0.34, oy: -ry * 0.1, rx: rx * 0.48, ry: ry * 0.52 },
      ];
      // Bake seamless single-contour recessed wet shoreline directly into terrain canvas (zero overlapping circles!)
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = isLavaBiome ? 'rgba(18, 12, 14, 0.62)' : 'rgba(6, 10, 14, 0.46)';
      ctx.beginPath();
      const segs = 24;
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const rMod =
          1 +
          0.16 * Math.sin(a * 2 + seedNum) +
          0.1 * Math.cos(a * 3 - seedNum * 1.3) +
          0.05 * Math.sin(a * 5 + seedNum * 0.7);
        const vx = Math.cos(a) * (rx + 8) * rMod;
        const vy = Math.sin(a) * (ry + 6) * rMod;
        if (s === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      return {
        id,
        x: worldOx + px,
        y: worldOy + py,
        rx,
        ry,
        rotation: (seedVal - 0.5) * 0.4,
        lobes,
        isLava: false,
        seed: seedNum,
      };
    };

    // Guaranteed scenic water puddle right near spawn (west-southwest of ritual circle) for instant visual reflection & splash feedback!
    if (isOriginChunk) {
      puddles.push(makePuddle('origin_water_puddle', CHUNK_SIZE / 2 - 112, CHUNK_SIZE / 2 + 48, 56, 34, 0.37));
      puddles.push(makePuddle('origin_water_puddle_2', CHUNK_SIZE / 2 + 128, CHUNK_SIZE / 2 + 94, 48, 28, 0.71));
    }

    const puddleTarget = style === 'blood_bog' || style === 'gothic_cobble' ? 4 : 3;
    for (let i = 0; i < puddleTarget; i++) {
      const px = Math.floor(hash2d(cx * 17 + i * 5, cy * 23, this.seed + 419) * (CHUNK_SIZE - 140) + 70);
      const py = Math.floor(hash2d(cx * 29, cy * 13 + i * 7, this.seed + 431) * (CHUNK_SIZE - 140) + 70);
      const wx = worldOx + px;
      const wy = worldOy + py;
      if (Math.hypot(wx - 256, wy - 256) < 105) continue; // keep ritual circle center dry
      if (puddles.some((p) => Math.hypot(p.x - wx, p.y - wy) < 120)) continue;
      const sVal = hash2d(wx, wy, this.seed + 449);
      const rx = 38 + Math.floor(sVal * 42);
      const ry = Math.round(rx * (0.52 + (sVal * 0.16)));
      puddles.push(makePuddle(`${cx}_${cy}_pud_${i}`, px, py, rx, ry, sVal));
    }

    // 3. Biome-appropriate ground micro-decals (bones/moss tufts on soil biomes; oil stains/bolts/cracks on metal & stone)
    const hasEarthSoil = biomeAllowsTrees(b.id);
    const decalCount = 14;
    for (let i = 0; i < decalCount; i++) {
      const dx = Math.floor(hash2d(cx * 19 + i, cy * 23, this.seed + 301) * (CHUNK_SIZE - 32) + 16);
      const dy = Math.floor(hash2d(cx * 29, cy * 17 + i, this.seed + 307) * (CHUNK_SIZE - 32) + 16);
      const r = hash2d(dx, dy, this.seed + 313);
      if (!hasEarthSoil) {
        if (style === 'iron_plating') {
          // Subtle grease/oil smudge or brass bolts on iron floor (zero grass or loose bones!)
          ctx.fillStyle = r < 0.5 ? 'rgba(8, 7, 6, 0.42)' : 'rgba(120, 74, 34, 0.34)';
          ctx.fillRect(dx, dy, r < 0.5 ? 10 : 5, r < 0.5 ? 6 : 4);
        } else {
          // Subtle dark scorch / stone chip cracks on crypt flagstones, basalt, or void slate
          ctx.fillStyle = 'rgba(10, 8, 12, 0.44)';
          ctx.fillRect(dx, dy, 8, 3);
          ctx.fillStyle = b.rockColor;
          ctx.globalAlpha = 0.5;
          ctx.fillRect(dx + 1, dy - 1, 5, 2);
          ctx.globalAlpha = 1;
        }
      } else if (r < 0.35) {
        ctx.fillStyle = '#140f10';
        ctx.fillRect(dx - 1, dy + 2, 8, 3);
        ctx.fillStyle = '#5c5248';
        ctx.fillRect(dx, dy, 7, 2);
        ctx.fillStyle = '#7c7063';
        ctx.fillRect(dx + 1, dy, 3, 2);
      } else if (r < 0.65) {
        ctx.fillStyle = b.puddleColor;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(dx, dy, 10, 5);
        ctx.fillRect(dx + 4, dy - 2, 5, 8);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#120d0e';
        ctx.fillRect(dx, dy + 2, 6, 3);
        ctx.fillStyle = b.mossColor;
        ctx.fillRect(dx + 1, dy - 2, 2, 5);
        ctx.fillRect(dx + 4, dy - 1, 2, 4);
      }
    }

    // 4. Modular Integrated Props (Biological trees with root blend, buried rocks, torches, altars, destructibles)
    const props: WorldProp[] = [];

    // Add a central Demonic Ritual Circle at spawn (0, 0) + 1 guaranteed Epic Vault Chest nearby!
    if (isOriginChunk) {
      this.paintRitualCircleOnGround(ctx, CHUNK_SIZE / 2, CHUNK_SIZE / 2);
      lights.push({
        x: worldOx + CHUNK_SIZE / 2,
        y: worldOy + CHUNK_SIZE / 2,
        radius: 170,
        color: '#dc2626',
        flickerPhase: 0,
      });

      const chestPx = CHUNK_SIZE / 2 + 215;
      const chestPy = CHUNK_SIZE / 2 - 42;
      this.paintPropGroundFusion(ctx, chestPx, chestPy, 'destructible', 18);
      props.push({
        id: 'origin_epic_chest',
        x: worldOx + chestPx,
        y: worldOy + chestPy,
        radius: 17,
        kind: 'destructible',
        variant: 0,
        scale: 1.08,
        hp: 45,
        maxHp: 45,
        destroyed: false,
        destructibleType: 'chest',
        chestTier: 'legendary',
        opened: false,
      });
      lights.push({
        x: worldOx + chestPx,
        y: worldOy + chestPy - 6,
        radius: 120,
        color: '#f59e0b',
        flickerPhase: 1.4,
      });
    }

    const candidates = 8;
    for (let i = 0; i < candidates; i++) {
      const px = Math.floor(hash2d(cx * 31 + i, cy * 37, this.seed + 601) * (CHUNK_SIZE - 110) + 55);
      const py = Math.floor(hash2d(cx * 41, cy * 43 + i, this.seed + 607) * (CHUNK_SIZE - 110) + 55);
      const wx = worldOx + px;
      const wy = worldOy + py;

      // Keep spawn clearing wide open (>= 220px clear radius around player spawn at 256, 256)
      const distFromSpawn = Math.hypot(wx - 256, wy - 256);
      if (distFromSpawn < 210) continue;

      // Avoid overlapping other props in same chunk
      if (props.some((p) => Math.hypot(p.x - wx, p.y - wy) < 88)) continue;

      const roll = hash2d(wx, wy, this.seed + 709);
      const kind: WorldProp['kind'] = pickPropKindForBiome(b.id, roll);
      let radius = 20;
      let hp = 9999;
      let destructibleType: WorldProp['destructibleType'];

      if (kind === 'bio_tree') {
        radius = 22;
      } else if (kind === 'buried_rock') {
        radius = 20;
      } else if (kind === 'torch') {
        radius = 12;
        lights.push({
          x: wx,
          y: wy - 22,
          radius: 155,
          color: '#f97316',
          flickerPhase: roll * 20,
        });
      } else if (kind === 'ribcage') {
        radius = 26;
      } else if (kind === 'ruin_pillar') {
        radius = b.id === 'steampunk_ruins' || b.id === 'demon_graveyard' ? 24 : 18;
        // Steampunk furnaces and lava spires emit warm ambient ember light!
        if (b.id === 'steampunk_ruins' || b.id === 'infernal_lava') {
          lights.push({
            x: wx,
            y: wy - 14,
            radius: 118,
            color: '#ea580c',
            flickerPhase: roll * 18,
          });
        }
      } else {
        radius = 15;
        hp = 40;
        destructibleType = roll > 0.945 ? 'chest' : roll > 0.922 ? 'barrel' : 'crate';
      }

      const chestTier: WorldProp['chestTier'] =
        destructibleType === 'chest' ? (roll > 0.978 ? 'legendary' : 'demonic') : undefined;
      if (destructibleType === 'chest') {
        lights.push({
          x: wx,
          y: wy - 6,
          radius: chestTier === 'legendary' ? 125 : 95,
          color: chestTier === 'legendary' ? '#f59e0b' : '#dc2626',
          flickerPhase: roll * 14,
        });
      }

      // Bake organic root/soil/moss fusion directly into the ground canvas beneath the prop!
      // This ensures NO object looks pasted onto a flat floor.
      this.paintPropGroundFusion(ctx, px, py, kind, radius);

      props.push({
        id: `${cx}_${cy}_${i}`,
        x: wx,
        y: wy,
        radius,
        kind,
        variant: Math.floor(hash2d(wx + 3, wy - 7, this.seed) * 3),
        scale: 0.92 + hash2d(wx, wy, this.seed + 19) * 0.28,
        hp,
        maxHp: hp,
        destroyed: false,
        destructibleType,
        chestTier,
        opened: false,
      });

      // Natural Scene Composition: add a small companion boulder/debris nestled beside major landmarks
      // (trees or pillars) so scenery forms believable natural clusters instead of isolated solitary icons!
      if ((kind === 'bio_tree' || kind === 'ruin_pillar') && hash2d(wx + 17, wy + 29, this.seed + 881) < 0.48) {
        const compAng = hash2d(wx, wy, this.seed + 887) * Math.PI * 2;
        const cpx = Math.round(px + Math.cos(compAng) * 44);
        const cpy = Math.round(py + Math.sin(compAng) * 30);
        const cwx = worldOx + cpx;
        const cwy = worldOy + cpy;
        if (
          cpx > 42 &&
          cpx < CHUNK_SIZE - 42 &&
          cpy > 42 &&
          cpy < CHUNK_SIZE - 42 &&
          Math.hypot(cwx - 256, cwy - 256) >= 210 &&
          !props.some((p) => Math.hypot(p.x - cwx, p.y - cwy) < 42)
        ) {
          this.paintPropGroundFusion(ctx, cpx, cpy, 'buried_rock', 13);
          props.push({
            id: `${cx}_${cy}_${i}_sub`,
            x: cwx,
            y: cwy,
            radius: 13,
            kind: 'buried_rock',
            variant: Math.floor(hash2d(cwx, cwy, this.seed + 901) * 5),
            scale: 0.64 + hash2d(cwx + 5, cwy - 3, this.seed + 907) * 0.16,
            hp: 9999,
            maxHp: 9999,
            destroyed: false,
          });
        }
      }
    }

    return { cx, cy, key: `${cx},${cy}`, groundCanvas: canvas, props, puddles, lights, lastUsedFrame: frame };
  }

  private paintRitualCircleOnGround(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    ctx.save();
    // Dark stone ring
    ctx.fillStyle = '#181417';
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3d3338';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.stroke();

    // Inner crimson runic star
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.lineTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
      ctx.stroke();
    }
    ctx.restore();
  }

  private paintPropGroundFusion(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    kind: WorldProp['kind'],
    radius: number
  ) {
    const b = this.biome;
    ctx.save();

    // 1. Directional cast shadow toward bottom-right (consistent world lighting anchors every prop to ground!)
    const shadowW = kind === 'bio_tree' ? radius * 2.25 : radius * 1.8;
    const shadowH = kind === 'bio_tree' ? radius * 1.05 : radius * 0.85;
    ctx.fillStyle = 'rgba(5, 3, 6, 0.44)';
    ctx.beginPath();
    ctx.ellipse(px + radius * 0.58, py + 4, shadowW, shadowH, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // 2. Deep ambient-occlusion soil pit directly beneath the base
    ctx.fillStyle = 'rgba(6, 4, 6, 0.76)';
    ctx.beginPath();
    ctx.ellipse(px, py + 2, radius * 1.48, radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft disturbed dark earth ring on soil biomes (or clean dark metal/stone contact shadow on non-soil floors)
    const hasEarth = biomeAllowsTrees(b.id);
    if (hasEarth) {
      ctx.fillStyle = b.groundPatch;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(px, py + 3, radius * 1.75, radius * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (kind === 'bio_tree' && hasEarth) {
      // Spread biological roots gripping and fusing into the soil!
      const rootCount = 7;
      for (let r = 0; r < rootCount; r++) {
        const ang = (r / rootCount) * Math.PI * 2 + (px % 5) * 0.25;
        const len = radius * 1.75 + ((r * 7) % 14);
        for (let step = 4; step < len; step += 3) {
          const rx = Math.round(px + Math.cos(ang) * step);
          const ry = Math.round(py + Math.sin(ang) * step * 0.56);
          const thick = Math.max(2, Math.round(7 - (step / len) * 5));
          ctx.fillStyle = '#090607';
          ctx.fillRect(rx - 1, ry - 1, thick + 2, thick + 2);
          ctx.fillStyle = step < len * 0.55 ? b.treeBark : b.treeFlesh;
          ctx.fillRect(rx, ry, thick, thick);
        }
      }
      // Organic moss & fungal bleed around root collar
      ctx.fillStyle = b.mossColor;
      ctx.globalAlpha = 0.52;
      ctx.beginPath();
      ctx.ellipse(px, py + 2, radius * 1.35, radius * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'buried_rock' || kind === 'ruin_pillar') {
      if (hasEarth) {
        ctx.fillStyle = b.mossColor;
        ctx.globalAlpha = 0.52;
        ctx.beginPath();
        ctx.ellipse(px, py + 2, radius * 1.4, radius * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.terrainStyle === 'iron_plating') {
        // Subtle dark oil/soot stain under industrial Steampunk machinery
        ctx.fillStyle = 'rgba(10, 8, 7, 0.55)';
        ctx.beginPath();
        ctx.ellipse(px, py + 2, radius * 1.35, radius * 0.66, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.85;
      for (let k = 0; k < (hasEarth ? 5 : 3); k++) {
        const a = k * 1.45 + (px % 3);
        const rx = Math.round(px + Math.cos(a) * (radius * 1.12));
        const ry = Math.round(py + Math.sin(a) * (radius * 0.52));
        ctx.fillStyle = '#0d090b';
        ctx.fillRect(rx - 1, ry - 1, 6, 4);
        ctx.fillStyle = b.terrainStyle === 'iron_plating' ? '#5e4b3c' : b.rockColor;
        ctx.fillRect(rx, ry, 4, 2);
      }
    } else if (kind === 'ribcage') {
      // Dark recessed earth & dried crimson soil bed under half-buried giant skeleton
      ctx.fillStyle = '#160d0e';
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.ellipse(px, py + 2, radius * 1.5, radius * 0.74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a1414';
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.ellipse(px, py + 3, radius * 1.15, radius * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'torch') {
      // Stone hearth ring embedded in dirt under brazier legs
      ctx.fillStyle = '#1b1618';
      ctx.beginPath();
      ctx.ellipse(px, py + 2, radius * 1.55, radius * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Draws subtle foreground grounding details OVER the bottom front lip of a rendered prop sprite
   * (dirt clods & moss blades on soil biomes; subtle contact occlusion & rusted metal/stone rubble on non-soil floors).
   */
  drawPropForegroundGrounding(ctx: CanvasRenderingContext2D, prop: WorldProp, spriteWidth: number) {
    if (prop.kind === 'destructible') return;
    const b = this.biome;
    const hasEarth = biomeAllowsTrees(b.id);
    const halfW = Math.min(spriteWidth * 0.36, prop.radius * 1.45);
    const seed = Math.abs(Math.imul(Math.round(prop.x), 73856093) ^ Math.imul(Math.round(prop.y), 19349663));

    ctx.save();
    // Soft ground-color ambient blend hugging the front bottom rim
    ctx.fillStyle = hasEarth ? 'rgba(10, 7, 8, 0.38)' : 'rgba(8, 7, 10, 0.44)';
    ctx.beginPath();
    ctx.ellipse(prop.x, prop.y + 4, halfW * 1.05, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Non-soil metal/stone floors get subtle dark rivets/stone rubble rather than grass tufts!
    if (!hasEarth) {
      const chips = 3;
      for (let i = 0; i < chips; i++) {
        const t = (i + 0.5) / chips - 0.5;
        const gx = Math.round(prop.x + t * halfW * 1.5);
        const gy = Math.round(prop.y + 2 + ((seed >> (i * 2)) & 2));
        ctx.fillStyle = '#0c0a0c';
        ctx.fillRect(gx - 1, gy, 5, 3);
        ctx.fillStyle = b.terrainStyle === 'iron_plating' ? '#5c4b3c' : b.rockColor;
        ctx.fillRect(gx, gy + 1, 3, 2);
      }
      ctx.restore();
      return;
    }

    // Deterministic foreground dirt clods & moss tufts overlapping the base edge on soil biomes
    const tufts = prop.kind === 'bio_tree' ? 6 : 4;
    for (let i = 0; i < tufts; i++) {
      const t = (i + 0.5) / tufts - 0.5;
      const jitter = (((seed >> (i * 3)) & 7) - 3.5) * 1.6;
      const gx = Math.round(prop.x + t * halfW * 1.9 + jitter);
      const gy = Math.round(prop.y + 1 + ((seed >> (i * 2)) & 3));
      const w = 4 + ((seed >> i) & 3);
      ctx.fillStyle = '#0d090a';
      ctx.fillRect(gx - 1, gy, w + 2, 4);
      ctx.fillStyle = i % 2 === 0 ? b.groundPatch : b.mossColor;
      ctx.fillRect(gx, gy + 1, w, 2);
      if (prop.kind === 'bio_tree' && i % 2 === 1) {
        // Tiny overlapping grass/moss blade in front of roots
        ctx.fillStyle = b.mossColor;
        ctx.fillRect(gx + 1, gy - 2, 2, 3);
      }
    }
    ctx.restore();
  }

  /**
   * Renders a 2.5D depth-layered organic prop sprite (cached offscreen).
   */
  getPropSprite(prop: WorldProp): HTMLCanvasElement {
    const atlasProp = getAtlasSceneryProp(this.biome.id, prop.kind, prop.variant, prop.destructibleType);
    if (atlasProp) return atlasProp;

    const key = `${this.biome.id}:${prop.kind}:${prop.variant}`;
    const cached = this.propCache.get(key);
    if (cached) return cached;

    const b = this.biome;
    const canvas = document.createElement('canvas');
    const isTree = prop.kind === 'bio_tree';
    canvas.width = isTree ? 96 : 64;
    canvas.height = isTree ? 116 : 72;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const cx = Math.floor(canvas.width / 2);
    const baseY = canvas.height - 14;

    const rect = (x: number, y: number, w: number, h: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    if (prop.kind === 'bio_tree') {
      // Grotesque biological tree fused with veins, flesh tumors, fungi, and gnarled dead branches
      // Flared trunk base
      rect(cx - 14, baseY - 12, 28, 16, '#0a0708');
      rect(cx - 12, baseY - 11, 24, 14, b.treeBark);
      // Twisted trunk column
      rect(cx - 10, baseY - 56, 20, 48, '#0a0708');
      rect(cx - 8, baseY - 55, 16, 46, b.treeBark);
      // Pulsing flesh veins & fungal growths on bark
      rect(cx - 5, baseY - 46, 4, 34, b.treeFlesh);
      rect(cx + 2, baseY - 38, 3, 24, b.treeFlesh);
      rect(cx - 9, baseY - 26, 6, 4, b.mossColor);
      rect(cx + 4, baseY - 42, 6, 4, b.mossColor);
      // Gnarled spreading dead branches & twisted organic canopy
      const branches = [
        [-32, -74, 24, 7],
        [8, -78, 26, 7],
        [-22, -92, 44, 12],
        [-36, -86, 16, 12],
        [20, -88, 16, 12],
        [-14, -100, 28, 10],
      ];
      for (const [bx, by, bw, bh] of branches) {
        rect(cx + bx - 2, baseY + by - 2, bw + 4, bh + 4, '#090608');
        rect(cx + bx, baseY + by, bw, bh, b.treeBark);
        rect(cx + bx + 3, baseY + by + 2, Math.max(4, bw - 8), Math.max(3, bh - 5), b.treeFlesh);
      }
      // Creepy hanging tendrils / dead thorns
      rect(cx - 28, baseY - 68, 3, 12, b.treeFlesh);
      rect(cx + 24, baseY - 72, 3, 14, b.treeBark);
      rect(cx - 2, baseY - 64, 4, 9, b.mossColor);
    } else if (prop.kind === 'buried_rock') {
      // Partially buried jagged rock wrapped in roots & moss
      rect(cx - 22, baseY - 24, 44, 26, '#0a0709');
      rect(cx - 20, baseY - 22, 40, 22, b.rockColor);
      rect(cx - 16, baseY - 30, 28, 12, '#0a0709');
      rect(cx - 14, baseY - 28, 24, 10, b.rockColor);
      // Top bevel highlight (2.5D depth)
      rect(cx - 12, baseY - 27, 18, 4, '#6d6568');
      // Wrapping organic roots & moss
      rect(cx - 18, baseY - 12, 12, 4, b.mossColor);
      rect(cx + 4, baseY - 18, 14, 4, b.mossColor);
      rect(cx - 8, baseY - 20, 4, 20, b.treeBark);
      rect(cx + 8, baseY - 14, 4, 14, b.treeFlesh);
    } else if (prop.kind === 'torch') {
      // Gothic iron brazier pillar (flame particles rendered dynamically in gameplay!)
      rect(cx - 8, baseY - 30, 16, 32, '#090708');
      rect(cx - 6, baseY - 28, 12, 28, '#3b363a');
      rect(cx - 10, baseY - 34, 20, 8, '#090708');
      rect(cx - 8, baseY - 32, 16, 5, '#594b45');
      rect(cx - 5, baseY - 31, 10, 3, '#9a3412'); // hot coals base
    } else if (prop.kind === 'ribcage') {
      // Giant half-buried beast ribcage
      for (let i = 0; i < 4; i++) {
        const rx = cx - 20 + i * 11;
        rect(rx - 1, baseY - 26 + (i % 2) * 3, 7, 26, '#090608');
        rect(rx, baseY - 24 + (i % 2) * 3, 5, 22, '#bfb3a1');
        rect(rx + 1, baseY - 24 + (i % 2) * 3, 2, 14, '#e3d9c8');
      }
      rect(cx - 22, baseY - 8, 44, 6, b.treeFlesh);
    } else if (prop.kind === 'ruin_pillar') {
      // Cracked steampunk / gothic ruin pillar with rusted pipes
      rect(cx - 12, baseY - 46, 24, 48, '#090709');
      rect(cx - 10, baseY - 44, 20, 44, b.rockColor);
      rect(cx - 14, baseY - 48, 28, 7, '#090709');
      rect(cx - 12, baseY - 46, 24, 5, '#5e5658');
      rect(cx + 5, baseY - 40, 4, 34, '#7c3a1d'); // rusted steampunk pipe
      rect(cx - 8, baseY - 22, 12, 4, b.mossColor);
    }

    this.propCache.set(key, canvas);
    return canvas;
  }
}
