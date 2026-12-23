import React, { useMemo, useState } from 'react';
import { WEAPONS } from '../../game/data/weapons';
import { WeaponDefinition } from '../../game/types';
import { WeaponPreviewCanvas } from '../SpriteCanvas';

interface ArsenalModalProps {
  startingWeaponId?: string;
  onSelectStartingWeapon?: (weaponId: string) => void;
  onClose: () => void;
}

const RARITY_COLOR: Record<string, string> = {
  COMUM: '#a8a29e',
  RARO: '#38bdf8',
  ÉPICO: '#c084fc',
  LENDÁRIO: '#f59e0b',
};

type WeaponFilter = 'all' | 'organic' | 'laser' | 'heavy' | 'classic';

function classifyWeapon(w: WeaponDefinition): Exclude<WeaponFilter, 'all'> {
  if (
    w.mechanic === 'organic_minigun' ||
    w.mechanic === 'heart_cannon' ||
    w.mechanic === 'bone_launcher' ||
    w.mechanic === 'blood_pistol' ||
    w.mechanic === 'acid' ||
    w.mechanic === 'apocalypse'
  ) {
    return 'organic';
  }
  if (
    w.mechanic === 'laser_prism' ||
    w.mechanic === 'laser_orbital' ||
    w.mechanic === 'celestial_annihilator' ||
    w.mechanic === 'plasma' ||
    w.mechanic === 'electric' ||
    w.mechanic === 'dimensional' ||
    w.mechanic === 'gravity'
  ) {
    return 'laser';
  }
  if (
    w.mechanic === 'saw_launcher' ||
    w.mechanic === 'pressure_cannon' ||
    w.mechanic === 'fire_cannon' ||
    w.mechanic === 'frag' ||
    w.mechanic === 'mine' ||
    w.mechanic === 'minigun'
  ) {
    return 'heavy';
  }
  return 'classic';
}

function computePowerScore(w: WeaponDefinition): number {
  const dps = w.baseDamage * w.fireRate * Math.max(1, w.projectileCount * 0.65);
  const utility = w.pierce * 14 + w.areaRadius * 0.45 + w.critChance * 95 + w.lifesteal * 400;
  return Math.round(dps + utility);
}

export const ArsenalModal: React.FC<ArsenalModalProps> = ({
  startingWeaponId,
  onSelectStartingWeapon,
  onClose,
}) => {
  const [filter, setFilter] = useState<WeaponFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(startingWeaponId || WEAPONS[0].id);
  const [inspectLevel, setInspectLevel] = useState<number>(1);

  const filteredWeapons = useMemo(() => {
    const list =
      filter === 'all' ? WEAPONS : WEAPONS.filter((w) => classifyWeapon(w) === filter);
    return [...list].sort((a, b) => computePowerScore(b) - computePowerScore(a));
  }, [filter]);

  const maxPower = useMemo(
    () => Math.max(...WEAPONS.map((w) => computePowerScore(w)), 1),
    []
  );

  const weapon: WeaponDefinition =
    WEAPONS.find((w) => w.id === selectedId) ?? filteredWeapons[0] ?? WEAPONS[0];
  const evo = weapon.evolutions[inspectLevel - 1] ?? weapon.evolutions[0];
  const powerScore = computePowerScore(weapon);
  const powerPct = Math.max(14, Math.min(100, Math.round((powerScore / maxPower) * 100)));
  const isEquippedStarter = startingWeaponId === weapon.id;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Catálogo de ${WEAPONS.length} Armas`}
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/88 p-3 sm:p-6"
    >
      <div className="w-full max-w-[1200px] h-[90vh] max-h-[780px] steampunk-plate flex flex-col overflow-hidden">
        <header className="px-6 py-4 border-b border-[#6e4e35]/45 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f7eee4]">
              CATÁLOGO DE ARMAS · {WEAPONS.length} ARMAS EVOLUTIVAS
            </h2>
            <p className="text-xs text-[#b5a79a] mt-0.5">
              Ordenadas por poder de fogo — da escopeta clássica até os feixes laser e o Canhão Apocalíptico
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-[#120e13] border border-[#5c4232]/55 p-1">
              {(
                [
                  ['all', 'Todas'],
                  ['organic', 'Orgânicas'],
                  ['laser', 'Laser / Celestial'],
                  ['heavy', 'Pesadas / Serras'],
                  ['classic', 'Clássicas'],
                ] as Array<[WeaponFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-2.5 py-1 text-[11px] font-bold tracking-wide cursor-pointer whitespace-nowrap transition-colors ${
                    filter === key
                      ? 'bg-[#8f1119] text-[#fff4e8]'
                      : 'text-[#b5a79a] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold tracking-wider text-[#e8dfd5] bg-[#22191e] hover:bg-[#3a1d22] border border-[#8c5d36]/55 cursor-pointer whitespace-nowrap"
            >
              FECHAR
            </button>
          </div>
        </header>

        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Weapon Catalog Grid */}
          <div className="flex-1 p-4 sm:p-5 overflow-y-auto custom-scroll grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 content-start">
            {filteredWeapons.map((w) => {
              const active = w.id === weapon.id;
              const starter = startingWeaponId === w.id;
              const score = computePowerScore(w);
              const barPct = Math.max(12, Math.min(100, Math.round((score / maxPower) * 100)));
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(w.id);
                    setInspectLevel(1);
                  }}
                  className={`p-3 flex flex-col items-center text-center border transition-colors cursor-pointer relative ${
                    active
                      ? 'bg-[#2a1b1f] border-[#f59e0b]'
                      : 'bg-[#141015] border-[#4d3b31]/55 hover:border-[#b47c3e]'
                  }`}
                >
                  {starter && (
                    <span className="absolute top-1.5 right-1.5 text-[9px] font-bold tracking-wider text-[#fde047]">
                      INICIAL
                    </span>
                  )}
                  <WeaponPreviewCanvas weapon={w} level={active ? inspectLevel : 1} width={104} height={48} />
                  <span className="text-[11px] font-bold text-[#f0e6db] mt-2 leading-tight">
                    {w.name}
                  </span>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider">
                    <span style={{ color: RARITY_COLOR[w.rarity] }}>{w.rarity}</span>
                    <span aria-hidden="true" className="text-[#6f5d52]">·</span>
                    <span className="font-mono-num text-[#d49b57]">{score} PWR</span>
                  </div>
                  <div className="w-full h-1 bg-[#0a080c] mt-1.5 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: RARITY_COLOR[w.rarity],
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Evolution Inspector */}
          <aside className="w-full lg:w-[375px] border-t lg:border-t-0 lg:border-l border-[#6e4e35]/45 bg-[#120e13] p-5 overflow-y-auto custom-scroll shrink-0">
            <div className="bg-[#0a080c] border border-[#5c4232]/60 py-5 flex flex-col items-center">
              <WeaponPreviewCanvas weapon={weapon} level={inspectLevel} width={230} height={100} />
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

            <div className="mt-4 flex items-center justify-between gap-2">
              <p className="text-xs font-bold tracking-wider" style={{ color: RARITY_COLOR[weapon.rarity] }}>
                {weapon.rarity} · Estágio {inspectLevel}/5
              </p>
              <span className="font-mono-num text-xs font-bold text-[#f59e0b]">
                PODER {powerScore}
              </span>
            </div>

            <h3 className="font-display text-lg font-bold text-[#fff4e8] mt-0.5">
              {evo.title}
            </h3>
            <p className="text-xs text-[#c2b5a8] mt-1.5 leading-relaxed">
              {inspectLevel === 1 ? weapon.description : evo.description}
            </p>

            {/* Power Meter */}
            <div className="mt-3">
              <div className="h-1.5 bg-[#09070a] border border-[#4d3b31]/55 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#b91c1c] via-[#f59e0b] to-[#fde047]"
                  style={{ width: `${powerPct}%` }}
                />
              </div>
            </div>

            {/* Equip as Starting Weapon button */}
            {onSelectStartingWeapon && (
              <button
                type="button"
                onClick={() => onSelectStartingWeapon(weapon.id)}
                className={`mt-4 w-full py-2.5 text-xs font-display font-bold tracking-[0.16em] border cursor-pointer transition-colors ${
                  isEquippedStarter
                    ? 'bg-[#1e3a24] border-[#4ade80]/70 text-[#dcfce7]'
                    : 'bg-[#8f1119] hover:bg-[#b91c1c] border-[#f87171]/60 text-[#fff4e8]'
                }`}
              >
                {isEquippedStarter ? 'EQUIPADA COMO ARMA INICIAL' : 'EQUIPAR COMO ARMA INICIAL'}
              </button>
            )}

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
                Roubo Vida: <span className="text-[#f7eee4]">{Math.round(weapon.lifesteal * 100)}%</span>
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
