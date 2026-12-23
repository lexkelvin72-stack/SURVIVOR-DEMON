import React, { useState } from 'react';
import { WEAPONS } from '../game/data/weapons';
import { WeaponDefinition } from '../game/types';
import { WeaponPreviewCanvas } from './SpriteCanvas';

interface ArsenalModalProps {
  onClose: () => void;
}

const RARITY_COLOR: Record<string, string> = {
  COMUM: '#a8a29e',
  RARO: '#38bdf8',
  ÉPICO: '#c084fc',
  LENDÁRIO: '#f59e0b',
};

export const ArsenalModal: React.FC<ArsenalModalProps> = ({ onClose }) => {
  const [selectedId, setSelectedId] = useState<string>(WEAPONS[0].id);
  const [inspectLevel, setInspectLevel] = useState<number>(1);
  const weapon: WeaponDefinition = WEAPONS.find((w) => w.id === selectedId) ?? WEAPONS[0];
  const evo = weapon.evolutions[inspectLevel - 1] ?? weapon.evolutions[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Arsenal de 20 Armas"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/88 p-3 sm:p-6"
    >
      <div className="w-full max-w-[1160px] h-[90vh] max-h-[760px] steampunk-plate flex flex-col overflow-hidden">
        <header className="px-6 py-4 border-b border-[#6e4e35]/45 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f7eee4]">
              ARSENAL COMPLETO · 20 ARMAS EVOLUTIVAS
            </h2>
            <p className="text-xs text-[#b5a79a] mt-0.5">
              Sprites industriais puros — efeitos visuais são aplicados dinamicamente durante o combate
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold tracking-wider text-[#e8dfd5] bg-[#22191e] hover:bg-[#3a1d22] border border-[#8c5d36]/55 cursor-pointer whitespace-nowrap"
          >
            FECHAR
          </button>
        </header>

        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* 20-Weapon Grid */}
          <div className="flex-1 p-4 sm:p-5 overflow-y-auto custom-scroll grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 content-start">
            {WEAPONS.map((w) => {
              const active = w.id === weapon.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(w.id);
                    setInspectLevel(1);
                  }}
                  className={`p-3 flex flex-col items-center text-center border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2a1b1f] border-[#f59e0b]'
                      : 'bg-[#141015] border-[#4d3b31]/55 hover:border-[#b47c3e]'
                  }`}
                >
                  <WeaponPreviewCanvas weapon={w} level={active ? inspectLevel : 1} width={88} height={44} />
                  <span className="text-[11px] font-bold text-[#f0e6db] mt-2 leading-tight">
                    {w.name}
                  </span>
                  <span
                    className="text-[10px] font-bold tracking-wider mt-0.5"
                    style={{ color: RARITY_COLOR[w.rarity] }}
                  >
                    {w.rarity}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Evolution Inspector */}
          <aside className="w-full lg:w-[360px] border-t lg:border-t-0 lg:border-l border-[#6e4e35]/45 bg-[#120e13] p-5 overflow-y-auto custom-scroll shrink-0">
            <div className="bg-[#0a080c] border border-[#5c4232]/60 py-5 flex flex-col items-center">
              <WeaponPreviewCanvas weapon={weapon} level={inspectLevel} width={220} height={96} />
              <div className="mt-3 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setInspectLevel(lv)}
                    className={`px-2.5 py-1 text-xs font-mono-num font-bold border cursor-pointer ${
                      inspectLevel === lv
                        ? 'bg-[#b91c1c] text-white border-[#f87171]'
                        : 'bg-[#19141a] text-[#bdb0a4] border-[#4d3b31] hover:text-white'
                    }`}
                  >
                    Nv.{lv}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs font-bold tracking-wider mt-4" style={{ color: RARITY_COLOR[weapon.rarity] }}>
              {weapon.rarity} · Estágio {inspectLevel}/5
            </p>
            <h3 className="font-display text-lg font-bold text-[#fff4e8] mt-0.5">
              {evo.title}
            </h3>
            <p className="text-xs text-[#c2b5a8] mt-1.5 leading-relaxed">
              {inspectLevel === 1 ? weapon.description : evo.description}
            </p>

            {/* Combat Stats */}
            <div className="mt-4 pt-3 border-t border-[#4f3b30]/50 grid grid-cols-2 gap-2 text-xs font-mono-num">
              <div className="text-[#b8aba0]">
                Dano: <span className="text-[#f7eee4]">{Math.round(weapon.baseDamage * evo.damageMult)}</span>
              </div>
              <div className="text-[#b8aba0]">
                Cadência: <span className="text-[#f7eee4]">{(weapon.fireRate * evo.fireRateMult).toFixed(1)}/s</span>
              </div>
              <div className="text-[#b8aba0]">
                Projéteis: <span className="text-[#f7eee4]">{weapon.projectileCount + evo.projectileDelta}</span>
              </div>
              <div className="text-[#b8aba0]">
                Perfuração: <span className="text-[#f7eee4]">{weapon.pierce + evo.pierceDelta}</span>
              </div>
              <div className="text-[#b8aba0]">
                Crítico: <span className="text-[#f7eee4]">{Math.round(weapon.critChance * 100)}%</span>
              </div>
              <div className="text-[#b8aba0]">
                Alcance: <span className="text-[#f7eee4]">{weapon.range}</span>
              </div>
            </div>

            {/* 5-Tier Evolution Path */}
            <div className="mt-4 pt-3 border-t border-[#4f3b30]/50">
              <p className="text-[11px] font-bold tracking-wider text-[#d49b57] mb-2">
                ÁRVORE DE EVOLUÇÃO
              </p>
              <div className="space-y-1.5">
                {weapon.evolutions.map((stage) => (
                  <button
                    key={stage.level}
                    type="button"
                    onClick={() => setInspectLevel(stage.level)}
                    className={`w-full text-left px-3 py-2 border text-xs cursor-pointer ${
                      inspectLevel === stage.level
                        ? 'bg-[#28161a] border-[#dc2626] text-[#fff4e8]'
                        : 'bg-[#151116] border-[#42322b]/50 text-[#b4a79b] hover:border-[#8c5d36]'
                    }`}
                  >
                    <span className="font-mono-num font-bold text-[#f59e0b] mr-1.5">
                      {stage.level}.
                    </span>
                    <span className="font-semibold">{stage.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
