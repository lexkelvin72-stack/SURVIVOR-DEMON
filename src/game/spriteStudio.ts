import {
  getAtlasHunterUnarmedAnim,
  getAtlasWeaponSprite,
  getOutlinedSprite,
  getSinisterArmedRunFrames,
  isAtlasReady,
} from './spriteAtlas';
import { HunterAnimState, SuitDefinition, WeaponDefinition } from './types';

const HAT_SINISTER_SUITS = new Set([
  'cacador_enferrujado',
  'executor_infernal',
  'vagabundo_inferno',
  'peregrino_caos',
]);

const MECH_SINISTER_SUITS = new Set([
  'soldado_apocaliptico',
  'maquina_guerra',
  'engenheiro_trevas',
  'cacador_eletrico',
  'conquistador_sombrio',
  'guerreiro_demoniaco',
]);

export type WeaponGripStyle =
  | 'unarmed'
  | 'one_handed_pistol'
  | 'two_handed_shotgun'
  | 'two_handed_rifle'
  | 'heavy_cannon'
  | 'launcher';

export interface WeaponGripProfile {
  style: WeaponGripStyle;
  label: string;
  /** Offset from character foot center (in unscaled sprite units where targetH = 42 * scale) */
  anchorX: number;
  anchorY: number;
  /** Pivot inside weapon sprite (0..1) where the trigger hand holds it */
  pivotXRatio: number;
  pivotYRatio: number;
  /** Width of weapon relative to character targetH */
  widthScale: number;
  /** Whether a second front support gauntlet grips the forend */
  twoHanded: boolean;
  /** Forend support hand offset along local weapon X */
  forendOffset: number;
  /** Muzzle tip distance along local weapon X (ratio of weapon width) */
  muzzleOffsetRatio: number;
  /** Idle carry angle (radians) when not actively firing */
  restPitch: number;
  /** Recoil kick distance multiplier */
  recoilMult: number;
}

export interface SpriteStudioCalibration {
  offsetX: number;
  offsetY: number;
  weaponScaleMult: number;
}

export const DEFAULT_CALIBRATION: SpriteStudioCalibration = {
  offsetX: 0,
  offsetY: 0,
  weaponScaleMult: 1,
};

/**
 * Pure grip classifier: maps any of the 22 weapons (or unarmed null) to a tailored
 * hold-pose & hand-anchor profile so every weapon sits cleanly in the hunter's hands
 * without slicing or distorting the character sprite.
 */
export function getWeaponGripProfile(weapon?: WeaponDefinition | null): WeaponGripProfile {
  if (!weapon) {
    return {
      style: 'unarmed',
      label: 'Desarmado (Mãos Livres)',
      anchorX: 5,
      anchorY: -31,
      pivotXRatio: 0.25,
      pivotYRatio: 0.5,
      widthScale: 0,
      twoHanded: false,
      forendOffset: 0,
      muzzleOffsetRatio: 0.5,
      restPitch: 0,
      recoilMult: 0,
    };
  }

  switch (weapon.silhouette) {
    case 'pistol':
      return {
        style: 'one_handed_pistol',
        label: 'Empunhadura 1 Mão (Pistola / Revólver)',
        anchorX: 8.5,
        anchorY: -31.5,
        pivotXRatio: 0.24,
        pivotYRatio: 0.62,
        widthScale: 0.52,
        twoHanded: false,
        forendOffset: 0,
        muzzleOffsetRatio: 0.82,
        restPitch: 0.04,
        recoilMult: 0.85,
      };
    case 'heavy':
      return {
        style: 'heavy_cannon',
        label: 'Empunhadura Pesada (Canhão / Metralhadora)',
        anchorX: 5.0,
        anchorY: -28.8,
        pivotXRatio: 0.34,
        pivotYRatio: 0.52,
        widthScale: 0.9,
        twoHanded: true,
        forendOffset: 0.26,
        muzzleOffsetRatio: 0.88,
        restPitch: 0.08,
        recoilMult: 1.25,
      };
    case 'launcher':
    case 'organic':
      return {
        style: 'launcher',
        label: 'Empunhadura Lançador (2 Mãos Elevada)',
        anchorX: 5.5,
        anchorY: -30.8,
        pivotXRatio: 0.32,
        pivotYRatio: 0.54,
        widthScale: 0.86,
        twoHanded: true,
        forendOffset: 0.23,
        muzzleOffsetRatio: 0.86,
        restPitch: 0.02,
        recoilMult: 1.15,
      };
    case 'rifle':
      return {
        style: 'two_handed_rifle',
        label: 'Empunhadura Rifle Tático (2 Mãos)',
        anchorX: 5.8,
        anchorY: -30.2,
        pivotXRatio: 0.32,
        pivotYRatio: 0.52,
        widthScale: 0.84,
        twoHanded: true,
        forendOffset: 0.25,
        muzzleOffsetRatio: 0.88,
        restPitch: 0.03,
        recoilMult: 0.95,
      };
    case 'shotgun':
    default:
      return {
        style: 'two_handed_shotgun',
        label: 'Empunhadura Espingarda (2 Mãos Pump)',
        anchorX: 5.6,
        anchorY: -29.8,
        pivotXRatio: 0.31,
        pivotYRatio: 0.54,
        widthScale: 0.84,
        twoHanded: true,
        forendOffset: 0.24,
        muzzleOffsetRatio: 0.88,
        restPitch: 0.05,
        recoilMult: 1.2,
      };
  }
}

export interface StudioHunterRenderOpts {
  x: number;
  y: number;
  scale?: number;
  anim: HunterAnimState;
  gaitPhase: number;
  idleTime: number;
  facingRight: boolean;
  aimAngle?: number;
  recoilOffset?: number;
  reloadProgress?: number;
  weapon?: WeaponDefinition | null;
  weaponLevel?: number;
  hitFlash?: boolean;
  squashX?: number;
  squashY?: number;
  /** Optional explicit frame override (0=Idle, 1..6=Sinister Run Frames) for Sprite Studio inspection */
  forcedFrame?: number | null;
  calibration?: SpriteStudioCalibration;
  showRigGizmos?: boolean;
}

/**
 * Renders an UNCUT full-body Sinister Steampunk Hunter animation frame (zero waist/limb slicing!)
 * with a crisp luminous silhouette outline so the hero always stands out cleanly against dark terrain.
 * Uses direct hand-painted 6-frame armed running sprites (repainted over the user's running reference)
 * for matching signature Steampunk weapons, and dynamically mounts all 22 weapons cleanly onto the
 * empty-handed 6-frame running pose with metallic gauntlets, recoil kick, and pump-reload motion.
 */
export function renderStudioHunter(
  ctx: CanvasRenderingContext2D,
  suit: SuitDefinition,
  opts: StudioHunterRenderOpts
): boolean {
  if (!isAtlasReady()) return false;
  const unarmed = getAtlasHunterUnarmedAnim(suit);
  if (!unarmed) return false;

  const scale = opts.scale ?? 1.58;
  const targetH = 42 * scale;
  const unitScale = scale / 1.55;
  const cal = opts.calibration ?? DEFAULT_CALIBRATION;

  const isMoving = opts.anim === 'walk' || opts.anim === 'run';
  const isRun = opts.anim === 'run';
  const isDodge = opts.anim === 'dodge';
  const isDeath = opts.anim === 'death';
  const isHurt = opts.anim === 'hurt';
  const isReload = opts.anim === 'reload';
  const isShoot = opts.anim === 'shoot' || opts.anim === 'recoil' || (opts.recoilOffset ?? 0) > 1.2;
  const isPower = opts.anim === 'power';

  const rimColor = suit.palette.visor || '#f59e0b';
  const cyclePos = ((opts.gaitPhase / (Math.PI * 2)) % 1 + 1) % 1;

  // Check if we can render the bespoke 6-frame Sinister Armed Running sheet directly
  // (repainted over the user's running-with-weapon reference sheet — zero double-weapon overlap!)
  let usingIntegratedArmedRun = false;
  let frameSpr: HTMLCanvasElement;
  let frameTag = 'idle';

  const canUseDirectArmed =
    Boolean(opts.weapon) &&
    (isMoving || isDodge) &&
    (opts.forcedFrame === undefined || opts.forcedFrame === null) &&
    !opts.showRigGizmos &&
    !isReload;

  if (canUseDirectArmed && opts.weapon) {
    const useShotgunSheet =
      HAT_SINISTER_SUITS.has(suit.id) &&
      (opts.weapon.id === 'espingarda_infernal' || opts.weapon.id === 'rifle_mecanico');
    const useMechSheet =
      MECH_SINISTER_SUITS.has(suit.id) &&
      (opts.weapon.silhouette === 'heavy' || opts.weapon.silhouette === 'launcher');

    if (useShotgunSheet || useMechSheet) {
      const armedFrames = getSinisterArmedRunFrames(suit, useMechSheet ? 'mech' : 'shotgun');
      if (armedFrames && armedFrames.length >= 6) {
        const runIdx = Math.floor(cyclePos * armedFrames.length) % armedFrames.length;
        frameSpr = armedFrames[runIdx];
        usingIntegratedArmedRun = true;
      } else {
        const runCount = Math.max(1, unarmed.run.length);
        const runIdx = Math.floor(cyclePos * runCount) % runCount;
        frameSpr = unarmed.run[runIdx];
        frameTag = `r${runIdx}`;
      }
    } else {
      const runCount = Math.max(1, unarmed.run.length);
      const runIdx = Math.floor(cyclePos * runCount) % runCount;
      frameSpr = unarmed.run[runIdx];
      frameTag = `r${runIdx}`;
    }
  } else {
    const runCount = Math.max(1, unarmed.run.length);
    if (opts.forcedFrame !== undefined && opts.forcedFrame !== null) {
      const totalFrames = 1 + runCount;
      const idx = ((opts.forcedFrame % totalFrames) + totalFrames) % totalFrames;
      frameSpr = idx === 0 ? unarmed.idle : unarmed.run[idx - 1];
      frameTag = idx === 0 ? 'idle' : `r${idx - 1}`;
    } else if (isMoving || isDodge) {
      const runIdx = Math.floor(cyclePos * runCount) % runCount;
      frameSpr = unarmed.run[runIdx];
      frameTag = `r${runIdx}`;
    } else {
      frameSpr = unarmed.idle;
      frameTag = 'idle';
    }
  }

  // Always apply crisp silhouette contour + subtle luminance lift around the hunter!
  // (Sinister armed frames are already outlined inside getSinisterArmedRunFrames.)
  const drawFrame = usingIntegratedArmedRun
    ? frameSpr
    : getOutlinedSprite(frameSpr, `h_ol:${suit.id}:${frameTag}:${rimColor}`, rimColor, {
        brightnessBoost: 1.09,
        rimAlpha: 0.88,
        darkOuter: true,
      });

  const strideSin = Math.sin(opts.gaitPhase);
  const strideAbs = Math.abs(strideSin);
  const walkBob = isMoving || isDodge ? -strideAbs * 2.4 * unitScale : 0;
  const breathY = !isMoving && !isDodge && !isDeath ? 1 + Math.sin(opts.idleTime * 2.8) * 0.014 : 1;
  const recoilKick = (opts.recoilOffset ?? 0) * 0.52 * unitScale;

  const tilt = isDodge
    ? 0.2
    : isHurt
    ? -0.14
    : isRun
    ? 0.04
    : isMoving
    ? 0.025
    : isPower
    ? -0.06
    : 0;

  const sx = opts.squashX ?? 1;
  const sy = opts.squashY ?? 1;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(opts.x), Math.round(opts.y));
  ctx.scale(opts.facingRight ? sx : -sx, sy * breathY);

  const ratio = targetH / drawFrame.height;
  const dw = Math.round(drawFrame.width * ratio);
  const dh = Math.round(targetH);

  if (isDeath) {
    const deathSpr = getOutlinedSprite(unarmed.idle, `h_ol:${suit.id}:idle:${rimColor}`, rimColor, {
      brightnessBoost: 1.08,
      rimAlpha: 0.85,
      darkOuter: true,
    });
    ctx.rotate(-Math.PI * 0.46);
    ctx.drawImage(deathSpr, Math.round(-dw / 2), -dh, dw, dh);
    ctx.restore();
    return true;
  }

  // 1. Draw the completely intact, outlined full-body Sinister Steampunk Hunter frame
  ctx.save();
  ctx.translate(-recoilKick * 0.45, walkBob);
  ctx.rotate(tilt + (isShoot ? -0.032 : 0));
  ctx.drawImage(drawFrame, Math.round(-dw / 2), -dh, dw, dh);

  // 2. Dynamic Weapon Attachment System (for all non-integrated weapon combos & Sprite Studio!)
  const grip = getWeaponGripProfile(opts.weapon);
  if (!usingIntegratedArmedRun && opts.weapon && grip.style !== 'unarmed') {
    const wSpr = getAtlasWeaponSprite(opts.weapon.id);
    if (wSpr) {
      let localAim = grip.restPitch;
      if (opts.aimAngle !== undefined) {
        localAim = opts.facingRight ? opts.aimAngle : Math.PI - opts.aimAngle;
        while (localAim > Math.PI) localAim -= Math.PI * 2;
        while (localAim < -Math.PI) localAim += Math.PI * 2;
        localAim = Math.max(-0.92, Math.min(0.92, localAim));
      }

      const pumpShift = isReload ? Math.sin((opts.reloadProgress ?? 0) * Math.PI * 2) * -4.2 * unitScale : 0;
      const reloadPitch = isReload ? -0.28 * Math.sin((opts.reloadProgress ?? 0) * Math.PI) : 0;
      const powerPitch = isPower ? -0.45 : 0;
      const weaponBobY = isMoving
        ? Math.sin(opts.gaitPhase * 2) * 1.2 * unitScale
        : Math.sin(opts.idleTime * 2.8) * 0.6 * unitScale;

      const ax = (grip.anchorX + cal.offsetX) * unitScale;
      const ay = (grip.anchorY + cal.offsetY) * unitScale + weaponBobY;

      const ww = Math.round(targetH * grip.widthScale * cal.weaponScaleMult);
      const wh = Math.max(8, Math.round((wSpr.height / wSpr.width) * ww));
      const pivotX = ww * grip.pivotXRatio;
      const pivotY = wh * grip.pivotYRatio;
      const wRecoil = (opts.recoilOffset ?? 0) * grip.recoilMult * 0.72 * unitScale;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(localAim + reloadPitch + powerPitch - (isShoot ? 0.08 * grip.recoilMult : 0));

      // Weapon sprite mounted cleanly at trigger grip
      ctx.drawImage(
        wSpr,
        Math.round(-pivotX - wRecoil),
        Math.round(-pivotY),
        ww,
        wh
      );

      // Front metallic gauntlets gripping trigger & forend (locked tightly onto weapon chassis)
      const gCol = suit.palette.armorLight;
      const gDark = suit.palette.armorDark;
      const handSz = Math.max(4, Math.round(4.0 * unitScale));

      const rx = Math.round(-wRecoil - handSz * 0.55);
      const ry = Math.round(-handSz * 0.35);
      ctx.fillStyle = '#090709';
      ctx.fillRect(rx - 1, ry - 1, handSz + 2, handSz + 2);
      ctx.fillStyle = gDark;
      ctx.fillRect(rx, ry, handSz, handSz);
      ctx.fillStyle = gCol;
      ctx.fillRect(rx + 1, ry + 1, Math.max(2, handSz - 2), Math.max(2, handSz - 2));

      // Forend support gauntlet for 2-handed shotguns, rifles, cannons & launchers
      if (grip.twoHanded) {
        const fx = Math.round(ww * grip.forendOffset - wRecoil + pumpShift);
        const fy = Math.round(-handSz * 0.32);
        ctx.fillStyle = '#090709';
        ctx.fillRect(fx - 1, fy - 1, handSz + 2, handSz + 2);
        ctx.fillStyle = gDark;
        ctx.fillRect(fx, fy, handSz, handSz);
        ctx.fillStyle = gCol;
        ctx.fillRect(fx + 1, fy + 1, Math.max(2, handSz - 2), Math.max(2, handSz - 2));
      }

      // Optional Sprite Studio rig gizmos (anchor crosshair + muzzle marker)
      if (opts.showRigGizmos) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(6, 0);
        ctx.moveTo(0, -6);
        ctx.lineTo(0, 6);
        ctx.stroke();

        const muzzleX = ww * grip.muzzleOffsetRatio - pivotX - wRecoil;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(muzzleX, -wh * 0.1, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  } else if (opts.showRigGizmos) {
    // Show unarmed grip anchor point in Sprite Studio
    const ax = (grip.anchorX + cal.offsetX) * unitScale;
    const ay = (grip.anchorY + cal.offsetY) * unitScale;
    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ax, ay, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  if (opts.hitFlash) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 240, 230, 0.72)';
    ctx.fillRect(-dh, -dh * 1.2, dh * 2, dh * 1.4);
  }

  ctx.restore();
  return true;
}

/**
 * Returns the 7 uncut reference frames [Idle, Run1..Run6] with crisp Steampunk contour
 * for Sprite Studio frame-strip display.
 */
export function getStudioFrameStrip(suit: SuitDefinition): HTMLCanvasElement[] {
  const unarmed = getAtlasHunterUnarmedAnim(suit);
  if (!unarmed) return [];
  const rimColor = suit.palette.visor || '#f59e0b';
  const raw = [unarmed.idle, ...unarmed.run.slice(0, 6)];
  return raw.map((fr, i) =>
    getOutlinedSprite(fr, `h_ol:${suit.id}:${i === 0 ? 'idle' : `r${i - 1}`}:${rimColor}`, rimColor, {
      brightnessBoost: 1.09,
      rimAlpha: 0.88,
      darkOuter: true,
    })
  );
}

