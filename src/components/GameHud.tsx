import React, { useEffect, useRef } from 'react';
import { getPowerById } from '../game/data/powers';
import { getSuitById } from '../game/data/suits';
import { getWeaponById } from '../game/data/weapons';
import { formatTimeMMSS } from '../game/rules';
import { HudSnapshot } from '../game/types';
import { GothicFrame } from './GothicFrame';
import { HunterPreviewCanvas, PowerIconSvg, WeaponPreviewCanvas } from './SpriteCanvas';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onAdjustZoom: (delta: number) => void;
  onResetZoom: () => void;
  onSelectWeapon: (index: number) => void;
  onTriggerPower: (key: 'Q' | 'E' | 'R' | 'T') => void;
  onSkipIntro: () => void;
  onVirtualStick: (x: number, y: number) => void;
  onMobileDodge: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onTogglePause,
  onAdjustZoom,
  onResetZoom,
  onSelectWeapon,
  onTriggerPower,
  onSkipIntro,
  onVirtualStick,
  onMobileDodge,
}) => {
  const suit = getSuitById(hud.suitId);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));

  // Delayed trailing ghost HP bar (game craft standard)
  const ghostHpRef = useRef<number>(100);
  useEffect(() => {
    const id = setInterval(() => {
      if (ghostHpRef.current > hpPct) {
        ghostHpRef.current = Math.max(hpPct, ghostHpRef.current - 2.2);
      } else {
        ghostHpRef.current = hpPct;
      }
    }, 32);
    return () => clearInterval(id);
  }, [hpPct]);

  // Intro Cinematic Overlay (clean letterbox bars + skip button)
  if (hud.phase === 'intro') {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
        <div className="h-12 sm:h-16 bg-[#070508]" />
        <div className="flex flex-col items-center justify-end pb-8 gap-3">
          <p className="font-display text-lg sm:text-2xl font-bold tracking-[0.2em] text-[#f5e8d8] hud-text-shadow text-center px-4">
            {hud.introCaption}
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onSkipIntro();
            }}
            className="pointer-events-auto px-4 py-1.5 text-xs font-semibold tracking-wider text-[#d6c8ba] bg-[#161217]/90 hover:bg-[#29191d] border border-[#8c5d36]/55 cursor-pointer"
          >
            [ESPAÇO] PULAR INTRODUÇÃO
          </button>
        </div>
        <div className="h-12 sm:h-16 bg-[#070508]" />
      </div>
    );
  }

  const bloodEdgeAlpha = Math.max(0, Math.min(1, hud.damageBloodAlpha ?? 0));

  return (
    <div
      data-blood-alpha={bloodEdgeAlpha.toFixed(2)}
      data-lowhp-desat={(hud.lowHpDesat ?? 0).toFixed(2)}
      data-rain={(hud.rainIntensity ?? 0).toFixed(2)}
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4"
    >
      {/* EDGE-ONLY ARTERIAL BLOOD SPLATTER OVERLAY (appears strictly on borders when taking damage, fades out smoothly!) */}
      {bloodEdgeAlpha > 0.01 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{ opacity: bloodEdgeAlpha }}
        >
          {/* Soft crimson border vignette keeping center 100% unobstructed */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(0,0,0,0) 60%, rgba(110,8,14,0.34) 84%, rgba(145,10,18,0.78) 100%)',
            }}
          />
          {/* Organic arterial blood droplets & streaks clinging strictly to viewport corners & edges */}
          <svg
            viewBox="0 0 1440 900"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
          >
            <g fill="#7f0a12" opacity="0.82">
              {/* Top-left corner splatter */}
              <path d="M0,0 L165,0 C128,26 88,42 48,74 C28,90 14,132 0,168 Z" />
              <ellipse cx="142" cy="24" rx="18" ry="8" transform="rotate(-14 142 24)" />
              <ellipse cx="78" cy="64" rx="11" ry="6" transform="rotate(24 78 64)" />
              <circle cx="195" cy="18" r="5" />
              <circle cx="38" cy="134" r="7" />
              {/* Top-right corner splatter */}
              <path d="M1440,0 L1270,0 C1312,24 1356,46 1392,82 C1414,104 1428,138 1440,176 Z" />
              <ellipse cx="1296" cy="28" rx="16" ry="7" transform="rotate(16 1296 28)" />
              <ellipse cx="1374" cy="76" rx="10" ry="5" transform="rotate(-28 1374 76)" />
              <circle cx="1238" cy="20" r="4.5" />
              <circle cx="1406" cy="148" r="6" />
              {/* Bottom-left corner splatter */}
              <path d="M0,900 L185,900 C136,872 86,846 44,804 C22,782 10,746 0,710 Z" />
              <ellipse cx="164" cy="872" rx="22" ry="9" transform="rotate(12 164 872)" />
              <ellipse cx="62" cy="816" rx="12" ry="6" transform="rotate(-22 62 816)" />
              <circle cx="222" cy="884" r="5" />
              {/* Bottom-right corner splatter */}
              <path d="M1440,900 L1250,900 C1304,872 1356,844 1396,802 C1418,778 1430,744 1440,704 Z" />
              <ellipse cx="1282" cy="874" rx="20" ry="8" transform="rotate(-14 1282 874)" />
              <ellipse cx="1382" cy="814" rx="11" ry="6" transform="rotate(26 1382 814)" />
              <circle cx="1215" cy="882" r="4.5" />
            </g>
            {/* Brighter fresh crimson edge droplets */}
            <g fill="#b91c1c" opacity="0.68">
              <circle cx="108" cy="40" r="6" />
              <circle cx="24" cy="96" r="5" />
              <circle cx="1338" cy="44" r="5.5" />
              <circle cx="1416" cy="112" r="4.5" />
              <circle cx="114" cy="856" r="6.5" />
              <circle cx="28" cy="768" r="4.5" />
              <circle cx="1328" cy="854" r="6" />
              <circle cx="1412" cy="764" r="5" />
            </g>
          </svg>
        </div>
      )}

      {/* TOP PERIMETER ROW (3 compact world-matched clusters) */}
      <div className="flex items-start justify-between gap-2">
        {/* TOP-LEFT: Portrait + Level + HP/XP Bars + Objective (matching Reference Image 5) */}
        <div className="flex flex-col gap-1.5 max-w-[290px] sm:max-w-[330px]">
          <div className="flex items-center gap-3">
            {/* Hunter Portrait with Nano Banana Gothic Filigree Frame */}
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0 bg-[#0d0a0f]/85 flex items-center justify-center">
              <HunterPreviewCanvas
                suit={suit}
                width={56}
                height={60}
                scale={1.32}
                anim="idle"
                animate={false}
                showWeapon={false}
              />
              <span className="absolute bottom-0.5 inset-x-1 bg-[#09070b]/92 text-center font-mono-num text-[10px] font-bold text-[#f4d9a6]">
                NV. {hud.level}
              </span>
              <GothicFrame kind="portrait" active={hud.hp / Math.max(1, hud.maxHp) > 0.32} />
            </div>

            {/* Sleek Hairline-Framed HP & XP Bars */}
            <div className="flex-1 min-w-[165px] sm:min-w-[215px] flex flex-col gap-1.5">
              {/* HP Bar */}
              <div className="relative h-5 bg-[#0e0a0c]/88 border border-[#8c5d36]/45 shadow-[0_3px_12px_rgba(0,0,0,0.75)] overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-[#f59e0b]/55 transition-all duration-300"
                  style={{ width: `${Math.max(hpPct, ghostHpRef.current)}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#8f1119] to-[#dc2626]"
                  style={{ width: `${hpPct}%` }}
                />
                {shieldPct > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 bg-[#eab308]/45 border-r-2 border-[#fef08a]"
                    style={{ width: `${shieldPct}%` }}
                  />
                )}
                <div className="relative z-10 h-full px-2 flex items-center justify-between text-[11px] font-mono-num font-bold text-[#fff8f0] hud-text-shadow">
                  <span>HP</span>
                  <span>
                    {hud.hp} / {hud.maxHp}
                  </span>
                </div>
              </div>

              {/* XP Bar */}
              <div className="relative h-3.5 bg-[#0b0e14]/88 border border-[#5b6d8a]/45 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#1d4ed8] to-[#38bdf8]"
                  style={{ width: `${xpPct}%` }}
                />
                <div className="relative z-10 h-full px-2 flex items-center justify-between text-[9px] font-mono-num font-bold text-[#e2eeff] hud-text-shadow">
                  <span>XP</span>
                  <span>
                    {hud.xp} / {hud.xpToNext}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Objective Text (quiet, borderless) */}
          <div className="pl-1 text-[11px] text-[#e8dfd5] hud-text-shadow">
            <span className="font-bold text-[#f59e0b]">OBJETIVO: </span>
            <span>{hud.objectiveText}</span>
          </div>
        </div>

        {/* TOP-CENTER: Clean Open Gothic Wave Crest + Timer + Boss Health Bar */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="px-6 py-1 text-center bg-gradient-to-b from-[#160b0e]/82 to-transparent">
            <div className="font-display text-sm sm:text-base font-extrabold tracking-[0.2em] text-[#fff2e6] hud-text-shadow whitespace-nowrap">
              ONDA {hud.wave} / {hud.totalWaves}
            </div>
            <div className="gothic-hairline w-32 mx-auto my-0.5" />
            <div className="font-mono-num text-xs font-bold text-[#e5d2c0] hud-text-shadow leading-tight">
              {formatTimeMMSS(hud.elapsedSeconds)}
            </div>
          </div>

          {/* Boss Bar when Boss is Active */}
          {hud.boss && (
            <div className="w-[240px] sm:w-[390px] steampunk-crimson-plate px-3.5 py-2">
              <div className="flex items-center justify-between text-[11px] font-display font-bold text-[#fca5a5] tracking-wider mb-1">
                <span className="truncate">{hud.boss.name}</span>
                <span className="font-mono-num text-[#fef2f2] ml-2">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="h-2.5 bg-[#120709] border border-[#991b1b]/80 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#991b1b] to-[#ef4444] transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Brief Aerial Ambush Alert synced with foreground Flying Vulto pass */}
          {hud.flyingWarningTimer > 0 && (
            <div className="px-4 py-1 bg-[#260b10]/88 border-y border-[#dc2626]/80 text-xs font-display font-bold tracking-[0.18em] text-[#fca5a5] hud-text-shadow">
              CRIATURAS VOADORAS SE APROXIMAM!
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Clean Unboxed Counters + Sleek Zoom & Utility Controls */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 px-2.5 py-1 font-mono-num text-xs font-bold text-[#f3e8dc] hud-text-shadow">
            <span title="Almas / Esferas coletadas" className="flex items-center gap-1.5">
              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
                <polygon points="8,1 14,8 8,15 2,8" fill="#dc2626" stroke="#090708" strokeWidth="1.4" />
                <polygon points="8,4 11,8 8,12 5,8" fill="#fca5a5" />
              </svg>
              {hud.soulsCollected}
            </span>
            <span className="text-[#8c6b50]" aria-hidden="true">·</span>
            <span title="Inimigos eliminados" className="flex items-center gap-1.5">
              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
                <path d="M4 3h8v6l-2 2v2H6v-2L4 9V3Z" fill="#d6c8b6" stroke="#090708" strokeWidth="1.3" />
                <rect x="6" y="5" width="1.5" height="2" fill="#090708" />
                <rect x="8.5" y="5" width="1.5" height="2" fill="#090708" />
              </svg>
              {hud.kills}
            </span>
            <span className="text-[#8c6b50]" aria-hidden="true">·</span>
            <span title="Esferas de XP no chão" className="text-[#f87171]">
              XP {hud.orbsOnGround}
            </span>
          </div>

          {/* Compact Camera Zoom Control [-][100%][+] */}
          <div className="pointer-events-auto flex items-center h-9 bg-[#0e0b10]/78 border border-[#8c5d36]/38 text-[#e8dfd5] font-mono-num text-xs font-bold backdrop-blur-sm">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Diminuir zoom"
              title="Diminuir zoom (- ou roda do mouse)"
              onClick={(e) => {
                e.currentTarget.blur();
                onAdjustZoom(-0.15);
              }}
              className="w-8 h-full flex items-center justify-center hover:bg-[#2a1d1f] hover:text-[#f59e0b] cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Redefinir zoom para 100%"
              title="Redefinir zoom para 100% (tecla 0)"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetZoom();
              }}
              className="px-1.5 h-full border-x border-[#6e4e35]/45 text-[11px] text-[#f4d9a6] hover:bg-[#2a1d1f] cursor-pointer min-w-[44px]"
            >
              {Math.round((hud.cameraZoom ?? 1) * 100)}%
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Aumentar zoom"
              title="Aumentar zoom (+ ou roda do mouse)"
              onClick={(e) => {
                e.currentTarget.blur();
                onAdjustZoom(0.15);
              }}
              className="w-8 h-full flex items-center justify-center hover:bg-[#2a1d1f] hover:text-[#f59e0b] cursor-pointer"
            >
              +
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="pointer-events-auto w-9 h-9 bg-[#0e0b10]/78 border border-[#8c5d36]/38 hover:border-[#d49b57] flex items-center justify-center text-[#e8dfd5] cursor-pointer backdrop-blur-sm"
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5Z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5Z" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                <path d="M19 5a10 10 0 0 1 0 14" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pausar jogo"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="pointer-events-auto w-9 h-9 bg-[#0e0b10]/78 border border-[#8c5d36]/38 hover:border-[#dc2626] flex items-center justify-center text-[#e8dfd5] cursor-pointer backdrop-blur-sm"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          </button>
        </div>
      </div>

      {/* BOTTOM PERIMETER ROW: Left = 5 Weapon Slots | Right = Combo + 4 Power Diamonds */}
      <div className="flex items-end justify-between gap-2">
        {/* BOTTOM-LEFT: 5 Weapon Hotbar Slots [1]..[5] */}
        <div className="flex items-end gap-1.5 sm:gap-2">
          {[0, 1, 2, 3, 4].map((slotIdx) => {
            const eq = hud.weapons[slotIdx];
            const def = eq ? getWeaponById(eq.weaponId) : null;
            const isActive = slotIdx === hud.activeWeaponIndex && Boolean(eq);
            return (
              <button
                key={slotIdx}
                type="button"
                tabIndex={-1}
                disabled={!eq}
                aria-label={def ? `Selecionar arma ${def.name} (tecla ${slotIdx + 1})` : `Slot de arma ${slotIdx + 1} vazio`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (eq) onSelectWeapon(slotIdx);
                }}
                className={`pointer-events-auto relative w-14 h-14 sm:w-[66px] sm:h-[66px] flex flex-col items-center justify-center transition-all ${
                  isActive
                    ? 'bg-[#231412]/88 shadow-[0_0_16px_rgba(245,158,11,0.38)]'
                    : eq
                    ? 'bg-[#100d12]/80 hover:bg-[#1c1518]/90 cursor-pointer'
                    : 'bg-[#0b090d]/55 cursor-default'
                }`}
              >
                {def && eq ? (
                  <>
                    <WeaponPreviewCanvas weapon={def} level={eq.level} width={52} height={26} />
                    <span className="font-mono-num text-[9px] text-[#f4d7a1] leading-none mt-0.5 hud-text-shadow">
                      Nv.{eq.level} · {eq.reloading ? 'REC' : eq.ammo}
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] text-[#4e433e]">—</span>
                )}
                <GothicFrame kind="weapon" active={isActive} />
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-10 px-1.5 bg-[#09070b] border border-[#8c5d36]/60 font-mono-num text-[9px] font-bold text-[#e6d7c5]">
                  {slotIdx + 1}
                </span>
              </button>
            );
          })}
        </div>

        {/* BOTTOM-RIGHT: Combo Counter + Dodge Status + 4 Active Power Slots with Nano Banana Frames [Q][E][R][T] */}
        <div className="flex flex-col items-end gap-2">
          {hud.combo >= 3 && (
            <div className="text-right pr-1">
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#ef4444] hud-text-shadow leading-none font-mono-num">
                {hud.combo}x
              </div>
              <div className="text-[10px] font-bold tracking-[0.2em] text-[#f5e6d8] hud-text-shadow">
                COMBO
              </div>
            </div>
          )}

          <div className="flex items-end gap-2.5">
            {/* Compact Steampunk Steam-Dash Icon Indicator */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Esquiva a vapor (Espaço)"
              onClick={(e) => {
                e.currentTarget.blur();
                onMobileDodge();
              }}
              className="pointer-events-auto relative hidden sm:flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 p-1 bg-[#100d12]/85 cursor-pointer"
            >
              <div className={`w-full h-full transition-opacity ${hud.dodgeCooldownPct >= 1 ? 'opacity-100' : 'opacity-40 grayscale'}`}>
                <PowerIconSvg powerId="steam_dash" color="#f59e0b" className="w-full h-full" />
              </div>
              <GothicFrame kind="power" active={hud.dodgeCooldownPct >= 1} />
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-10 px-1.5 bg-[#09070b] border border-[#8c5d36]/60 font-mono-num text-[9px] font-bold text-[#e6d7c5]">
                ESP
              </span>
            </button>

            {(['Q', 'E', 'R', 'T'] as const).map((slotKey) => {
              const p = hud.powers.find((pw) => pw.activeSlotKey === slotKey);
              const def = p ? getPowerById(p.powerId) : null;
              const onCd = p ? p.cooldownRemaining > 0.05 : false;
              return (
                <button
                  key={slotKey}
                  type="button"
                  tabIndex={-1}
                  disabled={!p}
                  aria-label={def ? `Ativar ${def.name} (tecla ${slotKey})` : `Slot de poder ${slotKey} vazio`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (p) onTriggerPower(slotKey);
                  }}
                  className={`pointer-events-auto relative w-12 h-12 sm:w-14 sm:h-14 p-1 flex items-center justify-center transition-colors ${
                    p
                      ? onCd
                        ? 'bg-[#0e0b10]/85 cursor-pointer'
                        : 'bg-[#1c1216]/90 hover:bg-[#2a171c] cursor-pointer'
                      : 'bg-[#0b090d]/55 cursor-default'
                  }`}
                >
                  {def && p ? (
                    <>
                      <div className={`w-full h-full transition-opacity ${onCd ? 'opacity-35 grayscale' : 'opacity-100'}`}>
                        <PowerIconSvg powerId={p.powerId} color={def.accentColor} className="w-full h-full" />
                      </div>
                      {onCd && (
                        <span className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold text-[#fff4e6] hud-text-shadow">
                          {p.cooldownRemaining.toFixed(1)}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] text-[#4a3f3a]">—</span>
                  )}
                  <GothicFrame kind="power" active={Boolean(p) && !onCd} />
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-10 px-1.5 bg-[#09070b] border border-[#8c5d36]/60 font-mono-num text-[9px] font-bold text-[#e6d7c5]">
                    {slotKey}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Directional Pad (shown only on touch / small screens < 640px) */}
      <div className="sm:hidden fixed bottom-24 left-4 pointer-events-auto grid grid-cols-3 gap-1 w-28 h-28 opacity-80">
        <div />
        <button
          type="button"
          aria-label="Mover cima"
          onTouchStart={() => onVirtualStick(0, -1)}
          onTouchEnd={() => onVirtualStick(0, 0)}
          className="bg-[#1c161b] border border-[#8c5d36] text-xs font-bold text-[#e8dfd5]"
        >
          ▲
        </button>
        <div />
        <button
          type="button"
          aria-label="Mover esquerda"
          onTouchStart={() => onVirtualStick(-1, 0)}
          onTouchEnd={() => onVirtualStick(0, 0)}
          className="bg-[#1c161b] border border-[#8c5d36] text-xs font-bold text-[#e8dfd5]"
        >
          ◀
        </button>
        <button
          type="button"
          aria-label="Esquivar"
          onTouchStart={() => onMobileDodge()}
          className="bg-[#7f1d1d] border border-[#dc2626] text-[10px] font-bold text-white"
        >
          GO
        </button>
        <button
          type="button"
          aria-label="Mover direita"
          onTouchStart={() => onVirtualStick(1, 0)}
          onTouchEnd={() => onVirtualStick(0, 0)}
          className="bg-[#1c161b] border border-[#8c5d36] text-xs font-bold text-[#e8dfd5]"
        >
          ▶
        </button>
        <div />
        <button
          type="button"
          aria-label="Mover baixo"
          onTouchStart={() => onVirtualStick(0, 1)}
          onTouchEnd={() => onVirtualStick(0, 0)}
          className="bg-[#1c161b] border border-[#8c5d36] text-xs font-bold text-[#e8dfd5]"
        >
          ▼
        </button>
        <div />
      </div>
    </div>
  );
};
