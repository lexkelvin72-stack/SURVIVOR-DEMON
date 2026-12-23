import React, { useEffect } from 'react';
import { BIOMES } from '../game/data/biomes';
import { DIFFICULTIES } from '../game/data/difficulties';
import { getSuitById } from '../game/data/suits';
import { BiomeId, DifficultyId, SaveData } from '../game/types';
import { GothicFrame } from './GothicFrame';
import { HellfallLogoSvg, HunterPreviewCanvas } from './SpriteCanvas';

export type MenuModalId =
  | null
  | 'suits'
  | 'arsenal'
  | 'upgrades'
  | 'bestiary'
  | 'studio'
  | 'settings'
  | 'exit_confirm';

interface TitleScreenProps {
  save: SaveData;
  activeModal: MenuModalId;
  startingWeaponId: string;
  onStartGame: () => void;
  onOpenModal: (modal: MenuModalId) => void;
  onSelectBiome: (id: BiomeId) => void;
  onSelectDifficulty: (id: DifficultyId) => void;
  onSelectStartingWeapon: (weaponId: string) => void;
}

const STARTER_WEAPONS = [
  { id: 'espingarda_infernal', label: 'Espingarda Infernal (Clássica)' },
  { id: 'feixe_prisma_infernal', label: 'Feixe Prisma Infernal (Multi-Laser)' },
  { id: 'raio_orbital_abissal', label: 'Raio Orbital Abissal (Laser Lendário)' },
  { id: 'lanca_chamas', label: 'Lança-Chamas (Fogo Contínuo)' },
  { id: 'rifle_eletrico', label: 'Rifle Elétrico (Cadeia de Raios)' },
  { id: 'canhao_plasma', label: 'Canhão de Plasma (Explosivo)' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  activeModal,
  startingWeaponId,
  onStartGame,
  onOpenModal,
  onSelectBiome,
  onSelectDifficulty,
  onSelectStartingWeapon,
}) => {
  const suit = getSuitById(save.selectedSuitId);
  const biome = BIOMES.find((b) => b.id === save.selectedBiomeId) ?? BIOMES[0];
  const diff = DIFFICULTIES.find((d) => d.id === save.selectedDifficultyId) ?? DIFFICULTIES[1];

  // Enter / Space on Title Screen immediately triggers Start (unless a sub-modal is open)
  useEffect(() => {
    if (activeModal !== null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'SELECT' || tag === 'INPUT') return;
        e.preventDefault();
        onStartGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, onStartGame]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden">
      {/* Illustrated Key-Art Backdrop from user's attached Battlefield image + measured left negative-space scrim */}
      <div className="absolute inset-0 -z-10">
        <img
          src="/assets/aistudio/Hellish_Corrupted_Wasteland_Battlefield_f2e92e93.png"
          alt="Campo de batalha demoníaco em pixel art"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(9,7,10,0.96) 0%, rgba(12,9,13,0.88) 38%, rgba(12,8,10,0.45) 72%, rgba(9,7,10,0.72) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(9,7,10,0.7) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 76%, rgba(9,7,10,0.94) 100%)',
          }}
        />
      </div>

      {/* Main Split Stage: Left = Logo & Steampunk Menu Rail | Right = Animated Articulated Hunter Showcase */}
      <main className="flex-1 flex flex-col lg:flex-row items-center lg:items-stretch justify-between px-6 sm:px-12 lg:px-16 py-6 sm:py-10 gap-8 overflow-y-auto">
        {/* Left Zone: Logo + Primary PLAY CTA + 6 Menu Entries */}
        <section className="w-full max-w-[430px] flex flex-col justify-center gap-5 shrink-0">
          <HellfallLogoSvg className="w-full max-w-[400px]" />

          {/* Compact Run Config: Biome (8), Difficulty (9), & Starter Weapon */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold tracking-wider text-[#b49c85]">
                Bioma ({BIOMES.length})
              </span>
              <select
                value={save.selectedBiomeId}
                onChange={(e) => onSelectBiome(e.target.value as BiomeId)}
                className="h-9 px-2.5 text-xs bg-[#161216] text-[#ece3d8] border border-[#6b462a]/60 rounded focus:outline-none focus:border-[#dc2626]"
              >
                {BIOMES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold tracking-wider text-[#b49c85]">
                Dificuldade ({DIFFICULTIES.length})
              </span>
              <select
                value={save.selectedDifficultyId}
                onChange={(e) => onSelectDifficulty(e.target.value as DifficultyId)}
                className="h-9 px-2.5 text-xs bg-[#161216] text-[#ece3d8] border border-[#6b462a]/60 rounded focus:outline-none focus:border-[#dc2626]"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.tier}. {d.name} (x{d.soulRewardMult.toFixed(1)} Almas)
                  </option>
                ))}
              </select>
            </label>

            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="text-[11px] font-semibold tracking-wider text-[#b49c85]">
                Arma Inicial
              </span>
              <select
                value={startingWeaponId}
                onChange={(e) => onSelectStartingWeapon(e.target.value)}
                className="h-9 px-2.5 text-xs bg-[#161216] text-[#ece3d8] border border-[#6b462a]/60 rounded focus:outline-none focus:border-[#dc2626]"
              >
                {STARTER_WEAPONS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Primary PLAY CTA */}
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartGame();
            }}
            className="w-full h-13 px-6 font-display text-xl font-bold tracking-[0.18em] text-[#fff6ed] bg-[#b91c1c] hover:bg-[#dc2626] active:scale-[0.99] border border-[#f87171]/60 shadow-[0_6px_24px_rgba(185,28,28,0.5)] transition-transform duration-150 cursor-pointer whitespace-nowrap"
          >
            PLAY · INICIAR CAÇADA
          </button>

          {/* Clean Gothic Steampunk Menu Navigation */}
          <nav aria-label="Menu principal" className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenModal('suits')}
              className="h-10 px-3.5 text-left text-xs font-semibold tracking-wider text-[#e8dfd5] bg-[#130f15]/86 hover:bg-[#23191e] border border-[#8c5d36]/35 hover:border-[#d49b57] transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              PERSONAGEM (20)
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('arsenal')}
              className="h-10 px-3.5 text-left text-xs font-semibold tracking-wider text-[#e8dfd5] bg-[#130f15]/86 hover:bg-[#23191e] border border-[#8c5d36]/35 hover:border-[#d49b57] transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              ARMAS (22)
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('upgrades')}
              className="h-10 px-3.5 text-left text-xs font-semibold tracking-wider text-[#e8dfd5] bg-[#130f15]/86 hover:bg-[#23191e] border border-[#8c5d36]/35 hover:border-[#d49b57] transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              MELHORIAS
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('bestiary')}
              className="h-10 px-3.5 text-left text-xs font-semibold tracking-wider text-[#e8dfd5] bg-[#130f15]/86 hover:bg-[#23191e] border border-[#8c5d36]/35 hover:border-[#d49b57] transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              CRIATURAS (200)
            </button>
            <button
              type="button"
              data-open-studio="true"
              onClick={() => onOpenModal('studio')}
              className="col-span-2 h-10 px-3.5 flex items-center justify-between text-xs font-display font-bold tracking-[0.14em] text-[#fde68a] bg-[#211316]/90 hover:bg-[#31191d] border border-[#d49b57]/55 hover:border-[#fbbf24] transition-colors cursor-pointer"
            >
              <span>ESTÚDIO · SPRITES &amp; VFX</span>
              <span className="text-[10px] font-mono-num text-[#f59e0b]">NOVO</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="h-10 px-3.5 text-left text-xs font-semibold tracking-wider text-[#d4cbc2] bg-[#110e13]/82 hover:bg-[#1f191d] border border-[#6e4e35]/30 hover:border-[#b47c3e] transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              CONFIGURAÇÕES
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('exit_confirm')}
              className="h-10 px-3.5 text-left text-xs font-semibold tracking-wider text-[#b89f9b] bg-[#110e13]/82 hover:bg-[#281316] border border-[#7f2b2b]/35 hover:border-[#dc2626] transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              SAIR
            </button>
          </nav>

          {/* Quiet Unboxed Progress Readout */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#b8ab9e] font-mono-num">
            <span>Almas: {save.souls}</span>
            <span aria-hidden="true">·</span>
            <span>Recorde: {save.bestScore.toLocaleString('pt-BR')}</span>
            <span aria-hidden="true">·</span>
            <span>Melhor Onda: {save.bestWave}/10</span>
            <span aria-hidden="true">·</span>
            <span>Bestiário: {save.discoveredCreatureIds.length}/200</span>
          </div>
        </section>

        {/* Right Zone: Clean Open Hunter Showcase with Nano Banana Portrait Frame */}
        <section className="hidden lg:flex flex-1 flex-col items-end justify-end pb-4 pr-4 pointer-events-none">
          <div className="px-6 py-4 flex items-center gap-5 max-w-[470px] pointer-events-auto bg-gradient-to-l from-[#0b080d]/85 via-[#0e0a10]/72 to-transparent border-r-2 border-[#b47c3e]/60">
            <div className="relative shrink-0 bg-[#0b080d]/85 p-2">
              <HunterPreviewCanvas
                suit={suit}
                width={108}
                height={118}
                scale={2.5}
                anim="run"
                animate={true}
              />
              <GothicFrame kind="portrait" active={true} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#d49b57] tracking-[0.16em] hud-text-shadow">
                {suit.rarity} · ARMADURA STEAMPUNK
              </p>
              <h2 className="font-display text-lg font-bold text-[#f5ece2] mt-0.5 leading-snug hud-text-shadow">
                {suit.name}
              </h2>
              <p className="text-xs text-[#c7b9ac] mt-1 leading-relaxed">
                {suit.bonusText}
              </p>
              <div className="gothic-hairline my-2.5" />
              <div className="text-[11px] text-[#d6c8ba] flex flex-wrap gap-x-3 gap-y-0.5 font-mono-num">
                <span>{biome.name}</span>
                <span className="text-[#8c5d36]">·</span>
                <span>{diff.name}</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Safe Margin: Single Flat Borderless Control Hint */}
      <footer className="px-6 sm:px-12 lg:px-16 pb-4 pt-2 flex items-center justify-between text-xs text-[#a5998e]">
        <p className="truncate">
          WASD Mover · Mouse Mirar/Atirar · Espaço Esquiva · 1–5 Armas · Q/E/R/T Poderes · P Pausar
        </p>
        <span className="hidden sm:inline font-mono-num text-[#877c72] whitespace-nowrap ml-4">
          Enter ou Espaço para iniciar
        </span>
      </footer>
    </div>
  );
};
