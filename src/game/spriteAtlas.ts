import { BiomeId, CreatureDefinition, PowerId, SuitDefinition } from './types';

// Exact Nano Banana generated sprite-atlas URLs (bundled & copied into dist/src/assets/images/)
export const ATLAS_URLS = {
  powerIconsElemental: '/src/assets/images/power_icons_elemental_1797974666471.jpg',
  powerIconsMechanical: '/src/assets/images/power_icons_mechanical_1797974668070.jpg',
  nonSoilProps: '/src/assets/images/non_soil_biome_props_1797974667065.jpg',
  hunterSinisterArmed: '/src/assets/images/hunter_sinister_run_armed_1797973038201.jpg',
  hunterSinisterMech: '/src/assets/images/hunter_sinister_run_mech_1797973038526.jpg',
  hunterSinisterUnarmed: '/src/assets/images/hunter_sinister_run_unarmed_1797973038411.jpg',
  realisticTerrain: '/src/assets/images/realistic_terrain_atlas_1797973036642.jpg',
  realisticScenery: '/src/assets/images/realistic_scenery_pack_1797973038812.jpg',
  hunterUnarmed: '/src/assets/images/hunter_unarmed_sheet_1797967828433.jpg',
  hunterRun8: '/src/assets/images/hunter_run_8frames_1797969893045.jpg',
  laserWeapons: '/src/assets/images/laser_weapons_sheet_1797969894646.jpg',
  uiFrames: '/src/assets/images/ui_gothic_frames_1797967830137.jpg',
  epicChests: '/src/assets/images/epic_chests_sheet_1797967829910.jpg',
  hunterRunCycle: '/src/assets/images/hunter_run_cycle_sheet_1797965712471.jpg',
  hunterAnim: '/src/assets/images/hunter_anim_sheet_1797963931618.jpg',
  hunterSuits: '/src/assets/images/hunter_suits_sheet_1797963933288.jpg',
  creaturesGround: '/src/assets/images/creatures_ground_sheet_1797963936152.jpg',
  creaturesAerialBoss: '/src/assets/images/creatures_aerial_boss_sheet_1797963941413.jpg',
  weaponsArsenal: '/src/assets/images/weapons_arsenal_sheet_1797963942260.jpg',
  sceneryProps: '/src/assets/images/scenery_grounded_props_1797965714865.jpg',
  groundTile: '/src/assets/images/ground_wasteland_tile_1797965714656.jpg',
} as const;

export type UiFrameKind = 'portrait' | 'weapon' | 'power' | 'crest';
export type PowerIconKey = PowerId | 'steam_dash' | 'soul_elixir';

export interface RealisticTerrainBank {
  forestFloor: HTMLCanvasElement;
  gothicStone: HTMLCanvasElement;
  steampunkIron: HTMLCanvasElement;
  volcanicBasalt: HTMLCanvasElement;
}

export interface EpicChestBank {
  demonicClosed: HTMLCanvasElement;
  demonicOpen: HTMLCanvasElement;
  legendaryClosed: HTMLCanvasElement;
  legendaryOpen: HTMLCanvasElement;
}

export interface TwoFrameAnimSet {
  walk: [HTMLCanvasElement, HTMLCanvasElement];
  attack: [HTMLCanvasElement, HTMLCanvasElement];
}

export interface HunterRunAnimSet {
  idle: HTMLCanvasElement;
  run: HTMLCanvasElement[]; // 6-frame reference-matched fluid stride frames
}

export interface ArticulatedSuitSlices {
  full: HTMLCanvasElement;
  upper: HTMLCanvasElement;
  leftLeg: HTMLCanvasElement;
  rightLeg: HTMLCanvasElement;
  waistY: number;
}

export interface SceneryPropBank {
  trees: HTMLCanvasElement[];
  rocks: HTMLCanvasElement[];
  ribcages: HTMLCanvasElement[];
  pillars: HTMLCanvasElement[];
  brazier: HTMLCanvasElement;
  ironLamp: HTMLCanvasElement;
  steamBoiler: HTMLCanvasElement;
  steamFurnace: HTMLCanvasElement;
  steamGears: HTMLCanvasElement;
  cryptMausoleum: HTMLCanvasElement;
  volcanicSpire: HTMLCanvasElement;
  bloodObelisk: HTMLCanvasElement;
  barricade: HTMLCanvasElement;
  beastSkull: HTMLCanvasElement;
  crate: HTMLCanvasElement;
  barrel: HTMLCanvasElement;
  chest: HTMLCanvasElement;
}

interface AtlasStore {
  loaded: boolean;
  loading: boolean;
  powerIconUrls: Partial<Record<PowerIconKey, string>> | null;
  sinisterArmed6: HTMLCanvasElement[]; // 6-frame sinister Steampunk shotgun runner (painted over ref)
  sinisterMech6: HTMLCanvasElement[]; // 6-frame sinister horned Steampunk mech cannon runner (painted over ref)
  sinisterUnarmed6: HTMLCanvasElement[]; // 6-frame sinister hooded Steampunk empty-hand runner (painted over ref)
  realisticTerrain: RealisticTerrainBank | null;
  hunterUnarmedSets: HunterRunAnimSet[];
  uiFrameUrls: Record<UiFrameKind, string> | null;
  epicChests: EpicChestBank | null;
  hunterRunSets: HunterRunAnimSet[];
  hunterArchetypes: TwoFrameAnimSet[];
  hunterSuits: HTMLCanvasElement[];
  hunterSuitArticulated: Map<number, ArticulatedSuitSlices>;
  creatureRows: TwoFrameAnimSet[];
  weapons: HTMLCanvasElement[];
  props: SceneryPropBank | null;
  groundTile: HTMLImageElement | null;
}

const store: AtlasStore = {
  loaded: false,
  loading: false,
  powerIconUrls: null,
  sinisterArmed6: [],
  sinisterMech6: [],
  sinisterUnarmed6: [],
  realisticTerrain: null,
  hunterUnarmedSets: [],
  uiFrameUrls: null,
  epicChests: null,
  hunterRunSets: [],
  hunterArchetypes: [],
  hunterSuits: [],
  hunterSuitArticulated: new Map(),
  creatureRows: [],
  weapons: [],
  props: null,
  groundTile: null,
};

const listeners = new Set<() => void>();
const tintedCache = new Map<string, HTMLCanvasElement>();
const outlinedCache = new Map<string, HTMLCanvasElement>();
const MAX_TINT_CACHE = 520;
const MAX_OUTLINE_CACHE = 640;

export function onAtlasReady(cb: () => void): () => void {
  if (store.loaded) {
    cb();
  }
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function isAtlasReady(): boolean {
  return store.loaded;
}

export function getAtlasGroundTile(): HTMLImageElement | null {
  return store.loaded ? store.groundTile : null;
}

export function getRealisticTerrainBank(): RealisticTerrainBank | null {
  return store.loaded ? store.realisticTerrain : null;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = url;
  });
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/**
 * Cleanly extracts a single sprite cell from a sprite sheet on a white #FFFFFF background:
 * 1) Outer-edge 4-connected BFS flood-fill removes all exterior white/off-white background right up to dark outlines.
 * 2) Removes enclosed interior white background pockets (gaps between legs, arms, tree branches, ribs) while preserving warm ivory bones.
 * 3) Optional bottom caption stripper detects the horizontal gap above text labels and removes them cleanly.
 * 4) 2-pass anti-halo & edge-darkening pass removes bright JPEG fringes so zero white rim appears on dark ground.
 * 5) Connected-component despeckle pass deletes stray 1-14px floating JPEG dust dots.
 * 6) Tightly crops to the clean non-transparent bounding box.
 */
function extractCellSprite(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  options: { stripBottomCaption?: boolean; punchInteriorWhite?: boolean; preserveIvory?: boolean } = {}
): HTMLCanvasElement {
  const cw = Math.max(2, Math.floor(sw));
  const ch = Math.max(2, Math.floor(sh));
  const raw = makeCanvas(cw, ch);
  const ctx = raw.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);

  const imgData = ctx.getImageData(0, 0, cw, ch);
  const d = imgData.data;
  const total = cw * ch;
  const visited = new Uint8Array(total);
  const preserveIvory = options.preserveIvory ?? false;

  const isBgWhite = (idx: number): boolean => {
    const p = idx * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    return r >= 198 && g >= 198 && b >= 198 && maxC - minC <= 42;
  };

  // Step 1: Perimeter BFS flood-fill for exterior white background
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const enqueue = (idx: number) => {
    if (visited[idx]) return;
    if (!isBgWhite(idx)) return;
    visited[idx] = 1;
    queue[qTail++] = idx;
  };

  for (let x = 0; x < cw; x++) {
    enqueue(x);
    enqueue((ch - 1) * cw + x);
  }
  for (let y = 1; y < ch - 1; y++) {
    enqueue(y * cw);
    enqueue(y * cw + (cw - 1));
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    d[idx * 4 + 3] = 0;
    const x = idx % cw;
    const y = (idx - x) / cw;
    if (x > 0) enqueue(idx - 1);
    if (x < cw - 1) enqueue(idx + 1);
    if (y > 0) enqueue(idx - cw);
    if (y < ch - 1) enqueue(idx + cw);
  }

  // Step 2: Interior white-pocket removal (gaps between legs, arms, tree roots/branches, ribcage gaps)
  if (options.punchInteriorWhite !== false) {
    const holeVisited = new Uint8Array(total);
    const comp = new Int32Array(total);
    const minVal = preserveIvory ? 236 : 212;
    const maxDiff = preserveIvory ? 14 : 30;
    const minHoleSize = preserveIvory ? 5 : 3;

    const isInteriorWhite = (idx: number): boolean => {
      const p = idx * 4;
      if (d[p + 3] === 0) return false;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      return r >= minVal && g >= minVal && b >= minVal && maxC - minC <= maxDiff;
    };

    for (let i = 0; i < total; i++) {
      if (holeVisited[i] || !isInteriorWhite(i)) continue;
      let cHead = 0;
      let cTail = 0;
      holeVisited[i] = 1;
      comp[cTail++] = i;
      while (cHead < cTail) {
        const cur = comp[cHead++];
        const x = cur % cw;
        const y = (cur - x) / cw;
        if (x > 0 && !holeVisited[cur - 1] && isInteriorWhite(cur - 1)) {
          holeVisited[cur - 1] = 1;
          comp[cTail++] = cur - 1;
        }
        if (x < cw - 1 && !holeVisited[cur + 1] && isInteriorWhite(cur + 1)) {
          holeVisited[cur + 1] = 1;
          comp[cTail++] = cur + 1;
        }
        if (y > 0 && !holeVisited[cur - cw] && isInteriorWhite(cur - cw)) {
          holeVisited[cur - cw] = 1;
          comp[cTail++] = cur - cw;
        }
        if (y < ch - 1 && !holeVisited[cur + cw] && isInteriorWhite(cur + cw)) {
          holeVisited[cur + cw] = 1;
          comp[cTail++] = cur + cw;
        }
      }
      if (cTail >= minHoleSize) {
        for (let k = 0; k < cTail; k++) {
          d[comp[k] * 4 + 3] = 0;
        }
      }
    }
  }

  // Step 3: Optional bottom text-caption stripper (detects blank horizontal gap above text band)
  if (options.stripBottomCaption) {
    const rowCounts = new Int32Array(ch);
    for (let y = 0; y < ch; y++) {
      let cnt = 0;
      const base = y * cw;
      for (let x = 0; x < cw; x++) {
        if (d[(base + x) * 4 + 3] > 20) cnt++;
      }
      rowCounts[y] = cnt;
    }

    const minCutY = Math.floor(ch * 0.72);
    let sawBottomContent = false;
    let emptyRun = 0;
    let cutY = ch;
    for (let y = ch - 1; y >= minCutY; y--) {
      if (rowCounts[y] >= 2) {
        sawBottomContent = true;
        emptyRun = 0;
      } else if (sawBottomContent) {
        emptyRun++;
        if (emptyRun >= 2) {
          cutY = y;
          break;
        }
      }
    }

    if (cutY < ch) {
      for (let y = cutY; y < ch; y++) {
        const base = y * cw;
        for (let x = 0; x < cw; x++) {
          d[(base + x) * 4 + 3] = 0;
        }
      }
    }
  }

  // Step 4A: 2-pass JPEG white/gray halo erosion around silhouette edges
  const fringe = new Uint8Array(total);
  const erodeThresholds = [
    { lum: 150, sat: 46 },
    { lum: 170, sat: 38 },
  ];
  for (const th of erodeThresholds) {
    fringe.fill(0);
    for (let y = 1; y < ch - 1; y++) {
      const rowBase = y * cw;
      for (let x = 1; x < cw - 1; x++) {
        const idx = rowBase + x;
        const p = idx * 4;
        if (d[p + 3] === 0) continue;
        const touchesTransparent =
          d[(idx - 1) * 4 + 3] === 0 ||
          d[(idx + 1) * 4 + 3] === 0 ||
          d[(idx - cw) * 4 + 3] === 0 ||
          d[(idx + cw) * 4 + 3] === 0;
        if (!touchesTransparent) continue;
        const r = d[p];
        const g = d[p + 1];
        const b = d[p + 2];
        const lum = (r + g + b) / 3;
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
        if (lum >= th.lum && maxC - minC <= th.sat) {
          fringe[idx] = 1;
        }
      }
    }
    for (let i = 0; i < total; i++) {
      if (fringe[i]) d[i * 4 + 3] = 0;
    }
  }

  // Step 4B: Despill / darken remaining neutral light-gray rim pixels so sprites blend cleanly on dark ground
  for (let y = 1; y < ch - 1; y++) {
    const rowBase = y * cw;
    for (let x = 1; x < cw - 1; x++) {
      const idx = rowBase + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      const touchesTransparent =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - cw) * 4 + 3] === 0 ||
        d[(idx + cw) * 4 + 3] === 0;
      if (!touchesTransparent) continue;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const lum = (r + g + b) / 3;
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      if (lum >= 105 && maxC - minC <= 34 && !(preserveIvory && r - b > 14)) {
        d[p] = Math.round(r * 0.36);
        d[p + 1] = Math.round(g * 0.36);
        d[p + 2] = Math.round(b * 0.36);
      }
    }
  }

  // Step 5: Connected-component despeckle pass — removes stray floating JPEG noise dots
  {
    const compVisited = new Uint8Array(total);
    const compBuf = new Int32Array(total);
    let totalOpaque = 0;
    for (let i = 0; i < total; i++) {
      if (d[i * 4 + 3] > 20) totalOpaque++;
    }
    const minIsland = Math.min(28, Math.max(10, Math.floor(totalOpaque * 0.004)));

    for (let i = 0; i < total; i++) {
      if (compVisited[i] || d[i * 4 + 3] <= 20) continue;
      let cHead = 0;
      let cTail = 0;
      compVisited[i] = 1;
      compBuf[cTail++] = i;
      while (cHead < cTail) {
        const cur = compBuf[cHead++];
        const x = cur % cw;
        const y = (cur - x) / cw;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= ch) continue;
          const nRow = ny * cw;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= cw) continue;
            const nb = nRow + nx;
            if (!compVisited[nb] && d[nb * 4 + 3] > 20) {
              compVisited[nb] = 1;
              compBuf[cTail++] = nb;
            }
          }
        }
      }
      if (cTail < minIsland) {
        for (let k = 0; k < cTail; k++) {
          d[compBuf[k] * 4 + 3] = 0;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Step 6: Compute tight non-transparent bounding box
  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < ch; y++) {
    const base = y * cw;
    for (let x = 0; x < cw; x++) {
      if (d[(base + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return makeCanvas(16, 16);
  }

  const outW = maxX - minX + 1;
  const outH = maxY - minY + 1;
  const out = makeCanvas(outW, outH);
  const octx = out.getContext('2d', { willReadFrequently: true })!;
  octx.drawImage(raw, minX, minY, outW, outH, 0, 0, outW, outH);
  return out;
}

/**
 * Splits a full-body Nano Banana hunter suit sprite cleanly at the hip into separate
 * upper torso/head and left/right leg canvases for wide open-leg running animation!
 */
function buildArticulatedSuitSlices(full: HTMLCanvasElement): ArticulatedSuitSlices {
  const w = full.width;
  const h = full.height;
  const waistY = Math.round(h * 0.59);
  const legH = Math.max(4, h - waistY);
  const midX = Math.round(w * 0.5);

  const upper = makeCanvas(w, waistY + 4);
  upper.getContext('2d', { willReadFrequently: true })!.drawImage(full, 0, 0, w, waistY + 4, 0, 0, w, waistY + 4);

  const leftLeg = makeCanvas(midX + 2, legH + 2);
  leftLeg
    .getContext('2d', { willReadFrequently: true })!
    .drawImage(full, 0, waistY - 2, midX + 2, legH + 2, 0, 0, midX + 2, legH + 2);

  const rightLeg = makeCanvas(w - midX + 2, legH + 2);
  rightLeg
    .getContext('2d', { willReadFrequently: true })!
    .drawImage(full, Math.max(0, midX - 2), waistY - 2, w - midX + 2, legH + 2, 0, 0, w - midX + 2, legH + 2);

  return { full, upper, leftLeg, rightLeg, waistY };
}

function extractCellOnBlack(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): HTMLCanvasElement {
  const cw = Math.max(2, Math.floor(sw));
  const ch = Math.max(2, Math.floor(sh));
  const raw = makeCanvas(cw, ch);
  const ctx = raw.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);

  const imgData = ctx.getImageData(0, 0, cw, ch);
  const d = imgData.data;
  const total = cw * ch;
  const visited = new Uint8Array(total);

  const isBgBlack = (idx: number): boolean => {
    const p = idx * 4;
    return d[p] <= 18 && d[p + 1] <= 18 && d[p + 2] <= 20;
  };

  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;
  const enqueue = (idx: number) => {
    if (visited[idx] || !isBgBlack(idx)) return;
    visited[idx] = 1;
    queue[qTail++] = idx;
  };

  for (let x = 0; x < cw; x++) {
    enqueue(x);
    enqueue((ch - 1) * cw + x);
  }
  for (let y = 1; y < ch - 1; y++) {
    enqueue(y * cw);
    enqueue(y * cw + (cw - 1));
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    d[idx * 4 + 3] = 0;
    const x = idx % cw;
    const y = (idx - x) / cw;
    if (x > 0) enqueue(idx - 1);
    if (x < cw - 1) enqueue(idx + 1);
    if (y > 0) enqueue(idx - cw);
    if (y < ch - 1) enqueue(idx + cw);
  }

  // Also punch enclosed interior pure-black gaps between legs/coat/arms
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    if (d[p + 3] > 0 && d[p] <= 8 && d[p + 1] <= 8 && d[p + 2] <= 10) {
      d[p + 3] = 0;
    }
  }

  let minX = cw;
  let minY = ch;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (d[(y * cw + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  if (maxX <= minX || maxY <= minY) return raw;
  const outW = maxX - minX + 1;
  const outH = maxY - minY + 1;
  const out = makeCanvas(outW, outH);
  out.getContext('2d')!.drawImage(raw, minX, minY, outW, outH, 0, 0, outW, outH);
  return out;
}

/**
 * Preloads and slices all Nano Banana pixel-art sprite sheets and ground texture once on startup.
 */
export function preloadAllAtlases(): void {
  if (store.loaded || store.loading) return;
  store.loading = true;

  Promise.all([
    loadImage(ATLAS_URLS.powerIconsElemental),
    loadImage(ATLAS_URLS.powerIconsMechanical),
    loadImage(ATLAS_URLS.nonSoilProps),
    loadImage(ATLAS_URLS.hunterSinisterArmed),
    loadImage(ATLAS_URLS.hunterSinisterMech),
    loadImage(ATLAS_URLS.hunterSinisterUnarmed),
    loadImage(ATLAS_URLS.realisticTerrain),
    loadImage(ATLAS_URLS.realisticScenery),
    loadImage(ATLAS_URLS.hunterUnarmed),
    loadImage(ATLAS_URLS.hunterRun8),
    loadImage(ATLAS_URLS.laserWeapons),
    loadImage(ATLAS_URLS.uiFrames),
    loadImage(ATLAS_URLS.epicChests),
    loadImage(ATLAS_URLS.hunterRunCycle),
    loadImage(ATLAS_URLS.hunterAnim),
    loadImage(ATLAS_URLS.hunterSuits),
    loadImage(ATLAS_URLS.creaturesGround),
    loadImage(ATLAS_URLS.creaturesAerialBoss),
    loadImage(ATLAS_URLS.weaponsArsenal),
    loadImage(ATLAS_URLS.sceneryProps),
    loadImage(ATLAS_URLS.groundTile),
  ])
    .then(([
      powerIconsElemImg,
      powerIconsMechImg,
      nonSoilPropsImg,
      sinisterArmedImg,
      sinisterMechImg,
      sinisterUnarmedImg,
      realisticTerrainImg,
      realisticSceneryImg,
      hunterUnarmedImg,
      hunterRun8Img,
      laserWeaponsImg,
      uiFramesImg,
      epicChestsImg,
      hunterRunImg,
      hunterAnimImg,
      hunterSuitsImg,
      groundImg,
      aerialBossImg,
      weaponsImg,
      propsImg,
      groundTileImg,
    ]) => {
      store.groundTile = groundTileImg;

      // 000. Slice all 12 Nano Banana Painted Power & Action Skill Icons (two 3x2 dark obsidian icon sheets)
      {
        const slicePowerIcon = (img: HTMLImageElement, col: number, row: number): string => {
          const cellW = img.width / 3;
          const cellH = img.height / 2;
          // Trim 5.5% inset from each cell to crop cleanly inside the thin tile frame border
          const padX = cellW * 0.055;
          const padY = cellH * 0.055;
          const c = makeCanvas(128, 128);
          const ctx = c.getContext('2d')!;
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(
            img,
            col * cellW + padX,
            row * cellH + padY,
            cellW - padX * 2,
            cellH - padY * 2,
            0,
            0,
            128,
            128
          );
          return c.toDataURL('image/png');
        };
        store.powerIconUrls = {
          fire_nova: slicePowerIcon(powerIconsElemImg, 0, 0),
          electric_aura: slicePowerIcon(powerIconsElemImg, 1, 0),
          meteor_rain: slicePowerIcon(powerIconsElemImg, 2, 0),
          blood_burst: slicePowerIcon(powerIconsElemImg, 0, 1),
          mech_shield: slicePowerIcon(powerIconsElemImg, 1, 1),
          gravity_field: slicePowerIcon(powerIconsElemImg, 2, 1),
          hunter_drones: slicePowerIcon(powerIconsMechImg, 0, 0),
          auto_turret: slicePowerIcon(powerIconsMechImg, 1, 0),
          land_mines: slicePowerIcon(powerIconsMechImg, 2, 0),
          mech_summon: slicePowerIcon(powerIconsMechImg, 0, 1),
          steam_dash: slicePowerIcon(powerIconsMechImg, 1, 1),
          soul_elixir: slicePowerIcon(powerIconsMechImg, 2, 1),
        };
      }

      // 00. Extract 2x2 Seamless Realistic Top-Down Ground Textures (inset by 8px to remove center hairline divider)
      {
        const halfW = realisticTerrainImg.width / 2;
        const halfH = realisticTerrainImg.height / 2;
        const inset = 10;
        const sliceQuad = (qx: number, qy: number) => {
          const out = makeCanvas(256, 256);
          const qctx = out.getContext('2d')!;
          qctx.drawImage(
            realisticTerrainImg,
            qx * halfW + inset,
            qy * halfH + inset,
            halfW - inset * 2,
            halfH - inset * 2,
            0,
            0,
            256,
            256
          );
          return out;
        };
        store.realisticTerrain = {
          forestFloor: sliceQuad(0, 0),
          gothicStone: sliceQuad(1, 0),
          steampunkIron: sliceQuad(0, 1),
          volcanicBasalt: sliceQuad(1, 1),
        };
      }

      // 0A-0. Extract the 3 brand-new Sinister 6-Frame (3x2) Running Sheets painted directly over user reference!
      const slice3x2 = (img: HTMLImageElement, preserveIvory = false): HTMLCanvasElement[] => {
        const cw = img.width / 3;
        const ch = img.height / 2;
        const frames: HTMLCanvasElement[] = [];
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 3; c++) {
            frames.push(
              extractCellSprite(img, c * cw, r * ch, cw, ch, {
                punchInteriorWhite: true,
                preserveIvory,
              })
            );
          }
        }
        return frames;
      };
      store.sinisterArmed6 = slice3x2(sinisterArmedImg, true);
      store.sinisterMech6 = slice3x2(sinisterMechImg, true);
      store.sinisterUnarmed6 = slice3x2(sinisterUnarmedImg, false);

      // 0A-1. Dedicated 8-Frame Ultra-Fluid Unarmed Hunter Running Sheet (4x2 on pitch-black)
      const fluidRun8: HTMLCanvasElement[] = [];
      {
        const rw = hunterRun8Img.width / 4;
        const rh = hunterRun8Img.height / 2;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 4; c++) {
            fluidRun8.push(extractCellOnBlack(hunterRun8Img, c * rw, r * rh, rw, rh));
          }
        }
      }

      // 0A-2. Unarmed 4x4 Hunter Spritesheet upgraded with the new Sinister 6-frame reference-matched stride!
      {
        const cellW = hunterUnarmedImg.width / 4;
        const cellH = hunterUnarmedImg.height / 4;
        const unarmedSets: HunterRunAnimSet[] = [];
        for (let r = 0; r < 4; r++) {
          const preserveIvory = r === 3; // Skull Inquisitor
          const idle = extractCellSprite(hunterUnarmedImg, 0 * cellW, r * cellH, cellW, cellH, { preserveIvory });
          const strideA = extractCellSprite(hunterUnarmedImg, 1 * cellW, r * cellH, cellW, cellH, { preserveIvory });
          const pass = extractCellSprite(hunterUnarmedImg, 2 * cellW, r * cellH, cellW, cellH, { preserveIvory });
          const strideB = extractCellSprite(hunterUnarmedImg, 3 * cellW, r * cellH, cellW, cellH, { preserveIvory });
          // Use the exact 6-frame reference-matched Sinister Unarmed forward-grip cycle for fluid weapon carrying!
          unarmedSets.push({
            idle,
            run:
              store.sinisterUnarmed6.length === 6
                ? store.sinisterUnarmed6
                : r === 0 && fluidRun8.length === 8
                ? fluidRun8
                : [strideA, pass, strideB, pass, strideA, pass],
          });
        }
        store.hunterUnarmedSets = unarmedSets;
      }

      // 0B. Clean Hollow Gothic Steampunk UI Frames (2x2 -> transparent PNG data URLs)
      {
        const fW = uiFramesImg.width / 2;
        const fH = uiFramesImg.height / 2;
        const portraitC = extractCellSprite(uiFramesImg, 0, 0, fW, fH, { punchInteriorWhite: true });
        const weaponC = extractCellSprite(uiFramesImg, fW, 0, fW, fH, { punchInteriorWhite: true });
        const powerC = extractCellSprite(uiFramesImg, 0, fH, fW, fH, { punchInteriorWhite: true });
        const crestC = extractCellSprite(uiFramesImg, fW, fH, fW, fH, { punchInteriorWhite: true });
        store.uiFrameUrls = {
          portrait: portraitC.toDataURL('image/png'),
          weapon: weaponC.toDataURL('image/png'),
          power: powerC.toDataURL('image/png'),
          crest: crestC.toDataURL('image/png'),
        };
      }

      // 0C. Epic Demonic & Legendary Hellfire Vault Chests (2x2 closed & open)
      {
        const cW = epicChestsImg.width / 2;
        const cH = epicChestsImg.height / 2;
        store.epicChests = {
          demonicClosed: extractCellSprite(epicChestsImg, 0, 0, cW, cH),
          demonicOpen: extractCellSprite(epicChestsImg, cW, 0, cW, cH),
          legendaryClosed: extractCellSprite(epicChestsImg, 0, cH, cW, cH),
          legendaryOpen: extractCellSprite(epicChestsImg, cW, cH, cW, cH),
        };
      }

      // 1. All 20 Hunter Suits (5 cols x 4 rows) — preserve ivory on bone/celestial suits (idx 3, 10)
      {
        const cellW = hunterSuitsImg.width / 5;
        const cellH = hunterSuitsImg.height / 4;
        const suits: HTMLCanvasElement[] = [];
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 5; c++) {
            const idx = r * 5 + c;
            const spr = extractCellSprite(hunterSuitsImg, c * cellW, r * cellH, cellW, cellH, {
              preserveIvory: idx === 3 || idx === 10,
            });
            suits.push(spr);
          }
        }
        store.hunterSuits = suits;
      }

      // 2. Brand-New Hunter 4x4 Idle + Wide-Leg Run Cycle Sheet (Col 0=Idle, Col 1=StrideA, Col 2=Pass, Col 3=StrideB)
      {
        const cellW = hunterRunImg.width / 4;
        const cellH = hunterRunImg.height / 4;
        const runSets: HunterRunAnimSet[] = [];
        for (let r = 0; r < 4; r++) {
          const preserveIvory = r === 3;
          const idleRaw = extractCellSprite(hunterRunImg, 0 * cellW, r * cellH, cellW, cellH, {
            stripBottomCaption: true,
            preserveIvory,
          });
          const strideA = extractCellSprite(hunterRunImg, 1 * cellW, r * cellH, cellW, cellH, {
            stripBottomCaption: true,
            preserveIvory,
          });
          const pass = extractCellSprite(hunterRunImg, 2 * cellW, r * cellH, cellW, cellH, {
            stripBottomCaption: true,
            preserveIvory,
          });
          const strideB = extractCellSprite(hunterRunImg, 3 * cellW, r * cellH, cellW, cellH, {
            stripBottomCaption: true,
            preserveIvory,
          });
          // Row 1 uses hooded Crimson Blood Guardian sprite from suits sheet for consistent hooded Idle!
          const idle = r === 1 && store.hunterSuits[7] ? store.hunterSuits[7] : idleRaw;
          runSets.push({ idle, run: [strideA, pass, strideB, pass] });
        }
        store.hunterRunSets = runSets;
      }

      // 3. Legacy Hunter 4x4 Animation Sheet (attack/recoil reference)
      {
        const cellW = hunterAnimImg.width / 4;
        const cellH = hunterAnimImg.height / 4;
        const archetypes: TwoFrameAnimSet[] = [];
        for (let r = 0; r < 4; r++) {
          const f0 = extractCellSprite(hunterAnimImg, 0 * cellW, r * cellH, cellW, cellH);
          const f1 = extractCellSprite(hunterAnimImg, 1 * cellW, r * cellH, cellW, cellH);
          const f2 = extractCellSprite(hunterAnimImg, 2 * cellW, r * cellH, cellW, cellH);
          const f3 = extractCellSprite(hunterAnimImg, 3 * cellW, r * cellH, cellW, cellH);
          archetypes.push({ walk: [f0, f1], attack: [f2, f3] });
        }
        store.hunterArchetypes = archetypes;
      }

      // 4. Creatures: 4 Ground Rows + 4 Aerial/Ranged/Boss Rows = 8 complete 2-walk + 2-attack rows
      {
        const rows: TwoFrameAnimSet[] = [];
        const gCellW = groundImg.width / 4;
        const gCellH = groundImg.height / 4;
        for (let r = 0; r < 4; r++) {
          rows.push({
            walk: [
              extractCellSprite(groundImg, 0 * gCellW, r * gCellH, gCellW, gCellH),
              extractCellSprite(groundImg, 1 * gCellW, r * gCellH, gCellW, gCellH),
            ],
            attack: [
              extractCellSprite(groundImg, 2 * gCellW, r * gCellH, gCellW, gCellH),
              extractCellSprite(groundImg, 3 * gCellW, r * gCellH, gCellW, gCellH),
            ],
          });
        }

        const aCellW = aerialBossImg.width / 4;
        const aCellH = aerialBossImg.height / 4;
        for (let r = 0; r < 4; r++) {
          rows.push({
            walk: [
              extractCellSprite(aerialBossImg, 0 * aCellW, r * aCellH, aCellW, aCellH, { stripBottomCaption: true }),
              extractCellSprite(aerialBossImg, 1 * aCellW, r * aCellH, aCellW, aCellH, { stripBottomCaption: true }),
            ],
            attack: [
              extractCellSprite(aerialBossImg, 2 * aCellW, r * aCellH, aCellW, aCellH, { stripBottomCaption: true }),
              extractCellSprite(aerialBossImg, 3 * aCellW, r * aCellH, aCellW, aCellH, { stripBottomCaption: true }),
            ],
          });
        }
        store.creatureRows = rows;
      }

      // 5. All 20 Weapons (5 cols x 4 calibrated vertical bands excluding captions)
      {
        const cellW = weaponsImg.width / 5;
        const rowBands: Array<[number, number]> = [
          [0.008, 0.156],
          [0.222, 0.358],
          [0.428, 0.568],
          [0.634, 0.768],
        ];
        const weaps: HTMLCanvasElement[] = [];
        for (let r = 0; r < 4; r++) {
          const sy = rowBands[r][0] * weaponsImg.height;
          const sh = (rowBands[r][1] - rowBands[r][0]) * weaponsImg.height;
          for (let c = 0; c < 5; c++) {
            const idx = r * 5 + c;
            const spr = extractCellSprite(weaponsImg, c * cellW, sy, cellW, sh, {
              punchInteriorWhite: true,
              preserveIvory: idx === 15, // Lançador de Ossos
            });
            weaps.push(spr);
          }
        }
        // Append the 2 brand-new Steampunk Laser Weapons (2x2 on pitch-black: top-left & top-right)
        const lw = laserWeaponsImg.width / 2;
        const lh = laserWeaponsImg.height / 2;
        weaps.push(extractCellOnBlack(laserWeaponsImg, 0, 0, lw, lh));
        weaps.push(extractCellOnBlack(laserWeaponsImg, lw, 0, lw, lh));
        store.weapons = weaps;
      }

      // 6. Grounded Scenery Environment Props (Legacy 4x4 + Brand-New Realistic 4x2 Pack!)
      {
        const pCellW = propsImg.width / 4;
        const pCellH = propsImg.height / 4;
        const sliceProp = (col: number, row: number, preserveIvory = false) =>
          extractCellSprite(propsImg, col * pCellW, row * pCellH, pCellW, pCellH, {
            preserveIvory,
          });

        const rCellW = realisticSceneryImg.width / 4;
        const rCellH = realisticSceneryImg.height / 2;
        const sliceReal = (col: number, row: number, preserveIvory = false) =>
          extractCellSprite(realisticSceneryImg, col * rCellW, row * rCellH, rCellW, rCellH, {
            punchInteriorWhite: true,
            preserveIvory,
          });

        const realTree = sliceReal(0, 0);
        const realBoulder = sliceReal(1, 0);
        const realCryptPillar = sliceReal(2, 0);
        const realSteamBoiler = sliceReal(3, 0);
        const realBloodObelisk = sliceReal(0, 1);
        const realBarricade = sliceReal(1, 1);
        const realBeastSkull = sliceReal(2, 1, true);
        const realIronLamp = sliceReal(3, 1);

        // Slice 2x2 Dedicated Non-Soil Biome Props (Steampunk Furnace, Steampunk Gears, Gothic Mausoleum, Volcanic Spire)
        const nsW = nonSoilPropsImg.width / 2;
        const nsH = nonSoilPropsImg.height / 2;
        const steamFurnace = extractCellSprite(nonSoilPropsImg, 0, 0, nsW, nsH, { punchInteriorWhite: true });
        const steamGears = extractCellSprite(nonSoilPropsImg, nsW, 0, nsW, nsH, { punchInteriorWhite: true });
        const cryptMausoleum = extractCellSprite(nonSoilPropsImg, 0, nsH, nsW, nsH, { punchInteriorWhite: true });
        const volcanicSpire = extractCellSprite(nonSoilPropsImg, nsW, nsH, nsW, nsH, { punchInteriorWhite: true });

        store.props = {
          trees: [realTree, sliceProp(0, 0), sliceProp(1, 0), sliceProp(2, 0), sliceProp(3, 0)],
          rocks: [realBoulder, sliceProp(0, 1), sliceProp(1, 1), sliceProp(2, 1), sliceProp(3, 1, true)],
          ribcages: [realBeastSkull, sliceProp(0, 2, true), sliceProp(1, 2, true)],
          pillars: [realCryptPillar, realBloodObelisk, sliceProp(2, 2), sliceProp(3, 2)],
          brazier: sliceProp(0, 3),
          ironLamp: realIronLamp,
          steamBoiler: realSteamBoiler,
          steamFurnace,
          steamGears,
          cryptMausoleum,
          volcanicSpire,
          bloodObelisk: realBloodObelisk,
          barricade: realBarricade,
          beastSkull: realBeastSkull,
          crate: sliceProp(1, 3),
          barrel: sliceProp(2, 3),
          chest: sliceProp(3, 3),
        };
      }

      store.loaded = true;
      store.loading = false;
      listeners.forEach((cb) => cb());
    })
    .catch((err) => {
      store.loading = false;
      console.warn('[HELLFALL] Falha ao carregar sprite atlases, usando fallback procedural:', err);
    });
}

// Ordered IDs matching exact 5x4 layout of hunter_suits_sheet
const SUIT_INDEX_MAP: Record<string, number> = {
  cacador_enferrujado: 0,
  executor_infernal: 1,
  engenheiro_trevas: 2,
  cavaleiro_ossos: 3,
  soldado_apocaliptico: 4,
  exterminador_biologico: 5,
  cacador_eletrico: 6,
  guardiao_sangue: 7,
  maquina_guerra: 8,
  senhor_abismo: 9,
  cacador_celestial: 10,
  sombra_vermelha: 11,
  demonio_mecanico: 12,
  peregrino_caos: 13,
  sacerdote_morte: 14,
  conquistador_sombrio: 15,
  cacador_almas: 16,
  guerreiro_demoniaco: 17,
  vagabundo_inferno: 18,
  senhor_peste: 19,
};

// Direct 4-frame Idle + Wide-Leg Run Cycle rows for signature hunter suits
const HUNTER_RUN_CYCLE_MAP: Record<string, number> = {
  cacador_enferrujado: 0,
  vagabundo_inferno: 0,
  executor_infernal: 0,
  guardiao_sangue: 1,
  sombra_vermelha: 1,
  exterminador_biologico: 2,
  senhor_peste: 2,
  cavaleiro_ossos: 3,
  conquistador_sombrio: 3,
  guerreiro_demoniaco: 3,
};

// Direct 4-frame Nano Banana animation rows for the 4 signature hunter archetypes
const DIRECT_HUNTER_ARCHETYPE: Record<string, number> = {
  cacador_enferrujado: 0,
  guardiao_sangue: 1,
  sombra_vermelha: 1,
  exterminador_biologico: 2,
  senhor_peste: 2,
  conquistador_sombrio: 3,
};

// Ordered IDs matching exact 5x4 layout of weapons_arsenal_sheet
const WEAPON_INDEX_MAP: Record<string, number> = {
  espingarda_infernal: 0,
  canhao_pressao: 1,
  rifle_mecanico: 2,
  lanca_chamas: 3,
  revolver_demoniaco: 4,
  metralhadora_industrial: 5,
  canhao_plasma: 6,
  lancador_arpoes: 7,
  lanca_estacas: 8,
  canhao_acido: 9,
  lancador_minas: 10,
  canhao_fragmentacao: 11,
  rifle_eletrico: 12,
  arma_criogenica: 13,
  canhao_fogo: 14,
  lancador_ossos: 15,
  pistola_sangue: 16,
  canhao_gravitacional: 17,
  arma_dimensional: 18,
  canhao_apocaliptico: 19,
  feixe_prisma_infernal: 20,
  raio_orbital_abissal: 21,
};

export function getAtlasHunterSuitSprite(suitId: string): HTMLCanvasElement | null {
  if (!store.loaded) return null;
  const idx = SUIT_INDEX_MAP[suitId] ?? 0;
  return store.hunterSuits[idx] ?? null;
}

export function getAtlasHunterArticulatedSlices(suitId: string): ArticulatedSuitSlices | null {
  if (!store.loaded) return null;
  const idx = SUIT_INDEX_MAP[suitId] ?? 0;
  const existing = store.hunterSuitArticulated.get(idx);
  if (existing) return existing;
  const full = store.hunterSuits[idx];
  if (!full) return null;
  const slices = buildArticulatedSuitSlices(full);
  store.hunterSuitArticulated.set(idx, slices);
  return slices;
}

// Unified 20-Suit mapping onto the 4 uncut Unarmed Full-Body Sprite Archetypes
// Row 0 = Hat & Trenchcoat | Row 1 = Crimson Hooded Assassin | Row 2 = Heavy Steampunk Mech | Row 3 = Skull/Hood Inquisitor
const UNARMED_ARCHETYPE_MAP: Record<string, { row: number; tint?: string; tintAlpha?: number }> = {
  cacador_enferrujado: { row: 0 },
  executor_infernal: { row: 0, tint: '#dc2626', tintAlpha: 0.24 },
  vagabundo_inferno: { row: 0, tint: '#ea580c', tintAlpha: 0.2 },
  peregrino_caos: { row: 0, tint: '#9333ea', tintAlpha: 0.28 },

  guardiao_sangue: { row: 1 },
  sombra_vermelha: { row: 1, tint: '#7f1d1d', tintAlpha: 0.2 },
  senhor_abismo: { row: 1, tint: '#7e22ce', tintAlpha: 0.32 },
  demonio_mecanico: { row: 1, tint: '#b91c1c', tintAlpha: 0.28 },

  soldado_apocaliptico: { row: 2 },
  maquina_guerra: { row: 2, tint: '#b45309', tintAlpha: 0.16 },
  engenheiro_trevas: { row: 2, tint: '#d97706', tintAlpha: 0.22 },
  cacador_eletrico: { row: 2, tint: '#0284c7', tintAlpha: 0.3 },
  conquistador_sombrio: { row: 2, tint: '#991b1b', tintAlpha: 0.24 },
  guerreiro_demoniaco: { row: 2, tint: '#ea580c', tintAlpha: 0.26 },

  cavaleiro_ossos: { row: 3 },
  sacerdote_morte: { row: 3, tint: '#475569', tintAlpha: 0.18 },
  exterminador_biologico: { row: 3, tint: '#65a30d', tintAlpha: 0.3 },
  senhor_peste: { row: 3, tint: '#4d7c0f', tintAlpha: 0.28 },
  cacador_celestial: { row: 3, tint: '#facc15', tintAlpha: 0.26 },
  cacador_almas: { row: 3, tint: '#06b6d4', tintAlpha: 0.3 },
};

const unarmedTintCache = new Map<string, HunterRunAnimSet>();

export function getAtlasHunterUnarmedAnim(suit: SuitDefinition): HunterRunAnimSet | null {
  if (!store.loaded || store.hunterUnarmedSets.length < 4) return null;
  const cfg = UNARMED_ARCHETYPE_MAP[suit.id] ?? { row: 0 };
  const base = store.hunterUnarmedSets[cfg.row];
  if (!base) return null;
  if (!cfg.tint || !cfg.tintAlpha) return base;

  const existing = unarmedTintCache.get(suit.id);
  if (existing) return existing;

  const tintOne = (src: HTMLCanvasElement, tag: string) =>
    getTintedSprite(src, `unarmed:${suit.id}:${tag}`, cfg.tint!, cfg.tintAlpha!);

  const set: HunterRunAnimSet = {
    idle: tintOne(base.idle, 'idle'),
    run: base.run.map((fr, idx) => tintOne(fr, `r${idx}`)),
  };
  unarmedTintCache.set(suit.id, set);
  return set;
}

export function getUiFrameDataUrl(kind: UiFrameKind): string | null {
  return store.uiFrameUrls ? store.uiFrameUrls[kind] : null;
}

export function getPowerIconUrl(key: PowerIconKey): string | null {
  return store.powerIconUrls ? (store.powerIconUrls[key] ?? null) : null;
}

export function getAtlasEpicChest(tier: 'demonic' | 'legendary', open: boolean): HTMLCanvasElement | null {
  if (!store.loaded || !store.epicChests) return null;
  if (tier === 'legendary') {
    return open ? store.epicChests.legendaryOpen : store.epicChests.legendaryClosed;
  }
  return open ? store.epicChests.demonicOpen : store.epicChests.demonicClosed;
}

export function getAtlasHunterRunAnim(suit: SuitDefinition): HunterRunAnimSet | null {
  if (!store.loaded || store.hunterRunSets.length < 4) return null;
  const row = HUNTER_RUN_CYCLE_MAP[suit.id];
  if (row === undefined) return null;
  return store.hunterRunSets[row] ?? null;
}

export function getAtlasHunterDirectAnim(suit: SuitDefinition): TwoFrameAnimSet | null {
  if (!store.loaded) return null;
  const row = DIRECT_HUNTER_ARCHETYPE[suit.id];
  if (row === undefined) return null;
  return store.hunterArchetypes[row] ?? null;
}

export function getAtlasWeaponSprite(weaponId: string): HTMLCanvasElement | null {
  if (!store.loaded) return null;
  const idx = WEAPON_INDEX_MAP[weaponId] ?? 0;
  return store.weapons[idx] ?? null;
}

/**
 * Selects which of the 8 Nano Banana creature 2-walk/2-attack rows fits any of the 200 creatures or 8 bosses.
 */
function pickCreatureRowIndex(def: CreatureDefinition, isBoss: boolean): number {
  if (isBoss) return 7; // Colossal Horned Demon Boss
  if (def.category === 'flying') {
    if (def.family === 'sky_parasite' || def.family === 'wraith_spitter' || def.traits.hasSpines) {
      return 5; // Skeletal Gargoyle / Abyssal Winged Fiend
    }
    return 4; // Flying Winged Skinwalker Bat Demon
  }
  if (def.ai === 'ranged' || def.ai === 'summoner' || def.traits.hasTentacles) {
    return 6; // Cursed Tentacle Cultist Horror
  }
  if (def.category === 'large') {
    return 3; // Large Hulking Horned Brute
  }
  if (def.category === 'small') {
    return 0; // Small Fast Crawler Ghoul
  }
  // Medium creatures split between classic bloodied Skinwalker (1) and skeletal/toxic bio-horror (2)
  if (def.family === 'skinwalker' || def.family === 'hell_soldier' || def.family === 'corrupted_hunter') {
    return 1;
  }
  return 2;
}

/**
 * Applies a subtle cached palette tint overlay so all 200 creature variants keep crisp Nano Banana
 * pixel art shading while visually reflecting toxic, infernal, bone, cursed, or abyssal variants.
 */
function getTintedSprite(
  base: HTMLCanvasElement,
  cacheKey: string,
  tintColor: string,
  alpha: number
): HTMLCanvasElement {
  if (alpha <= 0.02) return base;
  const existing = tintedCache.get(cacheKey);
  if (existing) return existing;

  if (tintedCache.size >= MAX_TINT_CACHE) {
    const oldest = tintedCache.keys().next().value;
    if (oldest) tintedCache.delete(oldest);
  }

  const out = makeCanvas(base.width, base.height);
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(base, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = tintColor;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  tintedCache.set(cacheKey, out);
  return out;
}

function parseHexRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const n = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Generates a cached crisp silhouette contour + directional rim-light & luminance boost
 * around any character or creature sprite so actors NEVER blend invisibly into dark terrain!
 */
export function getOutlinedSprite(
  base: HTMLCanvasElement,
  cacheKey: string,
  rimHex: string,
  options: { brightnessBoost?: number; rimAlpha?: number; darkOuter?: boolean } = {}
): HTMLCanvasElement {
  const existing = outlinedCache.get(cacheKey);
  if (existing) return existing;

  if (outlinedCache.size >= MAX_OUTLINE_CACHE) {
    const oldest = outlinedCache.keys().next().value;
    if (oldest) outlinedCache.delete(oldest);
  }

  const pad = 2;
  const w = base.width + pad * 2;
  const h = base.height + pad * 2;
  const out = makeCanvas(w, h);
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(base, pad, pad);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const origAlpha = new Uint8Array(w * h);
  const boost = options.brightnessBoost ?? 1.0;

  // 1. Copy alpha mask & optionally lift dark-creature contrast/brightness against ground
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    origAlpha[i] = d[p + 3];
    if (boost > 1.01 && d[p + 3] > 24) {
      d[p] = Math.min(255, Math.round(d[p] * boost + 9));
      d[p + 1] = Math.min(255, Math.round(d[p + 1] * boost + 7));
      d[p + 2] = Math.min(255, Math.round(d[p + 2] * boost + 7));
    }
  }

  const [rr, rg, rb] = parseHexRgb(rimHex);
  const rimAlpha = Math.round(Math.max(0, Math.min(1, options.rimAlpha ?? 0.85)) * 255);
  const darkOuter = options.darkOuter !== false;

  // 2. Single-pass 8-neighbor silhouette rim (luminous rim on 1px halo, crisp dark ink anchor on 2px halo)
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (origAlpha[idx] > 24) continue;

      const near1 =
        origAlpha[idx - 1] > 24 ||
        origAlpha[idx + 1] > 24 ||
        origAlpha[idx - w] > 24 ||
        origAlpha[idx + w] > 24;

      if (near1) {
        // Directional emphasis: upper & side edges glow crisper like moonlight/rim lighting
        const topOrSide = origAlpha[idx + w] > 24 || origAlpha[idx + 1] > 24 || origAlpha[idx - 1] > 24;
        const p = idx * 4;
        d[p] = rr;
        d[p + 1] = rg;
        d[p + 2] = rb;
        d[p + 3] = topOrSide ? rimAlpha : Math.round(rimAlpha * 0.72);
        continue;
      }

      if (darkOuter) {
        const nearDiag =
          origAlpha[idx - w - 1] > 24 ||
          origAlpha[idx - w + 1] > 24 ||
          origAlpha[idx + w - 1] > 24 ||
          origAlpha[idx + w + 1] > 24;
        if (nearDiag) {
          const p = idx * 4;
          d[p] = 8;
          d[p + 1] = 6;
          d[p + 2] = 10;
          d[p + 3] = 210;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  outlinedCache.set(cacheKey, out);
  return out;
}

const sinisterArmedTintCache = new Map<string, HTMLCanvasElement[]>();

/**
 * Returns the 6-frame Sinister Steampunk Running-While-Holding-Weapon spritesheet
 * (painted directly over the user's running reference image!), tinted cleanly to the suit.
 */
export function getSinisterArmedRunFrames(
  suit: SuitDefinition,
  variant: 'shotgun' | 'mech'
): HTMLCanvasElement[] | null {
  if (!store.loaded) return null;
  const baseFrames = variant === 'mech' ? store.sinisterMech6 : store.sinisterArmed6;
  if (!baseFrames || baseFrames.length < 6) return null;

  const cfg = UNARMED_ARCHETYPE_MAP[suit.id];
  const cacheKey = `sinarmed:${variant}:${suit.id}`;
  const cached = sinisterArmedTintCache.get(cacheKey);
  if (cached) return cached;

  const frames = baseFrames.map((fr, idx) => {
    const tinted =
      cfg?.tint && cfg?.tintAlpha
        ? getTintedSprite(fr, `${cacheKey}:t:${idx}`, cfg.tint, cfg.tintAlpha * 0.85)
        : fr;
    return getOutlinedSprite(tinted, `${cacheKey}:ol:${idx}`, suit.palette.visor || '#f59e0b', {
      brightnessBoost: 1.08,
      rimAlpha: 0.86,
      darkOuter: true,
    });
  });
  sinisterArmedTintCache.set(cacheKey, frames);
  return frames;
}

export function getAtlasCreatureFrame(
  def: CreatureDefinition,
  isAttacking: boolean,
  frame2: 0 | 1,
  isBoss: boolean
): HTMLCanvasElement | null {
  if (!store.loaded || store.creatureRows.length < 8) return null;
  const rowIdx = pickCreatureRowIndex(def, isBoss);
  const animSet = store.creatureRows[rowIdx];
  const base = isAttacking ? animSet.attack[frame2] : animSet.walk[frame2];

  // Subtle variant tint for variety across the 200 creatures
  const variantIdx = (def.id - 1) % 10;
  let colored = base;
  if (variantIdx !== 0 && !isBoss) {
    const tintAlpha = variantIdx % 3 === 1 ? 0.16 : 0.24;
    const key = `ct:${rowIdx}:${isAttacking ? 'a' : 'w'}:${frame2}:${def.palette.accent}:${variantIdx}`;
    colored = getTintedSprite(base, key, def.palette.accent, tintAlpha);
  }

  // High-contrast silhouette rim & luminance boost so creatures NEVER blend invisibly into dark terrain!
  const isToxic =
    def.ai === 'toxic_spitter' ||
    def.palette.eye === '#84cc16' ||
    def.palette.eye === '#a3e635' ||
    def.name.toLowerCase().includes('tóxic');
  const rimColor = isBoss
    ? '#fbbf24'
    : isToxic
    ? '#a3e635'
    : def.category === 'flying'
    ? '#f472b6'
    : def.category === 'large'
    ? '#fb923c'
    : def.ai === 'ranged' || def.ai === 'summoner'
    ? '#c084fc'
    : '#f87171';

  const olKey = `col:${rowIdx}:${isAttacking ? 'a' : 'w'}:${frame2}:${rimColor}:${variantIdx}:${isBoss ? 1 : 0}`;
  return getOutlinedSprite(colored, olKey, rimColor, {
    brightnessBoost: isBoss ? 1.24 : 1.19,
    rimAlpha: isBoss ? 0.96 : 0.78,
    darkOuter: true,
  });
}

export function getAtlasBossSprite(
  archetype: string,
  animTime: number,
  tintHex?: string,
  glowHex = '#fbbf24'
): HTMLCanvasElement | null {
  if (!store.loaded || store.creatureRows.length < 8) return null;
  let rowIdx = 7;
  if (archetype.startsWith('dragon')) rowIdx = 4;
  else if (archetype === 'seraphim') rowIdx = 5;
  else if (archetype.startsWith('reaper')) rowIdx = 6;
  else if (archetype === 'colossus' || archetype.startsWith('glutton')) rowIdx = 3;
  else if (archetype === 'broodqueen') rowIdx = 6;

  const animSet = store.creatureRows[rowIdx];
  const frame4 = Math.floor(animTime * 4) % 4;
  const base = frame4 < 2 ? animSet.walk[frame4 as 0 | 1] : animSet.attack[(frame4 - 2) as 0 | 1];
  const tinted = tintHex
    ? getTintedSprite(base, `boss-t:${archetype}:${rowIdx}:${frame4}:${tintHex}`, tintHex, 0.28)
    : base;
  return getOutlinedSprite(
    tinted,
    `boss-ol:${archetype}:${rowIdx}:${frame4}:${tintHex ?? 'none'}:${glowHex}`,
    glowHex,
    {
      brightnessBoost: 1.26,
      rimAlpha: 0.96,
      darkOuter: true,
    }
  );
}

export function getAtlasSceneryProp(
  biomeId: BiomeId,
  kind: 'bio_tree' | 'buried_rock' | 'ribcage' | 'altar' | 'torch' | 'ruin_pillar' | 'destructible',
  variant: number,
  destructibleType?: 'crate' | 'barrel' | 'chest'
): HTMLCanvasElement | null {
  const bank = store.props;
  if (!store.loaded || !bank) return null;

  if (kind === 'bio_tree') {
    // Defense-in-depth: non-soil biomes NEVER show organic trees even if queried directly!
    if (biomeId === 'steampunk_ruins') return variant % 2 === 0 ? bank.steamFurnace : bank.steamGears;
    if (biomeId === 'demon_graveyard') return variant % 2 === 0 ? bank.cryptMausoleum : bank.pillars[0];
    if (biomeId === 'infernal_lava' || biomeId === 'infestation_craters') return bank.volcanicSpire;

    const biomePreferred: Record<BiomeId, number[]> = {
      bio_forest: [0, 2, 1, 3, 4],
      blood_swamp: [0, 1, 4, 2, 3],
      demon_graveyard: [0, 3, 1, 2, 4],
      steampunk_ruins: [0, 3, 2, 1, 4],
      flesh_woods: [4, 1, 0, 3, 2],
      corpse_plains: [0, 3, 4, 1, 2],
      infernal_lava: [1, 3, 0, 4, 2],
      infestation_craters: [2, 0, 4, 1, 3],
    };
    const order = biomePreferred[biomeId] ?? [0, 1, 2, 3];
    return bank.trees[order[variant % order.length]];
  }

  if (kind === 'buried_rock') {
    if (biomeId === 'steampunk_ruins') {
      const pool = [bank.steamGears, bank.steamBoiler, bank.barricade];
      return pool[variant % pool.length];
    }
    if (biomeId === 'demon_graveyard') {
      const pool = [bank.pillars[0], bank.rocks[0], bank.rocks[3]];
      return pool[variant % pool.length];
    }
    if (biomeId === 'infernal_lava') {
      const pool = [bank.volcanicSpire, bank.rocks[0], bank.rocks[2]];
      return pool[variant % pool.length];
    }
    if (biomeId === 'infestation_craters') {
      const pool = [bank.volcanicSpire, bank.rocks[2], bank.rocks[0]];
      return pool[variant % pool.length];
    }
    if (biomeId === 'corpse_plains' && variant % 2 === 1) {
      return bank.barricade;
    }
    const biomeRock: Record<BiomeId, number[]> = {
      bio_forest: [0, 1, 3, 4, 2],
      blood_swamp: [0, 1, 2, 3, 4],
      demon_graveyard: [0, 3, 1, 4, 2],
      steampunk_ruins: [0, 4, 1, 3, 2],
      flesh_woods: [0, 3, 2, 1, 4],
      corpse_plains: [0, 3, 1, 2, 4],
      infernal_lava: [0, 2, 4, 1, 3],
      infestation_craters: [0, 2, 1, 4, 3],
    };
    const order = biomeRock[biomeId] ?? [0, 1, 2, 3];
    return bank.rocks[order[variant % order.length]];
  }

  if (kind === 'ribcage') {
    if (biomeId === 'steampunk_ruins') return variant % 2 === 0 ? bank.steamBoiler : bank.barricade;
    return bank.ribcages[variant % bank.ribcages.length];
  }
  if (kind === 'ruin_pillar' || kind === 'altar') {
    if (biomeId === 'steampunk_ruins') {
      const pool = [bank.steamFurnace, bank.steamBoiler, bank.pillars[2], bank.steamGears];
      return pool[variant % pool.length];
    }
    if (biomeId === 'demon_graveyard') {
      return variant % 2 === 0 ? bank.cryptMausoleum : bank.pillars[0];
    }
    if (biomeId === 'infernal_lava') {
      return variant % 2 === 0 ? bank.volcanicSpire : bank.bloodObelisk;
    }
    if (biomeId === 'blood_swamp' || biomeId === 'flesh_woods' || biomeId === 'infestation_craters') {
      return variant % 2 === 0 ? bank.bloodObelisk : bank.volcanicSpire;
    }
    return bank.pillars[variant % bank.pillars.length];
  }
  if (kind === 'torch') {
    // Gothic wrought-iron brazier lamp in graveyard/ruins/plains, heavy iron brazier in wild/infernal biomes
    if (biomeId === 'demon_graveyard' || biomeId === 'steampunk_ruins' || biomeId === 'corpse_plains') {
      return bank.ironLamp;
    }
    return bank.brazier;
  }
  if (kind === 'destructible') {
    if (destructibleType === 'chest') return bank.chest;
    if (destructibleType === 'barrel') return bank.barrel;
    return bank.crate;
  }
  return null;
}
