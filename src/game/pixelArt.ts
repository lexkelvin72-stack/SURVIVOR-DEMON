import {
  CreatureAnimState,
  CreatureDefinition,
  CreatureRarityTier,
  HunterAnimState,
  SuitDefinition,
  WeaponDefinition,
} from './types';
import {
  getAtlasCreatureFrame,
  getAtlasWeaponSprite,
  getOutlinedSprite,
} from './spriteAtlas';
import { renderStudioHunter } from './spriteStudio';

// Clean pixel-art sprite generator (NO baked VFX — effects are strictly rendered in gameplay!)
// Uses an LRU-bounded offscreen canvas cache so sprites draw at full 60fps with crisp nearest-neighbor scaling.

const MAX_CACHE_ENTRIES = 900;
const spriteCache = new Map<string, HTMLCanvasElement>();

function getCachedCanvas(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const existing = spriteCache.get(key);
  if (existing) return existing;

  if (spriteCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = spriteCache.keys().next().value;
    if (oldest) spriteCache.delete(oldest);
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  spriteCache.set(key, canvas);
  return canvas;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function outlinedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#090709'
) {
  px(ctx, x - 1, y - 1, w + 2, h + 2, outline);
  px(ctx, x, y, w, h, fill);
}

export interface HunterArmorParts {
  backpack: HTMLCanvasElement;
  cloak: HTMLCanvasElement;
  leg: HTMLCanvasElement;
  torso: HTMLCanvasElement;
  pauldron: HTMLCanvasElement;
  head: HTMLCanvasElement;
  arm: HTMLCanvasElement;
  wing?: HTMLCanvasElement;
}

/**
 * Generates separate, clean pixel-art armor parts for any of the 20 Steampunk Hunter suits.
 * Each armor piece (backpack, cloak, legs/boots, torso, pauldrons, head/helmet, arms, wings)
 * is cached independently so it can articulate smoothly during walking, running, shooting, and reloading.
 * ZERO baked VFX!
 */
export function getHunterArmorParts(suit: SuitDefinition): HunterArmorParts {
  const p = suit.palette;

  const backpack = getCachedCanvas(`part:backpack:${suit.id}`, 12, 16, (ctx) => {
    outlinedRect(ctx, 2, 3, 7, 11, p.armorDark);
    px(ctx, 3, 4, 5, 9, p.rust);
    px(ctx, 4, 5, 3, 2, p.accent); // brass pressure gauge
    px(ctx, 4, 9, 3, 2, p.armorLight); // lower canister band
    outlinedRect(ctx, 4, 1, 3, 2, p.armorLight); // exhaust chimney
  });

  const cloak = getCachedCanvas(`part:cloak:${suit.id}`, 14, 16, (ctx) => {
    outlinedRect(ctx, 3, 1, 8, 12, p.cloak);
    px(ctx, 4, 2, 4, 9, p.armorDark);
    px(ctx, 8, 3, 2, 8, p.cloak);
    // tattered lower hem
    px(ctx, 3, 13, 2, 2, p.cloak);
    px(ctx, 7, 13, 3, 2, p.cloak);
  });

  const leg = getCachedCanvas(`part:leg:${suit.id}`, 10, 14, (ctx) => {
    // Thigh armor plate
    outlinedRect(ctx, 2, 1, 5, 5, p.armorDark);
    px(ctx, 3, 2, 3, 3, p.armor);
    // Knee rivet
    px(ctx, 3, 5, 3, 2, p.accent);
    // Heavy greave + steampunk rusted boot
    outlinedRect(ctx, 2, 7, 5, 4, p.armorDark);
    px(ctx, 3, 7, 3, 3, p.armorLight);
    outlinedRect(ctx, 2, 10, 6, 3, p.rust);
    px(ctx, 5, 11, 2, 1, p.armorLight);
  });

  const torso = getCachedCanvas(`part:torso:${suit.id}`, 18, 16, (ctx) => {
    const bw = p.bulky ? 14 : 12;
    const bx = Math.floor((18 - bw) / 2);
    outlinedRect(ctx, bx, 2, bw, 12, p.armor);
    px(ctx, bx + 1, 3, bw - 2, 4, p.armorLight); // chest plate bevel
    px(ctx, bx + 2, 7, bw - 4, 3, p.armorDark); // recessed mechanical core
    px(ctx, bx + 3, 8, bw - 6, 1, p.accent); // pressure pipe strip
    px(ctx, bx + 1, 10, bw - 2, 3, p.rust); // leather/iron utility belt
    px(ctx, 8, 10, 2, 3, p.accent); // belt buckle
  });

  const pauldron = getCachedCanvas(`part:pauldron:${suit.id}`, 10, 10, (ctx) => {
    const w = p.bulky ? 7 : 6;
    outlinedRect(ctx, 2, 2, w, 6, p.armorLight);
    px(ctx, 3, 3, w - 2, 2, p.armor);
    px(ctx, 3, 5, w - 2, 2, p.rust);
    px(ctx, 4, 2, 2, 1, p.accent); // rivet
  });

  const head = getCachedCanvas(`part:head:${suit.id}`, 20, 18, (ctx) => {
    const cx = 10;
    const hy = 7;
    outlinedRect(ctx, cx - 4, hy, 8, 8, p.armorDark);
    px(ctx, cx - 3, hy + 1, 6, 6, p.armor);

    switch (p.headgear) {
      case 'hat':
        outlinedRect(ctx, cx - 8, hy - 1, 16, 2, p.cloak);
        outlinedRect(ctx, cx - 4, hy - 5, 8, 4, p.cloak);
        px(ctx, cx - 4, hy - 2, 8, 1, p.rust);
        break;
      case 'hood':
        outlinedRect(ctx, cx - 5, hy - 3, 10, 5, p.cloak);
        px(ctx, cx - 4, hy - 2, 8, 3, p.armorDark);
        break;
      case 'skull':
        px(ctx, cx - 3, hy + 1, 6, 6, '#dfd5c5');
        px(ctx, cx - 2, hy + 6, 4, 1, '#9c9080');
        break;
      case 'horns':
        outlinedRect(ctx, cx - 6, hy - 5, 2, 6, p.armorLight);
        outlinedRect(ctx, cx + 4, hy - 5, 2, 6, p.armorLight);
        px(ctx, cx - 4, hy - 1, 8, 2, p.armorDark);
        break;
      case 'plague':
        outlinedRect(ctx, cx - 5, hy - 2, 10, 4, p.cloak);
        outlinedRect(ctx, cx + 3, hy + 4, 5, 2, '#d4cdc5');
        break;
      case 'halo':
        px(ctx, cx - 4, hy - 5, 8, 1, p.accent);
        px(ctx, cx - 5, hy - 4, 1, 1, p.accent);
        px(ctx, cx + 4, hy - 4, 1, 1, p.accent);
        break;
      case 'crown':
        outlinedRect(ctx, cx - 4, hy - 4, 8, 3, p.accent);
        break;
      default:
        outlinedRect(ctx, cx - 4, hy - 2, 8, 3, p.armorLight);
        px(ctx, cx - 2, hy - 1, 4, 1, p.rust);
        break;
    }

    // Supernatural solid-pixel visor eyes (no baked halo)
    px(ctx, cx, hy + 3, 2, 2, p.visor);
    px(ctx, cx + 3, hy + 3, 1, 2, p.visor);
  });

  const arm = getCachedCanvas(`part:arm:${suit.id}`, 12, 8, (ctx) => {
    outlinedRect(ctx, 1, 2, 6, 4, p.armorDark);
    px(ctx, 2, 3, 4, 2, p.armorLight);
    outlinedRect(ctx, 6, 2, 4, 4, p.rust); // mechanical gauntlet
    px(ctx, 8, 3, 2, 2, p.accent);
  });

  let wing: HTMLCanvasElement | undefined;
  if (p.wings) {
    wing = getCachedCanvas(`part:wing:${suit.id}`, 16, 14, (ctx) => {
      outlinedRect(ctx, 1, 2, 13, 5, p.cloak);
      px(ctx, 2, 3, 11, 2, p.accent);
      outlinedRect(ctx, 4, 7, 8, 4, p.armorDark);
      px(ctx, 5, 8, 6, 2, p.rust);
    });
  }

  return { backpack, cloak, leg, torso, pauldron, head, arm, wing };
}

export interface ArticulatedHunterDrawOpts {
  x: number;
  y: number; // ground foot center
  scale?: number;
  anim: HunterAnimState;
  gaitPhase: number; // continuous radians driven by movement distance
  idleTime: number; // continuous seconds for breathing
  facingRight: boolean;
  aimAngle?: number; // world radians
  recoilOffset?: number;
  reloadProgress?: number;
  weapon?: WeaponDefinition | null;
  weaponLevel?: number;
  hitFlash?: boolean;
  squashX?: number;
  squashY?: number;
}

/**
 * Draws the Steampunk Hunter by assembling all separate armor parts with real articulated
 * motion: swinging legs & boots, swaying cloak, bobbing backpack/torso, rocking pauldrons,
 * head tracking, and weapon-gripping arms with pump-reload and recoil kinematics!
 */
export function drawArticulatedHunter(
  ctx: CanvasRenderingContext2D,
  suit: SuitDefinition,
  opts: ArticulatedHunterDrawOpts
) {
  const scale = opts.scale ?? 1.65;
  const isMoving = opts.anim === 'walk' || opts.anim === 'run';
  const isRun = opts.anim === 'run';
  const isDodge = opts.anim === 'dodge';
  const isDeath = opts.anim === 'death';
  const isHurt = opts.anim === 'hurt';
  const isReload = opts.anim === 'reload';
  const isShoot = opts.anim === 'shoot' || opts.anim === 'recoil' || (opts.recoilOffset ?? 0) > 1.2;
  const isPower = opts.anim === 'power';

  // Uncut Sprite Studio Pipeline: full-body Unarmed Idle + 4-Step Wide-Leg Run frames + dynamic 1H/2H weapon mount (ZERO body slicing!)
  if (renderStudioHunter(ctx, suit, opts)) {
    return;
  }

  const parts = getHunterArmorParts(suit);
  const sx = (opts.squashX ?? 1) * scale;
  const sy = (opts.squashY ?? 1) * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(opts.x), Math.round(opts.y));
  ctx.scale(opts.facingRight ? sx : -sx, sy);

  if (isDeath) {
    ctx.rotate(-Math.PI * 0.45);
    ctx.translate(-8, -6);
    ctx.drawImage(parts.cloak, -10, -10);
    ctx.drawImage(parts.leg, -4, -2);
    ctx.drawImage(parts.torso, -9, -15);
    ctx.drawImage(parts.head, -10, -28);
    ctx.restore();
    return;
  }

  // Kinematics driven by walk gaitPhase (distance-synced!) & breathing
  const strideAmp = isMoving ? (isRun ? 0.62 : 0.46) : 0;
  const legSwing = Math.sin(opts.gaitPhase) * strideAmp;
  const legLiftA = isMoving ? Math.max(0, -Math.cos(opts.gaitPhase)) * 3.0 : 0;
  const legLiftB = isMoving ? Math.max(0, Math.cos(opts.gaitPhase)) * 3.0 : 0;

  const walkBob = isMoving ? Math.abs(Math.sin(opts.gaitPhase)) * -2.2 : Math.sin(opts.idleTime * 2.8) * 0.6;
  const packLag = isMoving ? Math.abs(Math.sin(opts.gaitPhase - 0.5)) * -2.4 : Math.sin(opts.idleTime * 2.8 - 0.5) * 0.7;
  const torsoTilt = isDodge ? 0.28 : isHurt ? -0.22 : isRun ? 0.14 : isMoving ? 0.08 : 0;
  const recoilPush = (opts.recoilOffset ?? 0) * 0.4;
  const cloakSway = isMoving
    ? -0.26 + Math.sin(opts.gaitPhase * 1.0 - 0.6) * 0.16
    : Math.sin(opts.idleTime * 2.1) * 0.06;

  // 1. Back Wing (if suit has mechanical wings)
  if (parts.wing) {
    const wingBeat = Math.sin(isMoving ? opts.gaitPhase : opts.idleTime * 3.2) * 0.28;
    ctx.save();
    ctx.translate(-4, -23 + walkBob);
    ctx.rotate(-0.2 + wingBeat);
    ctx.drawImage(parts.wing, -13, -7);
    ctx.restore();
  }

  // 2. Cloak / Trenchcoat tail (pivots from upper back)
  ctx.save();
  ctx.translate(-4, -18 + walkBob);
  ctx.rotate(cloakSway + torsoTilt * 0.5);
  ctx.drawImage(parts.cloak, -9, 0);
  ctx.restore();

  // 3. Steampunk Backpack + Pressure Tank (pivots with torso tilt + spring bob)
  ctx.save();
  ctx.translate(-6 - recoilPush * 0.5, -21 + packLag);
  ctx.rotate(torsoTilt);
  ctx.drawImage(parts.backpack, -7, -6);
  ctx.restore();

  // 4. Back Leg & Heavy Boot
  ctx.save();
  ctx.translate(-1, -13 + walkBob * 0.35 - legLiftB);
  ctx.rotate(-legSwing);
  ctx.drawImage(parts.leg, -4, 0);
  ctx.restore();

  // 5. Back Pauldron & Back Arm
  ctx.save();
  ctx.translate(-4 - recoilPush * 0.5, -23 + walkBob);
  ctx.rotate(torsoTilt - legSwing * 0.35);
  ctx.drawImage(parts.pauldron, -5, -4);
  ctx.restore();

  // 6. Front Leg & Heavy Boot
  ctx.save();
  ctx.translate(2, -13 + walkBob * 0.35 - legLiftA);
  ctx.rotate(legSwing);
  ctx.drawImage(parts.leg, -4, 0);
  ctx.restore();

  // 7. Armored Torso Core
  ctx.save();
  ctx.translate(-recoilPush * 0.6, -16 + walkBob);
  ctx.rotate(torsoTilt);
  ctx.drawImage(parts.torso, -9, -11);

  // 8. Head / Helmet / Mask (mounted on neck pivot)
  ctx.save();
  const headBob = Math.sin(isMoving ? opts.gaitPhase * 2 : opts.idleTime * 2.8) * 0.35;
  ctx.translate(0, -11 + headBob);
  ctx.rotate(-torsoTilt * 0.4 + (isHurt ? -0.15 : 0));
  ctx.drawImage(parts.head, -10, -14);
  ctx.restore();

  // 9. Front Wing (if suit has wings)
  if (parts.wing) {
    const wingBeat = Math.sin(isMoving ? opts.gaitPhase + 0.3 : opts.idleTime * 3.2) * 0.25;
    ctx.save();
    ctx.translate(4, -8);
    ctx.scale(-0.85, 0.85);
    ctx.rotate(-0.15 - wingBeat);
    ctx.drawImage(parts.wing, -12, -7);
    ctx.restore();
  }

  // 10. Front Shoulder Pauldron
  ctx.save();
  ctx.translate(4, -8);
  ctx.rotate(legSwing * 0.3 + (isPower ? -0.5 : 0));
  ctx.drawImage(parts.pauldron, -4, -4);
  ctx.restore();

  // 11. Articulated Weapon + Front Arm gripping the gun
  let localAim = 0;
  if (opts.aimAngle !== undefined) {
    if (opts.facingRight) {
      localAim = opts.aimAngle;
    } else {
      // Mirror angle into flipped local space
      localAim = Math.PI - opts.aimAngle;
    }
    // Clamp weapon pitch to natural human range
    while (localAim > Math.PI) localAim -= Math.PI * 2;
    while (localAim < -Math.PI) localAim += Math.PI * 2;
    localAim = Math.max(-1.05, Math.min(1.05, localAim));
  }

  const pumpShift = isReload ? Math.sin((opts.reloadProgress ?? 0) * Math.PI * 2) * -3.5 : 0;
  const powerRaise = isPower ? -0.65 : 0;

  ctx.save();
  ctx.translate(2, -4);
  ctx.rotate(localAim + powerRaise);

  // Back supporting hand/arm reaching forward to pump forend
  ctx.drawImage(parts.arm, 1 + pumpShift - recoilPush, -2);

  // Equipped weapon sprite (clean pixel art, no baked VFX)
  if (opts.weapon) {
    const wSprite = getWeaponSprite(opts.weapon, opts.weaponLevel ?? 1);
    ctx.drawImage(wSprite, -4 - recoilPush, -9);
  }

  // Front trigger arm
  ctx.drawImage(parts.arm, -4 - recoilPush * 0.8, -1);
  ctx.restore();

  ctx.restore(); // end torso group

  // Optional clean white hit-flash silhouette overlay (gameplay feedback only)
  if (opts.hitFlash) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 240, 230, 0.72)';
    ctx.fillRect(-24, -42, 48, 46);
  }

  ctx.restore();
}

/**
 * Convenience single-frame canvas snapshot of the articulated hunter (used for HUD portrait).
 */
export function getHunterSprite(
  suit: SuitDefinition,
  anim: HunterAnimState,
  frame: number,
  facingRight: boolean
): HTMLCanvasElement {
  const f = frame % 4;
  const key = `hunter_comp:${suit.id}:${anim}:${f}:${facingRight ? 1 : 0}`;
  return getCachedCanvas(key, 44, 48, (ctx) => {
    drawArticulatedHunter(ctx, suit, {
      x: 22,
      y: 44,
      scale: 1,
      anim,
      gaitPhase: (f / 4) * Math.PI * 2,
      idleTime: f * 0.4,
      facingRight,
    });
  });
}

/**
 * Generates a clean 36x18 pixel-art weapon sprite (evolution level 1..5).
 * Strictly NO baked muzzle flashes, flames, lightning, or glow halos!
 */
export function getWeaponSprite(weapon: WeaponDefinition, level: number): HTMLCanvasElement {
  const atlasWeapon = getAtlasWeaponSprite(weapon.id);
  if (atlasWeapon) return atlasWeapon;

  const lv = Math.max(1, Math.min(5, level));
  const key = `weapon:${weapon.id}:${lv}`;

  return getCachedCanvas(key, 36, 18, (ctx) => {
    const p = weapon.palette;
    const isEvo = lv >= 3;
    const isMax = lv >= 5;
    const bodyCol = isMax ? '#5e1a20' : p.body;
    const trimCol = isEvo ? p.trim : p.metal;

    if (weapon.silhouette === 'pistol') {
      // Stock & grip
      outlinedRect(ctx, 8, 10, 5, 6, p.wood);
      outlinedRect(ctx, 10, 6, 9, 5, bodyCol);
      px(ctx, 12, 7, 5, 3, p.metal); // cylinder
      // Long barrel
      outlinedRect(ctx, 18, 6, 11 + (lv >= 4 ? 2 : 0), 3, p.metal);
      px(ctx, 19, 7, 9, 1, trimCol);
      if (isEvo) px(ctx, 24, 5, 3, 1, trimCol); // iron sight / spikes
      return;
    }

    if (weapon.silhouette === 'heavy') {
      // Heavy pressure / plasma / minigun chassis
      outlinedRect(ctx, 3, 7, 7, 6, p.wood);
      outlinedRect(ctx, 9, 4, 15, 9, bodyCol);
      px(ctx, 11, 5, 11, 2, p.metal);
      px(ctx, 12, 8, 9, 3, trimCol); // chamber / coils / belt
      // Twin / thick barrels
      outlinedRect(ctx, 23, 5, 9 + (isMax ? 2 : 0), 3, p.metal);
      outlinedRect(ctx, 23, 9, 8 + (isMax ? 2 : 0), 3, p.metal);
      if (isEvo) {
        px(ctx, 14, 3, 6, 1, trimCol);
        px(ctx, 27, 4, 2, 1, p.metal);
      }
      if (isMax) {
        outlinedRect(ctx, 29, 4, 4, 9, trimCol); // reinforced demonic muzzle cage
      }
      return;
    }

    if (weapon.silhouette === 'launcher') {
      outlinedRect(ctx, 4, 8, 7, 5, p.wood);
      outlinedRect(ctx, 10, 5, 13, 7, bodyCol);
      outlinedRect(ctx, 22, 4, 9, 9, p.metal);
      px(ctx, 24, 6, 5, 5, trimCol); // drum/mortar bore
      if (isEvo) px(ctx, 14, 4, 6, 2, trimCol);
      return;
    }

    if (weapon.silhouette === 'organic') {
      // Bone / Apocalyptic jagged biomechanical frame
      outlinedRect(ctx, 4, 8, 7, 5, p.wood);
      outlinedRect(ctx, 10, 5, 14, 7, bodyCol);
      px(ctx, 12, 6, 10, 2, p.metal);
      outlinedRect(ctx, 23, 6, 9, 4, p.metal);
      // Jagged bone/iron spines along top & bottom (pure solid pixels)
      px(ctx, 13, 3, 2, 2, trimCol);
      px(ctx, 18, 3, 2, 2, trimCol);
      px(ctx, 24, 4, 2, 2, trimCol);
      px(ctx, 15, 12, 2, 2, p.metal);
      if (isMax) {
        outlinedRect(ctx, 28, 4, 5, 8, trimCol);
      }
      return;
    }

    if (weapon.silhouette === 'rifle') {
      outlinedRect(ctx, 3, 8, 8, 4, p.wood);
      outlinedRect(ctx, 10, 6, 12, 5, bodyCol);
      outlinedRect(ctx, 14, 11, 4, 4, p.metal); // magazine
      outlinedRect(ctx, 21, 7, 11 + (isMax ? 2 : 0), 3, p.metal);
      px(ctx, 12, 7, 8, 2, trimCol);
      if (isEvo) px(ctx, 13, 4, 6, 2, p.metal); // scope rail
      return;
    }

    // Default: Heavy industrial shotgun (Espingarda Infernal & Harpoon)
    outlinedRect(ctx, 3, 8, 8, 5, p.wood);
    outlinedRect(ctx, 10, 6, 11, 5, bodyCol);
    outlinedRect(ctx, 20, 6, 12, 3, p.metal); // main barrel
    outlinedRect(ctx, 18, 9, 10, 3, p.wood); // pump forend
    px(ctx, 12, 7, 7, 2, trimCol);
    if (isEvo) {
      px(ctx, 22, 5, 6, 1, trimCol); // top rib spikes
      px(ctx, 27, 9, 4, 2, p.metal); // under-barrel bayonet/tube
    }
    if (isMax) {
      outlinedRect(ctx, 28, 5, 5, 7, trimCol); // jagged demonic choke
    }
  });
}

/**
 * Generates clean pixel-art sprites for all 200 creatures with family-distinct silhouettes,
 * anatomical traits (wings, horns, spines, tentacles, armor, extra limbs), and full animation states.
 * ZERO baked VFX!
 */
export function getCreatureSprite(
  creature: CreatureDefinition,
  anim: CreatureAnimState,
  frame: number,
  facingRight: boolean,
  isBoss = false,
  rarityTier: CreatureRarityTier = 'normal'
): HTMLCanvasElement {
  const f = frame % 4;
  const isAttack = anim === 'attack';
  const frame2: 0 | 1 = (f % 2) as 0 | 1;

  // High-detail Nano Banana 2-frame walk / 2-frame attack sliced creature sprites
  const rawAtlasFrame = getAtlasCreatureFrame(creature, isAttack, frame2, isBoss);
  if (rawAtlasFrame) {
    const atlasFrame =
      !isBoss && rarityTier !== 'normal'
        ? getOutlinedSprite(
            rawAtlasFrame,
            `cr-tier:${creature.id}:${isAttack ? 1 : 0}:${frame2}:${rarityTier}`,
            rarityTier === 'celestial' ? '#fef08a' : rarityTier === 'legendary' ? '#fbbf24' : '#c084fc',
            { brightnessBoost: 1.12, rimAlpha: 0.94, darkOuter: false }
          )
        : rawAtlasFrame;
    if (facingRight) return atlasFrame;
    const flipKey = `cr-flip:${creature.id}:${isAttack ? 1 : 0}:${frame2}:${isBoss ? 1 : 0}:${rarityTier}`;
    return getCachedCanvas(flipKey, atlasFrame.width, atlasFrame.height, (ctx) => {
      ctx.save();
      ctx.translate(atlasFrame.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(atlasFrame, 0, 0);
      ctx.restore();
    });
  }

  const size = isBoss ? 64 : creature.category === 'large' ? 48 : creature.category === 'small' ? 28 : 36;
  const key = `cr:${creature.id}:${anim}:${f}:${facingRight ? 1 : 0}:${isBoss ? 1 : 0}`;

  return getCachedCanvas(key, size, size, (ctx) => {
    const p = creature.palette;
    const t = creature.traits;
    const cx = Math.floor(size / 2);
    const cy = Math.floor(size / 2) + 2;

    ctx.save();
    if (!facingRight) {
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
    }

    if (anim === 'death') {
      // Collapsed corpse silhouette
      const w = Math.floor(size * 0.56);
      outlinedRect(ctx, cx - Math.floor(w / 2), cy + 4, w, 6, p.skinDark);
      px(ctx, cx - Math.floor(w / 2) + 2, cy + 5, w - 4, 3, p.skin);
      px(ctx, cx - 2, cy + 6, 5, 2, p.bone);
      ctx.restore();
      return;
    }

    const step = anim === 'walk' || anim === 'run' ? (f === 0 ? -2 : f === 2 ? 2 : 0) : 0;
    const bob = anim === 'walk' || anim === 'run' ? (f % 2 === 1 ? -1 : 0) : f === 2 ? 1 : 0;
    const lunge = anim === 'attack' ? (f === 1 || f === 2 ? 3 : -1) : 0;
    const hurtShift = anim === 'hurt' ? -2 : 0;
    const ox = cx + lunge + hurtShift;
    const oy = cy + bob;

    // 1. WINGS (Flying creatures or winged variants)
    if (t.hasWings) {
      const wingSpan = Math.floor(size * 0.38);
      const wingBeat = f === 0 ? -5 : f === 1 ? -1 : f === 2 ? 4 : 0;
      // Back wing
      outlinedRect(ctx, ox - wingSpan - 2, oy - 8 + wingBeat, wingSpan, 6, p.skinDark);
      px(ctx, ox - wingSpan, oy - 7 + wingBeat, wingSpan - 2, 3, p.accent);
      px(ctx, ox - wingSpan - 1, oy - 8 + wingBeat, wingSpan, 1, p.bone);
      // Front wing
      outlinedRect(ctx, ox + 2, oy - 8 + wingBeat, wingSpan, 6, p.skinDark);
      px(ctx, ox + 3, oy - 7 + wingBeat, wingSpan - 2, 3, p.accent);
      px(ctx, ox + 2, oy - 8 + wingBeat, wingSpan, 1, p.bone);
    }

    // 2. TENTACLES (Amaldiçoado / Sky Parasite / Broodmother)
    if (t.hasTentacles) {
      const sway = f % 2 === 0 ? -2 : 2;
      outlinedRect(ctx, ox - 9 + sway, oy - 11, 2, 8, p.accent);
      outlinedRect(ctx, ox - 4 - sway, oy - 13, 2, 9, p.skinDark);
      outlinedRect(ctx, ox + 5 + sway, oy - 11, 2, 8, p.accent);
    }

    // 3. BODY & LIMBS BY FAMILY SILHOUETTE
    const isArachnid = creature.family === 'arachnid' || creature.family === 'parasite';
    const isQuadruped = creature.family === 'quadruped' || creature.family === 'crawler';
    const isHulking = creature.category === 'large' || isBoss;

    if (isArachnid) {
      // Multi-legged insectoid / arachnid horror
      const legCount = Math.min(4, Math.floor(t.limbs / 2));
      for (let i = 0; i < legCount; i++) {
        const lx = ox - 8 + i * 5;
        const lift = (i + f) % 2 === 0 ? -2 : 1;
        outlinedRect(ctx, lx - 3, oy + 2 + lift, 2, 8, p.skinDark);
        outlinedRect(ctx, lx + 4, oy + 2 - lift, 2, 8, p.skinDark);
      }
      const bw = Math.floor(size * 0.44);
      const bh = Math.floor(size * 0.28);
      outlinedRect(ctx, ox - Math.floor(bw / 2), oy - Math.floor(bh / 2), bw, bh, p.skin);
      px(ctx, ox - Math.floor(bw / 2) + 2, oy - Math.floor(bh / 2) + 2, bw - 4, 3, p.accent);
      // Multiple eyes
      px(ctx, ox + Math.floor(bw / 2) - 4, oy - 2, 2, 2, p.eye);
      px(ctx, ox + Math.floor(bw / 2) - 1, oy - 1, 1, 1, p.eye);
      px(ctx, ox + Math.floor(bw / 2) - 3, oy + 1, 1, 1, p.eye);
    } else if (isQuadruped) {
      // Low beast / hound / crawler
      const bw = Math.floor(size * 0.48);
      const bh = Math.floor(size * 0.26);
      outlinedRect(ctx, ox - Math.floor(bw / 2), oy - 2, bw, bh, p.skin);
      px(ctx, ox - Math.floor(bw / 2) + 2, oy - 1, bw - 4, 2, p.bone); // spine
      // 4 legs
      outlinedRect(ctx, ox - Math.floor(bw / 2) + 1 + step, oy + bh - 2, 3, 6, p.skinDark);
      outlinedRect(ctx, ox + Math.floor(bw / 2) - 4 - step, oy + bh - 2, 3, 6, p.skinDark);
      // Feral head extending forward
      outlinedRect(ctx, ox + Math.floor(bw / 2) - 2, oy - 5, 7, 6, p.skin);
      px(ctx, ox + Math.floor(bw / 2) + 1, oy - 3, 2, 1, p.eye);
      px(ctx, ox + Math.floor(bw / 2) + 2, oy - 1, 3, 1, p.bone); // fangs
    } else {
      // Bipedal / Skinwalker / Flesh Giant / Winged Demon / Corrupted Hunter
      const bw = isHulking ? Math.floor(size * 0.42) : Math.floor(size * 0.34);
      const bh = isHulking ? Math.floor(size * 0.38) : Math.floor(size * 0.32);

      // Legs
      const legH = Math.floor(size * 0.22);
      const legW = isHulking ? 5 : 3;
      outlinedRect(ctx, ox - Math.floor(bw * 0.38) + step, oy + Math.floor(bh * 0.35), legW, legH, p.skinDark);
      outlinedRect(ctx, ox + Math.floor(bw * 0.12) - step, oy + Math.floor(bh * 0.35), legW, legH, p.skinDark);

      // Hunched torso
      const torsoX = ox - Math.floor(bw / 2);
      const torsoY = oy - Math.floor(bh * 0.55);
      outlinedRect(ctx, torsoX, torsoY, bw, bh, p.skin);
      // Exposed ribcage / armor / muscle detail
      if (t.armored) {
        px(ctx, torsoX + 1, torsoY + 1, bw - 2, Math.floor(bh * 0.55), p.skinDark);
        px(ctx, torsoX + 2, torsoY + 2, bw - 4, 2, p.bone);
      } else {
        px(ctx, torsoX + 2, torsoY + 2, bw - 4, 2, p.bone);
        px(ctx, torsoX + 2, torsoY + 5, bw - 5, 2, p.accent);
      }

      // Dorsal Spines
      if (t.hasSpines) {
        for (let s = 0; s < 3; s++) {
          outlinedRect(ctx, torsoX - 1 + s * 3, torsoY - 3 - (s === 1 ? 2 : 0), 2, 4, p.bone);
        }
      }

      // Long clawed arms (Skinwalker / Flesh Giant iconic silhouette)
      const armLen = isHulking ? Math.floor(size * 0.34) : Math.floor(size * 0.28);
      const armReachX = anim === 'attack' ? 4 : 1;
      outlinedRect(ctx, ox + Math.floor(bw * 0.32), torsoY + 2, 3 + (isHulking ? 2 : 0), armLen, p.skin);
      px(ctx, ox + Math.floor(bw * 0.32) + armReachX, torsoY + armLen, 3, 2, p.accent); // bloody claws
      outlinedRect(ctx, ox - Math.floor(bw * 0.52), torsoY + 3, 3 + (isHulking ? 1 : 0), armLen - 2, p.skinDark);

      // Head (pushed slightly forward for predatory hunch)
      const headSize = isHulking ? Math.floor(size * 0.22) : Math.floor(size * 0.24);
      const hx = ox - Math.floor(headSize / 2) + 3;
      const hy = torsoY - headSize + 2;
      outlinedRect(ctx, hx, hy, headSize, headSize, p.skin);
      px(ctx, hx + 1, hy + 1, headSize - 2, 2, p.bone); // skull ridge
      // Jaw & fangs
      px(ctx, hx + Math.floor(headSize * 0.45), hy + headSize - 2, Math.floor(headSize * 0.55), 2, '#14090b');
      px(ctx, hx + Math.floor(headSize * 0.55), hy + headSize - 2, 1, 1, p.bone);
      px(ctx, hx + headSize - 2, hy + headSize - 2, 1, 1, p.bone);
      // Glowing eyes
      px(ctx, hx + Math.floor(headSize * 0.55), hy + Math.floor(headSize * 0.35), 2, 2, p.eye);

      // Horns
      if (t.hasHorns || isBoss) {
        outlinedRect(ctx, hx - 1, hy - 4, 2, 4, p.bone);
        outlinedRect(ctx, hx + headSize - 2, hy - 5, 2, 5, p.bone);
      }

      // Boss crown / giant shoulder spikes
      if (isBoss) {
        outlinedRect(ctx, torsoX - 4, torsoY - 2, 5, 6, p.bone);
        outlinedRect(ctx, torsoX + bw - 1, torsoY - 2, 5, 6, p.bone);
        px(ctx, torsoX + 4, torsoY + 6, bw - 8, 3, p.accent);
      }
    }

    ctx.restore();
  });
}

/**
 * Clean Steampunk Hunter Drone sprite (20x20)
 */
export function getDroneSprite(frame: number): HTMLCanvasElement {
  const f = frame % 2;
  return getCachedCanvas(`drone:${f}`, 20, 20, (ctx) => {
    // Rotor / steam fins
    outlinedRect(ctx, 2 + f, 5, 5, 2, '#78716c');
    outlinedRect(ctx, 13 - f, 5, 5, 2, '#78716c');
    // Armored sphere chassis
    outlinedRect(ctx, 6, 5, 8, 8, '#3f3d42');
    px(ctx, 7, 6, 6, 3, '#71717a');
    px(ctx, 8, 9, 4, 3, '#b47c3e'); // brass plate
    px(ctx, 9, 8, 2, 2, '#38bdf8'); // sensor eye
    // Under-gun barrel
    outlinedRect(ctx, 12, 11, 5, 2, '#27272a');
  });
}

/**
 * Clean Steampunk Auto-Turret sprite (24x24)
 */
export function getTurretSprite(frame: number): HTMLCanvasElement {
  const f = frame % 2;
  return getCachedCanvas(`turret:${f}`, 24, 24, (ctx) => {
    // Tripod base
    outlinedRect(ctx, 4, 16, 16, 4, '#2b2523');
    px(ctx, 6, 17, 12, 2, '#6b3421');
    // Swivel body
    outlinedRect(ctx, 7, 8, 10, 9, '#4a474c');
    px(ctx, 8, 9, 8, 3, '#7c767e');
    px(ctx, 10, 12, 4, 3, '#b47c3e');
    // Twin barrels
    outlinedRect(ctx, 16 - f, 9, 6, 2, '#27272a');
    outlinedRect(ctx, 16 - f, 12, 6, 2, '#27272a');
    px(ctx, 11, 10, 2, 1, '#f59e0b');
  });
}

/**
 * Clean Steampunk Mechanical Hound Summon sprite (26x22)
 */
export function getMechHoundSprite(frame: number, facingRight: boolean): HTMLCanvasElement {
  const f = frame % 2;
  return getCachedCanvas(`mechhound:${f}:${facingRight ? 1 : 0}`, 26, 22, (ctx) => {
    ctx.save();
    if (!facingRight) {
      ctx.translate(26, 0);
      ctx.scale(-1, 1);
    }
    const stride = f === 0 ? -2 : 2;
    outlinedRect(ctx, 6 + stride, 13, 3, 6, '#3f3b38');
    outlinedRect(ctx, 15 - stride, 13, 3, 6, '#3f3b38');
    outlinedRect(ctx, 5, 7, 13, 7, '#57534e');
    px(ctx, 7, 8, 9, 2, '#8c7a6b');
    px(ctx, 9, 10, 5, 3, '#9a4320');
    outlinedRect(ctx, 17, 5, 6, 6, '#44403c');
    px(ctx, 20, 7, 2, 1, '#84cc16');
    ctx.restore();
  });
}

/**
 * Clean Treasure Chest / Destructible Crate sprites
 */
export function getPropPickupSprite(kind: 'chest' | 'crate' | 'barrel'): HTMLCanvasElement {
  return getCachedCanvas(`pickup:${kind}`, 24, 24, (ctx) => {
    if (kind === 'chest') {
      outlinedRect(ctx, 4, 8, 16, 11, '#5c3317');
      px(ctx, 5, 9, 14, 3, '#854d27');
      px(ctx, 4, 12, 16, 2, '#b47c3e');
      px(ctx, 10, 11, 4, 4, '#facc15');
      return;
    }
    if (kind === 'barrel') {
      outlinedRect(ctx, 6, 5, 12, 14, '#593322');
      px(ctx, 7, 6, 10, 12, '#753f28');
      px(ctx, 6, 8, 12, 2, '#3f3d42');
      px(ctx, 6, 15, 12, 2, '#3f3d42');
      px(ctx, 10, 11, 4, 2, '#dc2626'); // explosive mark
      return;
    }
    outlinedRect(ctx, 5, 6, 14, 13, '#4f3524');
    px(ctx, 6, 7, 12, 11, '#6b4730');
    px(ctx, 5, 11, 14, 2, '#3a2518');
    px(ctx, 11, 6, 2, 13, '#3a2518');
  });
}
