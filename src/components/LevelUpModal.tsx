import React from 'react';
import { getPowerById } from '../game/data/powers';
import { getWeaponById } from '../game/data/weapons';
import { LevelUpChoice } from '../game/types';
import { GothicFrame } from './GothicFrame';
import { PowerIconSvg, WeaponPreviewCanvas } from './SpriteCanvas';

interface LevelUpModalProps {
  level: number;
  choices: LevelUpChoice[];
  onSelect: (choiceId: string) => void;
}

const RARITY_COLOR: Record<string, string> = {
  COMUM: '#a8a29e',
  RARO: '#38bdf8',
  ÉPICO: '#c084fc',
  LENDÁRIO: '#f59e0b',
};

export const LevelUpModal: React.FC<LevelUpModalProps> = ({ level, choices, onSelect }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Evolução de Nível"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/84 p-4"
    >
      <div className="w-full max-w-[880px] steampunk-crimson-plate p-6 sm:p-8">
        <div className="text-center mb-6">
          <p className="text-xs font-mono-num font-bold tracking-[0.22em] text-[#f59e0b]">
            NÍVEL {level} ALCANÇADO
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#fff4e8] mt-1">
            ESCOLHA SUA EVOLUÇÃO
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {choices.map((c) => {
            const wDef = c.weaponId ? getWeaponById(c.weaponId) : null;
            const pDef = c.powerId ? getPowerById(c.powerId) : null;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelect(c.id)}
                className="flex flex-col items-start text-left p-5 bg-[#151116] hover:bg-[#23171b] border border-[#8c5d36]/55 hover:border-[#f59e0b] transition-colors cursor-pointer group"
              >
                <div className="w-full h-18 mb-3 bg-[#0d0a0e] border border-[#47372d]/70 flex items-center justify-center">
                  {wDef ? (
                    <WeaponPreviewCanvas weapon={wDef} level={c.nextLevel ?? 1} width={116} height={52} />
                  ) : pDef ? (
                    <div className="relative w-14 h-14 p-1 bg-[#0b080e] flex items-center justify-center">
                      <PowerIconSvg powerId={pDef.id} color={pDef.accentColor} className="w-full h-full" />
                      <GothicFrame kind="power" active={c.rarity === 'LENDÁRIO' || c.rarity === 'ÉPICO'} />
                    </div>
                  ) : (
                    <span className="font-display text-2xl font-bold text-[#f59e0b]">+</span>
                  )}
                </div>

                <span
                  className="text-[11px] font-bold tracking-wider"
                  style={{ color: RARITY_COLOR[c.rarity] ?? '#d49b57' }}
                >
                  {c.rarity} · {c.subtitle}
                </span>
                <h3 className="font-display text-base font-bold text-[#f7eee4] mt-1 group-hover:text-[#fde68a]">
                  {c.title}
                </h3>
                <p className="text-xs text-[#b8aca0] mt-2 leading-relaxed flex-1">
                  {c.description}
                </p>
                <span className="mt-4 w-full py-2 text-center text-xs font-bold tracking-wider text-[#fff5ea] bg-[#8f1c1c] group-hover:bg-[#dc2626] transition-colors">
                  SELECIONAR
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
