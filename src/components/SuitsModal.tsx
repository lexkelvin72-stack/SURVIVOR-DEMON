import React, { useState } from 'react';
import { SUITS } from '../game/data/suits';
import { canUnlockSuit } from '../game/rules';
import { HunterAnimState, SaveData, SuitDefinition } from '../game/types';
import { HunterPreviewCanvas } from './SpriteCanvas';

interface SuitsModalProps {
  save: SaveData;
  onClose: () => void;
  onEquipSuit: (suitId: string) => void;
  onUnlockSuit: (suitId: string) => void;
}

const RARITY_COLOR: Record<string, string> = {
  COMUM: '#a8a29e',
  RARO: '#38bdf8',
  ÉPICO: '#c084fc',
  LENDÁRIO: '#f59e0b',
};

export const SuitsModal: React.FC<SuitsModalProps> = ({
  save,
  onClose,
  onEquipSuit,
  onUnlockSuit,
}) => {
  const [focusedId, setFocusedId] = useState<string>(save.selectedSuitId);
  const [previewAnim, setPreviewAnim] = useState<HunterAnimState>('walk');

  const focused: SuitDefinition = SUITS.find((s) => s.id === focusedId) ?? SUITS[0];
  const isUnlocked = save.unlockedSuitIds.includes(focused.id);
  const isEquipped = save.selectedSuitId === focused.id;
  const affordable = canUnlockSuit(save, focused.id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Seleção de Trajes"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/88 p-3 sm:p-6"
    >
      <div className="w-full max-w-[1160px] h-[90vh] max-h-[760px] steampunk-plate flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-6 py-4 border-b border-[#6e4e35]/45 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f7eee4]">
              SELEÇÃO DE TRAJES · 20 ARMADURAS ARTICULADAS
            </h2>
            <p className="text-xs text-[#b5a79a] mt-0.5 font-mono-num">
              Desbloqueados: {save.unlockedSuitIds.length}/20 · Almas Disponíveis: {save.souls}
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

        {/* Body: Left 20-Suit Grid | Right Enlarged Articulated Preview */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* 20-Suit Grid */}
          <div className="flex-1 p-4 sm:p-5 overflow-y-auto custom-scroll grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 content-start">
            {SUITS.map((suit) => {
              const unlocked = save.unlockedSuitIds.includes(suit.id);
              const selected = suit.id === focused.id;
              const equipped = suit.id === save.selectedSuitId;
              return (
                <button
                  key={suit.id}
                  type="button"
                  onClick={() => setFocusedId(suit.id)}
                  className={`p-2.5 flex flex-col items-center text-center border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#2a1b1f] border-[#f59e0b]'
                      : equipped
                      ? 'bg-[#21191d] border-[#dc2626]'
                      : 'bg-[#141015] border-[#4d3b31]/55 hover:border-[#b47c3e]'
                  }`}
                >
                  <div className={unlocked ? 'opacity-100' : 'opacity-45'}>
                    <HunterPreviewCanvas
                      suit={suit}
                      width={74}
                      height={78}
                      scale={1.55}
                      anim={selected ? 'walk' : 'idle'}
                      animate={selected}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-[#f0e6db] mt-1 leading-tight line-clamp-2">
                    {suit.name}
                  </span>
                  <span
                    className="text-[10px] font-bold tracking-wider mt-0.5"
                    style={{ color: RARITY_COLOR[suit.rarity] }}
                  >
                    {equipped ? 'EQUIPADO' : unlocked ? suit.rarity : `${suit.costSouls} ALMAS`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Inspector with Live Separate-Part Animation Controls */}
          <aside className="w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l border-[#6e4e35]/45 bg-[#120e13] p-5 flex flex-col justify-between shrink-0 overflow-y-auto">
            <div>
              <div className="bg-[#0a080c] border border-[#5c4232]/60 py-4 flex flex-col items-center">
                <HunterPreviewCanvas
                  suit={focused}
                  width={168}
                  height={168}
                  scale={3.4}
                  anim={previewAnim}
                  animate={true}
                />
                {/* Animation state tester so user can watch separate armor parts move */}
                <div className="mt-2.5 w-full grid grid-cols-5 gap-1 px-2">
                  {(
                    [
                      ['walk', 'Andar'],
                      ['run', 'Correr'],
                      ['idle', 'Parado'],
                      ['reload', 'Recarga'],
                      ['shoot', 'Disparo'],
                    ] as Array<[HunterAnimState, string]>
                  ).map(([st, label]) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setPreviewAnim(st)}
                      className={`py-1 text-[10px] font-semibold border cursor-pointer whitespace-nowrap text-center ${
                        previewAnim === st
                          ? 'bg-[#8f1c1c] text-white border-[#ef4444]'
                          : 'bg-[#1a141b] text-[#bdb0a4] border-[#4e3b31] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <p
                className="text-xs font-bold tracking-wider mt-4"
                style={{ color: RARITY_COLOR[focused.rarity] }}
              >
                {focused.rarity}
              </p>
              <h3 className="font-display text-xl font-bold text-[#fff4e8] mt-0.5">
                {focused.name}
              </h3>
              <p className="text-xs text-[#c2b5a8] mt-2 leading-relaxed">
                {focused.description}
              </p>

              {/* Attributes */}
              <div className="mt-4 pt-3 border-t border-[#4f3b30]/50 grid grid-cols-2 gap-2 text-xs font-mono-num">
                <div className="text-[#c9bbb0]">
                  Vida Máx: <span className="text-[#f8f0e7]">+{focused.stats.maxHpBonus}</span>
                </div>
                <div className="text-[#c9bbb0]">
                  Armadura: <span className="text-[#f8f0e7]">+{focused.stats.armorBonus}</span>
                </div>
                <div className="text-[#c9bbb0]">
                  Dano: <span className="text-[#f8f0e7]">{Math.round(focused.stats.damageMult * 100)}%</span>
                </div>
                <div className="text-[#c9bbb0]">
                  Velocidade: <span className="text-[#f8f0e7]">{Math.round(focused.stats.moveSpeedMult * 100)}%</span>
                </div>
                <div className="text-[#c9bbb0]">
                  Crítico: <span className="text-[#f8f0e7]">+{Math.round(focused.stats.critBonus * 100)}%</span>
                </div>
                <div className="text-[#c9bbb0]">
                  Recarga: <span className="text-[#f8f0e7]">{Math.round(focused.stats.reloadMult * 100)}%</span>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-[#4f3b30]/50">
              {isUnlocked ? (
                <button
                  type="button"
                  disabled={isEquipped}
                  onClick={() => onEquipSuit(focused.id)}
                  className={`w-full py-3 font-display text-sm font-bold tracking-widest border transition-colors ${
                    isEquipped
                      ? 'bg-[#2a2422] text-[#a89c91] border-[#524640] cursor-default'
                      : 'bg-[#b91c1c] hover:bg-[#dc2626] text-white border-[#f87171]/60 cursor-pointer'
                  }`}
                >
                  {isEquipped ? 'TRAJE EQUIPADO' : 'EQUIPAR TRAJE'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => onUnlockSuit(focused.id)}
                  className={`w-full py-3 font-display text-sm font-bold tracking-widest border transition-colors ${
                    affordable
                      ? 'bg-[#b45309] hover:bg-[#d97706] text-white border-[#fbbf24]/60 cursor-pointer'
                      : 'bg-[#1e181b] text-[#7a6d65] border-[#453835] cursor-not-allowed'
                  }`}
                >
                  {affordable
                    ? `DESBLOQUEAR (${focused.costSouls} ALMAS)`
                    : `PRECISA DE ${focused.costSouls} ALMAS`}
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
