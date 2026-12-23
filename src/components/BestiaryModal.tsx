import React, { useMemo, useState } from 'react';
import { getBiomeById } from '../game/data/biomes';
import { CREATURES } from '../game/data/creatures';
import { CreatureCategory, CreatureDefinition, SaveData } from '../game/types';
import { CreaturePreviewCanvas } from './SpriteCanvas';

interface BestiaryModalProps {
  save: SaveData;
  onClose: () => void;
}

const CAT_LABELS: Record<CreatureCategory | 'all', string> = {
  all: 'Todas (200)',
  small: 'Pequenas (50)',
  medium: 'Médias (50)',
  large: 'Grandes (50)',
  flying: 'Voadoras (50)',
};

const AI_LABELS: Record<string, string> = {
  swarmer: 'Enxame Direto',
  flanker: 'Flanqueador Lateral',
  charger: 'Investida Telegrafada',
  ranged: 'Atirador à Distância',
  bomber: 'Impacto Explosivo',
  summoner: 'Invocador de Criaturas',
  swooper: 'Mergulho Aéreo',
  juggernaut: 'Colosso Sísmico',
  toxic_spitter: 'Cuspidor Corrosivo',
  stalker: 'Perseguidor Veloz',
};

export const BestiaryModal: React.FC<BestiaryModalProps> = ({ save, onClose }) => {
  const [category, setCategory] = useState<CreatureCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number>(51); // Start on Skinwalker Clássico

  const discoveredSet = useMemo(() => new Set(save.discoveredCreatureIds), [save.discoveredCreatureIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CREATURES.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.code.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, query]);

  const selected: CreatureDefinition =
    CREATURES.find((c) => c.id === selectedId) ?? filtered[0] ?? CREATURES[0];
  const habitat = getBiomeById(selected.biomeAffinity);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Coleção de 200 Criaturas"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/88 p-3 sm:p-6"
    >
      <div className="w-full max-w-[1180px] h-[90vh] max-h-[780px] steampunk-plate flex flex-col overflow-hidden">
        <header className="px-6 py-4 border-b border-[#6e4e35]/45 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f7eee4]">
              COLEÇÃO DE CRIATURAS · 200 ESPÉCIES ORIGINAIS
            </h2>
            <p className="text-xs text-[#b5a79a] mt-0.5 font-mono-num">
              Registradas em combate: {save.discoveredCreatureIds.length}/200 · 20 Famílias Anatômicas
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

        {/* Filter Bar */}
        <div className="px-5 py-3 border-b border-[#523d32]/45 bg-[#120e13] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'small', 'medium', 'large', 'flying'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  category === cat
                    ? 'bg-[#8f1c1c] text-white border-[#ef4444]'
                    : 'bg-[#19141a] text-[#bdb0a4] border-[#4d3b31] hover:text-white'
                }`}
              >
                {CAT_LABELS[cat]}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar criatura ou código (ex: Skinwalker, CR-051)..."
            aria-label="Buscar criatura"
            className="w-full sm:w-72 h-9 px-3 text-xs bg-[#0d0a0e] text-[#f0e6db] border border-[#6e4e35]/60 focus:outline-none focus:border-[#dc2626]"
          />
        </div>

        {/* Main Split: Grid + Inspector */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          <div className="flex-1 p-4 overflow-y-auto custom-scroll grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 content-start">
            {filtered.map((cr) => {
              const isSelected = cr.id === selected.id;
              const seen = discoveredSet.has(cr.id);
              return (
                <button
                  key={cr.id}
                  type="button"
                  onClick={() => setSelectedId(cr.id)}
                  className={`p-2 flex flex-col items-center text-center border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#2a1b1f] border-[#f59e0b]'
                      : 'bg-[#141015] border-[#44342d]/55 hover:border-[#b47c3e]'
                  }`}
                >
                  <CreaturePreviewCanvas
                    creature={cr}
                    width={62}
                    height={62}
                    anim={isSelected ? 'attack' : 'idle'}
                    animate={isSelected}
                  />
                  <span className="text-[11px] font-bold text-[#efe5da] mt-1 leading-tight line-clamp-2">
                    {cr.name}
                  </span>
                  <span className="font-mono-num text-[9px] text-[#9e9085] mt-0.5">
                    {cr.code} · {seen ? 'Visto' : 'Catalogado'}
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="col-span-full py-12 text-center text-sm text-[#9e9085]">
                Nenhuma criatura encontrada para &ldquo;{query}&rdquo;.
              </div>
            )}
          </div>

          {/* Right Creature Inspector */}
          <aside className="w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l border-[#6e4e35]/45 bg-[#120e13] p-5 overflow-y-auto shrink-0">
            <div className="bg-[#0a080c] border border-[#5c4232]/60 py-4 flex items-center justify-center">
              <CreaturePreviewCanvas creature={selected} width={144} height={144} anim="walk" animate={true} />
            </div>

            <p className="text-xs font-mono-num text-[#d49b57] mt-4">
              {selected.code} · {CAT_LABELS[selected.category].split(' ')[0]}
            </p>
            <h3 className="font-display text-xl font-bold text-[#fff4e8] mt-0.5">
              {selected.name}
            </h3>
            <p className="text-xs text-[#c2b5a8] mt-2 leading-relaxed">
              {selected.description}
            </p>

            <div className="mt-4 pt-3 border-t border-[#4f3b30]/50 grid grid-cols-2 gap-2 text-xs font-mono-num">
              <div className="text-[#b8aba0]">
                Vida Base: <span className="text-[#f7eee4]">{selected.hp}</span>
              </div>
              <div className="text-[#b8aba0]">
                Dano Base: <span className="text-[#f7eee4]">{selected.damage}</span>
              </div>
              <div className="text-[#b8aba0]">
                Velocidade: <span className="text-[#f7eee4]">{selected.speed}</span>
              </div>
              <div className="text-[#b8aba0]">
                XP Drop: <span className="text-[#f87171]">{selected.xpValue}</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#4f3b30]/50 space-y-1.5 text-xs text-[#c4b7aa]">
              <p>
                <span className="text-[#d49b57] font-semibold">IA:</span> {AI_LABELS[selected.ai] ?? selected.ai}
              </p>
              <p>
                <span className="text-[#d49b57] font-semibold">Habitat:</span> {habitat.name}
              </p>
              <p>
                <span className="text-[#d49b57] font-semibold">Anatomia:</span>{' '}
                {[
                  `${selected.traits.limbs} membros`,
                  selected.traits.hasWings ? 'asas' : null,
                  selected.traits.hasHorns ? 'chifres' : null,
                  selected.traits.hasSpines ? 'espinhos' : null,
                  selected.traits.hasTentacles ? 'tentáculos' : null,
                  selected.traits.armored ? 'carapaça blindada' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
