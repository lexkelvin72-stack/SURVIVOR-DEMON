import React from 'react';
import { SOUNDTRACK_TRACKS, soundEngine } from '../game/audio';
import { META_UPGRADES } from '../game/data/powers';
import { getMetaUpgradeCost } from '../game/rules';
import { GameSettings, MetaUpgradeDefinition, SaveData } from '../game/types';

interface UpgradesModalProps {
  save: SaveData;
  onClose: () => void;
  onBuyUpgrade: (id: MetaUpgradeDefinition['id']) => void;
}

export const UpgradesModal: React.FC<UpgradesModalProps> = ({ save, onClose, onBuyUpgrade }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Melhorias Permanentes"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/88 p-3 sm:p-6"
    >
      <div className="w-full max-w-[920px] max-h-[88vh] steampunk-plate flex flex-col overflow-hidden">
        <header className="px-6 py-4 border-b border-[#6e4e35]/45 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f7eee4]">
              FORJA DE MELHORIAS PERMANENTES
            </h2>
            <p className="text-xs text-[#f59e0b] font-mono-num mt-0.5">
              Almas Demoníacas Disponíveis: {save.souls}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold tracking-wider text-[#e8dfd5] bg-[#22191e] hover:bg-[#3a1d22] border border-[#8c5d36]/55 cursor-pointer"
          >
            FECHAR
          </button>
        </header>

        <div className="p-5 overflow-y-auto custom-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
          {META_UPGRADES.map((u) => {
            const rank = save.metaRanks[u.id] ?? 0;
            const maxed = rank >= u.maxRank;
            const cost = getMetaUpgradeCost(u, rank);
            const canAfford = !maxed && save.souls >= cost;

            return (
              <div
                key={u.id}
                className="p-4 bg-[#141015] border border-[#5c4333]/55 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#f7eee4]">{u.name}</h3>
                    <span className="font-mono-num text-xs font-bold text-[#f59e0b]">
                      {rank} / {u.maxRank}
                    </span>
                  </div>
                  <p className="text-xs text-[#b8aba0] mt-1">{u.description}</p>
                  <p className="text-xs font-mono-num text-[#84cc16] mt-1.5">
                    {u.perRankLabel} por nível
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuyUpgrade(u.id)}
                  className={`w-full py-2 text-xs font-bold tracking-wider border transition-colors ${
                    maxed
                      ? 'bg-[#221e21] text-[#8a7d75] border-[#453a35] cursor-default'
                      : canAfford
                      ? 'bg-[#b91c1c] hover:bg-[#dc2626] text-white border-[#f87171]/60 cursor-pointer'
                      : 'bg-[#1a1519] text-[#756860] border-[#3d312e] cursor-not-allowed'
                  }`}
                >
                  {maxed ? 'NÍVEL MÁXIMO' : `MELHORAR · ${cost} ALMAS`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onResetSave,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = React.useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Configurações"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/88 p-4"
    >
      <div className="w-full max-w-[560px] steampunk-plate p-6">
        <div className="flex items-center justify-between border-b border-[#6e4e35]/45 pb-3 mb-5">
          <h2 className="font-display text-xl font-bold text-[#f7eee4]">CONFIGURAÇÕES</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-bold text-[#e8dfd5] bg-[#22191e] hover:bg-[#3a1d22] border border-[#8c5d36]/55 cursor-pointer"
          >
            FECHAR
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <label className="block">
            <div className="flex justify-between text-xs text-[#c7b9ab] mb-1">
              <span>Volume Geral</span>
              <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onUpdate({ ...settings, masterVolume: Number(e.target.value) })}
              className="w-full accent-[#dc2626]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs text-[#c7b9ab] mb-1">
              <span>Efeitos Sonoros (Todas as 22 Armas &amp; Criaturas)</span>
              <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onUpdate({ ...settings, sfxVolume: Number(e.target.value) })}
              className="w-full accent-[#dc2626]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs text-[#c7b9ab] mb-1">
              <span>Trilha Sonora de Fundo (Música)</span>
              <span className="font-mono-num">{Math.round((settings.ambientVolume ?? 0.55) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.ambientVolume ?? 0.55}
              onChange={(e) => onUpdate({ ...settings, ambientVolume: Number(e.target.value) })}
              className="w-full accent-[#dc2626]"
            />
          </label>

          <div className="p-3 bg-[#141015] border border-[#523d32]/55 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#c7b9ab]">Faixa Atual:</span>
            <div className="flex items-center gap-1.5">
              {SOUNDTRACK_TRACKS.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => soundEngine.selectTrack(track.id)}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-[#1f171c] hover:bg-[#331a1f] text-[#f3e6d8] border border-[#8c5d36]/55 cursor-pointer"
                >
                  {track.title}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <div className="flex justify-between text-xs text-[#c7b9ab] mb-1">
              <span>Zoom da Câmera (Atalhos: + / − / Roda do Mouse)</span>
              <span className="font-mono-num">{Math.round((settings.cameraZoom ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.45}
              step={0.05}
              value={settings.cameraZoom ?? 1}
              onChange={(e) => onUpdate({ ...settings, cameraZoom: Number(e.target.value) })}
              className="w-full accent-[#dc2626]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center gap-2.5 p-3 bg-[#141015] border border-[#523d32]/55 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.screenShake}
                onChange={(e) => onUpdate({ ...settings, screenShake: e.target.checked })}
                className="accent-[#dc2626]"
              />
              <span className="text-xs text-[#e8dfd5]">Tremor de Câmera</span>
            </label>

            <label className="flex items-center gap-2.5 p-3 bg-[#141015] border border-[#523d32]/55 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.damageNumbers}
                onChange={(e) => onUpdate({ ...settings, damageNumbers: e.target.checked })}
                className="accent-[#dc2626]"
              />
              <span className="text-xs text-[#e8dfd5]">Números de Dano</span>
            </label>
          </div>

          <label className="block">
            <span className="block text-xs text-[#c7b9ab] mb-1.5">Qualidade Visual & Iluminação</span>
            <select
              value={settings.qualityMode}
              onChange={(e) =>
                onUpdate({ ...settings, qualityMode: e.target.value as GameSettings['qualityMode'] })
              }
              className="w-full h-10 px-3 text-xs bg-[#141015] text-[#f0e6db] border border-[#6e4e35]/60"
            >
              <option value="high">Alta (Iluminação Dinâmica + Névoa + Partículas Completas)</option>
              <option value="balanced">Equilibrada (Recomendado)</option>
              <option value="performance">Desempenho Máximo (Foco em Hordas Massivas)</option>
            </select>
          </label>

          <div className="pt-4 border-t border-[#523d32]/45 flex items-center justify-between gap-3">
            <span className="text-xs text-[#a89a8e]">Progresso salvo localmente no navegador</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3 py-1.5 text-xs font-semibold text-[#fca5a5] bg-[#291316] hover:bg-[#3f191e] border border-[#991b1b] cursor-pointer"
              >
                Redefinir Progresso
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                  }}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-[#dc2626] cursor-pointer"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 text-xs text-[#d6c8ba] bg-[#1e181d] border border-[#523d32] cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ExitModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Sair do Jogo"
    className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/88 p-4"
  >
    <div className="w-full max-w-[420px] steampunk-plate p-6 text-center">
      <h2 className="font-display text-xl font-bold text-[#f7eee4]">ENCERRAR SESSÃO</h2>
      <p className="text-xs text-[#bfb2a5] mt-2 leading-relaxed">
        Todo o seu progresso (Almas, 20 Trajes, Melhorias e Bestiário) é salvo automaticamente no navegador. Você pode fechar esta aba ou continuar sua caçada.
      </p>
      <div className="mt-5 flex justify-center gap-3">
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 text-xs font-bold tracking-wider text-white bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/55 cursor-pointer"
        >
          VOLTAR AO MENU
        </button>
      </div>
    </div>
  </div>
);
