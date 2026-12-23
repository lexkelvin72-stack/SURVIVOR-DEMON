import React, { useEffect, useRef, useState } from 'react';
import { getPowerById } from '../game/data/powers';
import { getWeaponById } from '../game/data/weapons';
import { getAtlasEpicChest, onAtlasReady, preloadAllAtlases } from '../game/spriteAtlas';
import { ChestRewardModalState, Rarity } from '../game/types';
import { GothicFrame } from './GothicFrame';
import { PowerIconSvg, WeaponPreviewCanvas } from './SpriteCanvas';

interface ChestRewardModalProps {
  chest: ChestRewardModalState;
  onSelect: (choiceId: string) => void;
}

const RARITY_ACCENT: Record<Rarity, string> = {
  COMUM: 'text-[#c9beb2]',
  RARO: 'text-[#60a5fa]',
  ÉPICO: 'text-[#c084fc]',
  LENDÁRIO: 'text-[#fbbf24]',
};

const ChestSpritePreview: React.FC<{ tier: 'demonic' | 'legendary' }> = ({ tier }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    preloadAllAtlases();
    return onAtlasReady(() => setTick((t) => t + 1));
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    const spr = getAtlasEpicChest(tier, true);
    if (!spr) return;
    const scale = Math.min((canvas.width - 10) / spr.width, (canvas.height - 10) / spr.height);
    const dw = Math.round(spr.width * scale);
    const dh = Math.round(spr.height * scale);
    ctx.drawImage(spr, Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), dw, dh);
  }, [tier, tick]);

  return (
    <canvas
      ref={ref}
      width={88}
      height={78}
      className="pixel-canvas block"
      aria-label={tier === 'legendary' ? 'Baú Lendário Aberto' : 'Baú Demoníaco Aberto'}
    />
  );
};

export const ChestRewardModal: React.FC<ChestRewardModalProps> = ({ chest, onSelect }) => {
  const isLeg = chest.tier === 'legendary';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={chest.title}
    >
      <div
        className={`w-full max-w-[780px] p-6 sm:p-7 ${
          isLeg ? 'steampunk-crimson-plate border-[#f59e0b]/60' : 'steampunk-crimson-plate'
        }`}
      >
        <div className="flex flex-col items-center text-center mb-5">
          <div className="relative w-24 h-22 flex items-center justify-center bg-[#120b0d]/90 mb-3">
            <ChestSpritePreview tier={chest.tier} />
            <GothicFrame kind="crest" active={isLeg} />
          </div>
          <p className="text-[11px] font-semibold tracking-[0.26em] text-[#fbbf24]">
            {isLeg ? 'RELÍQUIA LENDÁRIA DESBLOQUEADA' : 'TESOURO DO ABISMO ABERTO'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#fff2e6] mt-1 tracking-wide">
            {chest.title}
          </h2>
          <div className="gothic-hairline w-56 mt-3" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {chest.choices.map((c) => {
            const wDef = c.weaponId ? getWeaponById(c.weaponId) : null;
            const pDef = c.powerId ? getPowerById(c.powerId) : null;
            return (
              <button
                key={c.id}
                type="button"
                data-chest-choice={c.id}
                onClick={() => onSelect(c.id)}
                className="group relative text-left p-4 bg-[#120d11]/92 hover:bg-[#1e1317] border border-[#8c5d36]/40 hover:border-[#fbbf24] transition-all flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className={`text-[10px] font-bold tracking-[0.18em] ${RARITY_ACCENT[c.rarity]}`}>
                      {c.rarity}
                    </span>
                    <span className="text-[10px] font-mono-num text-[#9e8f82]">{c.subtitle}</span>
                  </div>

                  <div
                    className={`relative mx-auto mb-3 bg-[#0a080c] flex items-center justify-center p-1 ${
                      wDef ? 'w-20 h-14' : 'w-16 h-16'
                    }`}
                  >
                    {wDef ? (
                      <WeaponPreviewCanvas weapon={wDef} level={3} width={72} height={38} />
                    ) : pDef ? (
                      <PowerIconSvg powerId={pDef.id} color={pDef.accentColor} className="w-full h-full" />
                    ) : c.kind === 'souls_heal' ? (
                      <PowerIconSvg powerId="soul_elixir" color="#dc2626" className="w-full h-full" />
                    ) : (
                      <PowerIconSvg powerId="gravity_field" color="#38bdf8" className="w-full h-full" />
                    )}
                    <GothicFrame kind={wDef ? 'weapon' : 'power'} active={c.rarity === 'LENDÁRIO'} />
                  </div>

                  <h3 className="font-display text-sm font-bold text-[#f7eee3] group-hover:text-[#fde68a] leading-snug">
                    {c.title}
                  </h3>
                  <p className="text-xs text-[#b5a79b] mt-1.5 leading-relaxed">{c.description}</p>
                </div>

                <div className="mt-4 pt-2.5 border-t border-[#5a3d2b]/45 text-[11px] font-display font-bold tracking-[0.16em] text-[#f59e0b] group-hover:text-[#fef08a] text-center">
                  COLETAR RECOMPENSA
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
