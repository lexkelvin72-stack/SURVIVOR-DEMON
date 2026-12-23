import React, { useEffect, useRef, useState } from 'react';
import { getWeaponById } from '../game/data/weapons';
import {
  drawArticulatedHunter,
  getCreatureSprite,
  getWeaponSprite,
} from '../game/pixelArt';
import { getPowerIconUrl, onAtlasReady, PowerIconKey, preloadAllAtlases } from '../game/spriteAtlas';
import {
  CreatureAnimState,
  CreatureDefinition,
  HunterAnimState,
  SuitDefinition,
  WeaponDefinition,
} from '../game/types';

function useAtlasTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    preloadAllAtlases();
    return onAtlasReady(() => setTick((t) => t + 1));
  }, []);
  return tick;
}

interface HunterPreviewProps {
  suit: SuitDefinition;
  width?: number;
  height?: number;
  scale?: number;
  anim?: HunterAnimState;
  animate?: boolean;
  showWeapon?: boolean;
  className?: string;
}

export const HunterPreviewCanvas: React.FC<HunterPreviewProps> = ({
  suit,
  width = 88,
  height = 96,
  scale = 2.0,
  anim = 'idle',
  animate = true,
  showWeapon = true,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const atlasTick = useAtlasTick();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const weapon = showWeapon ? getWeaponById('espingarda_infernal') : null;

    let rafId = 0;
    let start = performance.now();

    const drawFrame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = false;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(width / 2, height - 10, 14 * (scale / 1.8), 5 * (scale / 1.8), 0, 0, Math.PI * 2);
      ctx.fill();

      drawArticulatedHunter(ctx, suit, {
        x: width / 2,
        y: height - 11,
        scale,
        anim,
        gaitPhase: animate ? t * 7.5 : 0.6,
        idleTime: animate ? t : 0,
        facingRight: true,
        aimAngle: anim === 'shoot' ? -0.05 : 0.06,
        recoilOffset: anim === 'shoot' ? Math.max(0, Math.sin(t * 14) * 5) : 0,
        reloadProgress: anim === 'reload' ? (t * 0.9) % 1 : 0,
        weapon,
        weaponLevel: 1,
      });

      if (animate) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(start);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [suit, width, height, scale, anim, animate, showWeapon, atlasTick]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={`pixel-canvas block ${className}`}
      aria-label={`Traje ${suit.name}`}
    />
  );
};

interface WeaponPreviewProps {
  weapon: WeaponDefinition;
  level?: number;
  width?: number;
  height?: number;
  className?: string;
}

export const WeaponPreviewCanvas: React.FC<WeaponPreviewProps> = ({
  weapon,
  level = 1,
  width = 88,
  height = 44,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const atlasTick = useAtlasTick();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    const spr = getWeaponSprite(weapon, level);
    const scale = Math.min((width - 8) / spr.width, (height - 6) / spr.height);
    const dw = Math.round(spr.width * scale);
    const dh = Math.round(spr.height * scale);
    ctx.drawImage(spr, Math.round((width - dw) / 2), Math.round((height - dh) / 2), dw, dh);
  }, [weapon, level, width, height, atlasTick]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={`pixel-canvas block ${className}`}
      aria-label={`Arma ${weapon.name}`}
    />
  );
};

interface CreaturePreviewProps {
  creature: CreatureDefinition;
  width?: number;
  height?: number;
  anim?: CreatureAnimState;
  animate?: boolean;
  className?: string;
}

export const CreaturePreviewCanvas: React.FC<CreaturePreviewProps> = ({
  creature,
  width = 76,
  height = 76,
  anim = 'walk',
  animate = true,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const atlasTick = useAtlasTick();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const t = (now - start) / 1000;
      const frame = animate ? Math.floor(t * 5.2) % 2 : 0;
      ctx.clearRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = false;

      const spr = getCreatureSprite(creature, anim, frame, true, false);
      const scale = Math.min((width - 10) / spr.width, (height - 14) / spr.height);
      const dw = Math.round(spr.width * scale);
      const dh = Math.round(spr.height * scale);
      const floatY = creature.category === 'flying'
        ? Math.sin(t * 6) * 4.5
        : animate
        ? Math.abs(Math.sin(t * 5.2 * Math.PI * 0.5)) * -2.5
        : 0;

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(width / 2, height - 8, Math.max(10, dw * 0.34), 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.drawImage(spr, Math.round((width - dw) / 2), Math.round(height - 9 - dh + floatY), dw, dh);
      if (animate) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(start);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [creature, width, height, anim, animate, atlasTick]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={`pixel-canvas block ${className}`}
      aria-label={`Criatura ${creature.name}`}
    />
  );
};

export const HellfallLogoSvg: React.FC<{ className?: string }> = ({ className = 'w-full max-w-[440px]' }) => (
  <svg
    viewBox="0 0 460 132"
    className={className}
    role="img"
    aria-label="HELLFALL — Demon Hunter Survivors"
  >
    <defs>
      <filter id="hfShadow" x="-10%" y="-10%" width="120%" height="130%">
        <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000000" floodOpacity="0.95" />
      </filter>
    </defs>
    {/* Subtle Steampunk Iron Crosshair Crest Behind */}
    <g opacity="0.34" stroke="#b91c1c" strokeWidth="2.5" fill="none">
      <circle cx="52" cy="60" r="38" />
      <circle cx="52" cy="60" r="28" strokeDasharray="6 4" />
      <line x1="52" y1="10" x2="52" y2="110" />
      <line x1="4" y1="60" x2="100" y2="60" />
    </g>
    {/* Jagged Iron Under-rule */}
    <path
      d="M14 96 L140 93 L230 98 L335 93 L442 96 L430 100 L230 103 L24 100 Z"
      fill="#8f1119"
    />
    {/* Primary Title Lockup */}
    <text
      x="16"
      y="76"
      fontFamily="Cinzel, Georgia, serif"
      fontWeight="800"
      fontSize="68"
      letterSpacing="4"
      fill="#ece3d8"
      stroke="#090709"
      strokeWidth="6"
      paintOrder="stroke fill"
      filter="url(#hfShadow)"
    >
      HELL<tspan fill="#dc2626">FALL</tspan>
    </text>
    {/* Subtitle */}
    <text
      x="20"
      y="122"
      fontFamily="Cinzel, Georgia, serif"
      fontWeight="700"
      fontSize="18"
      letterSpacing="6.5"
      fill="#d49b57"
      stroke="#090709"
      strokeWidth="3"
      paintOrder="stroke fill"
    >
      DEMON HUNTER SURVIVORS
    </text>
  </svg>
);

export const PowerIconSvg: React.FC<{
  powerId: PowerIconKey;
  color: string;
  className?: string;
}> = ({ powerId, color, className = 'w-6 h-6' }) => {
  const atlasTick = useAtlasTick();
  const iconUrl = atlasTick >= 0 ? getPowerIconUrl(powerId) : null;

  if (iconUrl) {
    return (
      <img
        src={iconUrl}
        alt=""
        referrerPolicy="no-referrer"
        draggable={false}
        className={`${className} object-cover select-none block`}
      />
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {powerId === 'fire_nova' && (
        <path d="M12 2C9 6 7 8.5 7 12.5a5 5 0 0 0 10 0c0-2.4-1.2-4.6-2.5-6.2-.2 1.8-1 2.7-2 3.1.4-2.5.4-5.1-.5-7.4Z" fill={color} stroke="#090708" strokeWidth="1.5" />
      )}
      {powerId === 'electric_aura' && (
        <path d="M13 2L4 14h6l-1 8 11-12h-6l-1-8Z" fill={color} stroke="#090708" strokeWidth="1.5" />
      )}
      {powerId === 'meteor_rain' && (
        <path d="M19 3l-8 8m4-8l-6 6m9-2l-5 5M7 13a4 4 0 1 0 4 4 4 4 0 0 0-4-4Z" fill={color} stroke="#090708" strokeWidth="1.5" />
      )}
      {powerId === 'blood_burst' && (
        <path d="M12 3s6 6.8 6 11a6 6 0 0 1-12 0c0-4.2 6-11 6-11Z" fill={color} stroke="#090708" strokeWidth="1.5" />
      )}
      {powerId === 'mech_shield' && (
        <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3Z" fill={color} stroke="#090708" strokeWidth="1.5" />
      )}
      {powerId === 'hunter_drones' && (
        <g fill={color} stroke="#090708" strokeWidth="1.4">
          <circle cx="12" cy="12" r="4" />
          <rect x="2" y="10" width="5" height="3" />
          <rect x="17" y="10" width="5" height="3" />
        </g>
      )}
      {powerId === 'auto_turret' && (
        <path d="M7 19h10l-2-6H9l-2 6Zm2-11h9v4H9V8Zm-4 2h4v2H5v-2Z" fill={color} stroke="#090708" strokeWidth="1.4" />
      )}
      {powerId === 'land_mines' && (
        <g fill={color} stroke="#090708" strokeWidth="1.4">
          <circle cx="12" cy="13" r="6" />
          <rect x="10" y="4" width="4" height="3" />
        </g>
      )}
      {powerId === 'gravity_field' && (
        <g fill="none" stroke={color} strokeWidth="2">
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="3" fill={color} />
        </g>
      )}
      {powerId === 'mech_summon' && (
        <path d="M5 17l2-7 5-3 5 3 2 7-4-2h-6l-4 2Z" fill={color} stroke="#090708" strokeWidth="1.4" />
      )}
      {powerId === 'steam_dash' && (
        <path d="M4 16h12l4-6h-6l2-5-10 8h4l-6 3Z" fill={color} stroke="#090708" strokeWidth="1.4" />
      )}
      {powerId === 'soul_elixir' && (
        <path d="M7 4h10l-1 7a4 4 0 0 1-8 0L7 4Zm3 11h4v4h3v2H7v-2h3v-4Z" fill={color} stroke="#090708" strokeWidth="1.4" />
      )}
      {powerId === 'spinning_saws' && (
        <g>
          <rect width="24" height="24" fill="#180d0a" />
          <path
            d="M12 2.5l1.9 3.2 3.7-.7-.7 3.7 3.2 1.9-3.2 1.9.7 3.7-3.7-.7L12 18.7l-1.9-3.2-3.7.7.7-3.7L3.9 10.6l3.2-1.9-.7-3.7 3.7.7L12 2.5Z"
            fill={color}
            stroke="#090708"
            strokeWidth="1.2"
          />
          <circle cx="12" cy="10.6" r="3.4" fill="#cbd5e1" stroke="#090708" strokeWidth="1.2" />
          <circle cx="12" cy="10.6" r="1.5" fill="#fef08a" />
        </g>
      )}
      {powerId === 'orbital_skulls' && (
        <g>
          <rect width="24" height="24" fill="#180c09" />
          <path
            d="M6.5 11.2a5.5 5.5 0 1 1 11 0c0 2.3-1.1 3.9-2.2 4.7V18.5h-6.6v-2.6c-1.1-.8-2.2-2.4-2.2-4.7Z"
            fill="#e7e5e4"
            stroke="#090708"
            strokeWidth="1.3"
          />
          <path d="M5.2 9.4C3.6 7.4 4.1 5 5.8 4.4 5.5 6 6.2 7.2 7.2 8Z" fill={color} />
          <path d="M18.8 9.4c1.6-2 1.1-4.4-.6-5 .3 1.6-.4 2.8-1.4 3.6Z" fill={color} />
          <circle cx="9.8" cy="11.2" r="1.5" fill="#f97316" />
          <circle cx="14.2" cy="11.2" r="1.5" fill="#f97316" />
          <rect x="10.6" y="15.8" width="1" height="2" fill="#090708" />
          <rect x="12.4" y="15.8" width="1" height="2" fill="#090708" />
        </g>
      )}
      {powerId === 'blade_sentinel' && (
        <g>
          <rect width="24" height="24" fill="#141016" />
          <path d="M12 12L3.5 6.8l2 5.4L9 13.5Z" fill="#94a3b8" stroke="#090708" strokeWidth="1" />
          <path d="M12 12l8.5-5.2-2 5.4-3.5 1.3Z" fill="#94a3b8" stroke="#090708" strokeWidth="1" />
          <path d="M12 2.5l2.2 8.2L12 21.5 9.8 10.7 12 2.5Z" fill={color} stroke="#090708" strokeWidth="1.2" />
          <circle cx="12" cy="10.5" r="2.2" fill="#fef08a" stroke="#090708" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
};
