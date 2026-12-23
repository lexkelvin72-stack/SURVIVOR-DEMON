import { BIOMES } from './data/biomes';
import { CREATURES } from './data/creatures';
import { getDifficultyById } from './data/difficulties';
import { META_UPGRADES, POWERS } from './data/powers';
import { getSuitById, SUITS } from './data/suits';
import { getWeaponById, WEAPONS } from './data/weapons';
import {
  BiomeId,
  ChestRewardChoice,
  CreatureCategory,
  CreatureDefinition,
  CreatureRarityTier,
  DifficultyId,
  EquippedPowerState,
  EquippedWeaponState,
  LevelUpChoice,
  MetaUpgradeDefinition,
  PowerId,
  SaveData,
} from './types';

export const TOTAL_WAVES = 10;
export const WAVE_DURATION_SEC = 48;

export function xpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(55 + (safeLevel - 1) * 42 + Math.pow(safeLevel - 1, 1.55) * 18);
}

export interface DamageCalcInput {
  baseDamage: number;
  damageMultiplier: number;
  critChance: number;
  critRoll: number; // 0..1
  targetResistance: number; // 0..0.75
  targetArmor?: number;
}

export interface DamageCalcResult {
  amount: number;
  isCrit: boolean;
}

export function calculateDamage(input: DamageCalcInput): DamageCalcResult {
  const isCrit = input.critRoll < Math.min(0.85, Math.max(0, input.critChance));
  const critMult = isCrit ? 1.85 : 1.0;
  const raw = input.baseDamage * input.damageMultiplier * critMult;
  const clampedResist = Math.min(0.7, Math.max(0, input.targetResistance));
  const afterResist = raw * (1 - clampedResist) - (input.targetArmor ?? 0) * 0.6;
  return {
    amount: Math.max(1, Math.round(afterResist)),
    isCrit,
  };
}

export function calculatePlayerDamageTaken(rawEnemyDamage: number, playerArmor: number): number {
  const reduction = playerArmor / (playerArmor + 24);
  const reduced = rawEnemyDamage * (1 - Math.min(0.72, Math.max(0, reduction)));
  return Math.max(1, Math.round(reduced));
}

export interface WaveComposition {
  wave: number;
  targetEnemyCap: number;
  spawnIntervalSec: number;
  allowFlying: boolean;
  flyingShare: number;
  largeShare: number;
  mediumShare: number;
  hasBoss: boolean;
  hpScale: number;
  damageScale: number;
  speedScale: number;
}

export function computeWaveComposition(
  wave: number,
  difficultyId: DifficultyId
): WaveComposition {
  const diff = getDifficultyById(difficultyId);
  const w = Math.max(1, Math.min(TOTAL_WAVES, wave));
  const baseCap = 20 + w * 14;
  const targetEnemyCap = Math.min(260, Math.round(baseCap * diff.enemyCountMult));
  const spawnIntervalSec = Math.max(0.11, (0.95 - w * 0.065) / Math.sqrt(diff.enemyCountMult));
  const allowFlying = w >= 2;
  const flyingShare = w < 2 ? 0 : Math.min(0.32, 0.1 + (w - 2) * 0.032);
  const largeShare = w < 3 ? 0.04 : Math.min(0.24, 0.06 + (w - 2) * 0.025);
  const mediumShare = Math.min(0.45, 0.18 + w * 0.03);
  const hasBoss = w === TOTAL_WAVES || (w >= 3 && w % diff.bossFrequency === 0);

  return {
    wave: w,
    targetEnemyCap,
    spawnIntervalSec,
    allowFlying,
    flyingShare,
    largeShare,
    mediumShare,
    hasBoss,
    hpScale: (1 + (w - 1) * 0.28) * diff.hpMult,
    damageScale: (1 + (w - 1) * 0.15) * diff.damageMult,
    speedScale: (1 + (w - 1) * 0.035) * diff.speedMult,
  };
}

export function pickCreatureForWave(
  biomeId: BiomeId,
  wave: number,
  category: CreatureCategory,
  rng: () => number
): CreatureDefinition {
  const biome = BIOMES.find((b) => b.id === biomeId) ?? BIOMES[0];
  const pool = CREATURES.filter((c) => c.category === category);
  const native = pool.filter(
    (c) => c.biomeAffinity === biomeId || biome.nativeFamilies.includes(c.family)
  );
  const activePool = native.length > 0 && rng() < 0.72 ? native : pool;
  // Bias toward tougher variants as waves climb
  const idx = Math.min(
    activePool.length - 1,
    Math.floor(rng() * activePool.length * Math.min(1, 0.5 + wave * 0.06))
  );
  return activePool[idx] ?? pool[0] ?? CREATURES[0];
}

export function getWeaponEffectiveStats(weaponId: string, level: number) {
  const def = getWeaponById(weaponId);
  const clamped = Math.max(1, Math.min(def.evolutions.length, level));
  const evo = def.evolutions[clamped - 1];
  return {
    def,
    evo,
    damage: Math.round(def.baseDamage * evo.damageMult),
    fireRate: def.fireRate * evo.fireRateMult,
    projectileCount: def.projectileCount + evo.projectileDelta,
    pierce: def.pierce + evo.pierceDelta,
    areaRadius: Math.round(def.areaRadius * evo.areaMult),
    reloadTime: Math.max(0.35, def.reloadTime / (1 + (clamped - 1) * 0.08)),
    isMaxEvolution: clamped >= def.evolutions.length,
  };
}

export function getMetaUpgradeCost(upgrade: MetaUpgradeDefinition, currentRank: number): number {
  return upgrade.baseCost + currentRank * upgrade.costStep;
}

export function computePlayerBaseStats(save: SaveData) {
  const suit = getSuitById(save.selectedSuitId);
  const r = save.metaRanks;
  return {
    maxHp: Math.round(140 + suit.stats.maxHpBonus + (r.maxHp ?? 0) * 20),
    moveSpeed: Math.round(215 * suit.stats.moveSpeedMult * (1 + (r.moveSpeed ?? 0) * 0.05)),
    damageMult: suit.stats.damageMult * (1 + (r.damage ?? 0) * 0.08),
    armor: suit.stats.armorBonus + (r.armor ?? 0) * 2,
    critChance: 0.08 + suit.stats.critBonus + (r.critChance ?? 0) * 0.04,
    reloadMult: suit.stats.reloadMult * (1 + (r.reloadSpeed ?? 0) * 0.07),
    pickupRadius: Math.round(92 * (1 + (r.magnet ?? 0) * 0.22)),
    soulMult: 1 + (r.soulGreed ?? 0) * 0.15,
  };
}

const STAT_CHOICES: Array<{
  statKey: NonNullable<LevelUpChoice['statKey']>;
  title: string;
  description: string;
}> = [
  { statKey: 'damage', title: 'Munição Pesada', description: '+16% de dano em todas as armas e poderes.' },
  { statKey: 'fireRate', title: 'Câmara Acelerada', description: '+15% de velocidade de disparo.' },
  { statKey: 'reload', title: 'Recarga Pneumática', description: '+22% de velocidade de recarregamento.' },
  { statKey: 'projectiles', title: 'Cartucho Múltiplo', description: '+1 projétil adicional por disparo.' },
  { statKey: 'pierce', title: 'Pontas Perfurantes', description: '+1 perfuração para todos os projéteis.' },
  { statKey: 'range', title: 'Cano Estriado', description: '+18% de alcance de disparo.' },
  { statKey: 'area', title: 'Carga Explosiva', description: '+20% na área de explosões e poderes.' },
  { statKey: 'crit', title: 'Lente Demoníaca', description: '+10% de chance de acerto crítico.' },
  { statKey: 'lifesteal', title: 'Sifão de Sangue', description: '+3% de roubo de vida ao eliminar monstros.' },
  { statKey: 'armor', title: 'Blindagem Rebitada', description: '+4 de armadura e +25 de vida máxima.' },
  { statKey: 'speed', title: 'Servos de Pressão', description: '+12% de velocidade de movimento.' },
];

export function generateLevelUpChoices(
  weapons: EquippedWeaponState[],
  powers: EquippedPowerState[],
  rng: () => number,
  count = 3
): LevelUpChoice[] {
  const candidates: LevelUpChoice[] = [];

  // 1. Existing weapon evolutions
  for (const eq of weapons) {
    const def = getWeaponById(eq.weaponId);
    if (eq.level < def.evolutions.length) {
      const nextStage = def.evolutions[eq.level];
      candidates.push({
        id: `wup_${eq.weaponId}_${eq.level + 1}`,
        kind: 'weapon_upgrade',
        title: `Evoluir: ${nextStage.title}`,
        subtitle: `${def.name} · Nível ${eq.level + 1}/5`,
        description: nextStage.description,
        rarity: eq.level + 1 === 5 ? 'LENDÁRIO' : def.rarity,
        weaponId: eq.weaponId,
        nextLevel: eq.level + 1,
      });
    }
  }

  // 2. New weapons if under 5 slots
  if (weapons.length < 5) {
    const ownedIds = new Set(weapons.map((w) => w.weaponId));
    const unowned = WEAPONS.filter((w) => !ownedIds.has(w.id));
    for (const w of unowned) {
      candidates.push({
        id: `wnew_${w.id}`,
        kind: 'weapon_new',
        title: `Nova Arma: ${w.name}`,
        subtitle: `Arsenal · ${w.rarity}`,
        description: w.description,
        rarity: w.rarity,
        weaponId: w.id,
        nextLevel: 1,
      });
    }
  }

  // 3. Existing power upgrades
  for (const p of powers) {
    const def = POWERS.find((x) => x.id === p.powerId);
    if (def && p.level < def.maxLevel) {
      candidates.push({
        id: `pup_${p.powerId}_${p.level + 1}`,
        kind: 'power_upgrade',
        title: `Poder: ${def.name} Nv.${p.level + 1}`,
        subtitle: `${def.shortRole} · +28% Poder / -10% Recarga`,
        description: def.description,
        rarity: 'ÉPICO',
        powerId: p.powerId,
        nextLevel: p.level + 1,
      });
    }
  }

  // 4. New powers if under 4 slots
  if (powers.length < 4) {
    const ownedPowers = new Set(powers.map((p) => p.powerId));
    for (const p of POWERS) {
      if (!ownedPowers.has(p.id)) {
        candidates.push({
          id: `pnew_${p.id}`,
          kind: 'power_new',
          title: `Desbloquear: ${p.name}`,
          subtitle: `Companheiro / Poder · ${p.shortRole}`,
          description: p.description,
          rarity: 'RARO',
          powerId: p.id,
          nextLevel: 1,
        });
      }
    }
  }

  // 5. Stat upgrades
  for (const s of STAT_CHOICES) {
    candidates.push({
      id: `stat_${s.statKey}`,
      kind: 'stat',
      title: s.title,
      subtitle: 'Melhoria de Atributo',
      description: s.description,
      rarity: 'COMUM',
      statKey: s.statKey,
    });
  }

  // Shuffle deterministically using rng and pick unique categories for fun variety
  const shuffled = [...candidates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const picked: LevelUpChoice[] = [];
  const usedIds = new Set<string>();

  // Guarantee at least 1 weapon/power choice when available
  const preferred = shuffled.find((c) => c.kind !== 'stat');
  if (preferred) {
    picked.push(preferred);
    usedIds.add(preferred.id);
  }

  for (const c of shuffled) {
    if (picked.length >= count) break;
    if (!usedIds.has(c.id)) {
      picked.push(c);
      usedIds.add(c.id);
    }
  }

  return picked;
}

export function canUnlockSuit(save: SaveData, suitId: string): boolean {
  if (save.unlockedSuitIds.includes(suitId)) return false;
  const suit = SUITS.find((s) => s.id === suitId);
  if (!suit) return false;
  return save.souls >= suit.costSouls;
}

export function getNextPowerSlotKey(powers: EquippedPowerState[]): 'Q' | 'E' | 'R' | 'T' {
  const keys: Array<'Q' | 'E' | 'R' | 'T'> = ['Q', 'E', 'R', 'T'];
  const used = new Set(powers.map((p) => p.activeSlotKey));
  return keys.find((k) => !used.has(k)) ?? 'T';
}

export function formatTimeMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function validateCatalogIntegrity() {
  return {
    creatureCount: CREATURES.length,
    weaponCount: WEAPONS.length,
    suitCount: SUITS.length,
    powerCount: POWERS.length,
    biomeCount: BIOMES.length,
    metaUpgradeCount: META_UPGRADES.length,
  };
}

export function getPowerCooldown(powerId: PowerId, level: number): number {
  const def = POWERS.find((p) => p.id === powerId) ?? POWERS[0];
  return Math.max(0.45, def.cooldown * Math.pow(0.9, Math.max(0, level - 1)));
}

export const MIN_CAMERA_ZOOM = 0.7;
export const MAX_CAMERA_ZOOM = 1.45;

export function clampCameraZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.round(Math.max(MIN_CAMERA_ZOOM, Math.min(MAX_CAMERA_ZOOM, zoom)) * 100) / 100;
}

export function generateChestRewards(
  weapons: EquippedWeaponState[],
  powers: EquippedPowerState[],
  tier: 'demonic' | 'legendary',
  rng: () => number
): ChestRewardChoice[] {
  const isLeg = tier === 'legendary';
  const choices: ChestRewardChoice[] = [];

  // 1. Weapon evolution or new legendary weapon unlock
  const upgradableWeapons = weapons.filter((w) => {
    const def = getWeaponById(w.weaponId);
    return w.level < def.evolutions.length;
  });

  if (upgradableWeapons.length > 0) {
    const pick = upgradableWeapons[Math.floor(rng() * upgradableWeapons.length)];
    const def = getWeaponById(pick.weaponId);
    const nextStage = def.evolutions[pick.level];
    choices.push({
      id: `chest_wevo_${pick.weaponId}_${pick.level + 1}`,
      kind: 'weapon_evolve',
      title: `Forja Imediata: ${nextStage.title}`,
      subtitle: `${def.name} · Nv.${pick.level + 1}/5`,
      description: `${nextStage.description} Recarrega o pente na hora.`,
      rarity: isLeg || pick.level + 1 >= 5 ? 'LENDÁRIO' : 'ÉPICO',
      weaponId: pick.weaponId,
    });
  } else if (weapons.length < 5) {
    const owned = new Set(weapons.map((w) => w.weaponId));
    const pool = WEAPONS.filter((w) => !owned.has(w.id));
    if (pool.length > 0) {
      const w = pool[Math.floor(rng() * pool.length)];
      choices.push({
        id: `chest_wnew_${w.id}`,
        kind: 'weapon_evolve',
        title: `Relíquia: ${w.name}`,
        subtitle: `Nova Arma · ${w.rarity}`,
        description: w.description,
        rarity: isLeg ? 'LENDÁRIO' : w.rarity,
        weaponId: w.id,
      });
    }
  }

  // 2. Power unlock or power upgrade
  const upgradablePowers = powers.filter((p) => {
    const def = POWERS.find((x) => x.id === p.powerId);
    return def && p.level < def.maxLevel;
  });
  const ownedPowerIds = new Set(powers.map((p) => p.powerId));
  const lockedPowers = POWERS.filter((p) => !ownedPowerIds.has(p.id));

  if (powers.length < 4 && lockedPowers.length > 0 && (upgradablePowers.length === 0 || rng() < 0.55)) {
    const p = lockedPowers[Math.floor(rng() * lockedPowers.length)];
    choices.push({
      id: `chest_pnew_${p.id}`,
      kind: 'power_boost',
      title: `Selo Arcano: ${p.name}`,
      subtitle: `Novo Poder · ${p.shortRole}`,
      description: p.description,
      rarity: isLeg ? 'LENDÁRIO' : 'ÉPICO',
      powerId: p.id,
    });
  } else if (upgradablePowers.length > 0) {
    const p = upgradablePowers[Math.floor(rng() * upgradablePowers.length)];
    const def = POWERS.find((x) => x.id === p.powerId)!;
    choices.push({
      id: `chest_pup_${p.powerId}_${p.level + 1}`,
      kind: 'power_boost',
      title: `Sobrecarga: ${def.name} Nv.${p.level + 1}`,
      subtitle: `${def.shortRole} · Cooldown Zerado`,
      description: '+28% de poder e recarga imediata do selo.',
      rarity: isLeg ? 'LENDÁRIO' : 'ÉPICO',
      powerId: p.powerId,
    });
  }

  // 3. Souls & Vitality Elixir
  const soulsAmount = isLeg ? 120 : 65;
  const healPct = isLeg ? 0.65 : 0.4;
  choices.push({
    id: `chest_souls_${tier}`,
    kind: 'souls_heal',
    title: isLeg ? 'Cálice do Abismo' : 'Relicário de Almas',
    subtitle: `+${soulsAmount} Almas · +${Math.round(healPct * 100)}% Vida`,
    description: 'Restaura integridade da armadura, concede escudo temporário e almas demoníacas.',
    rarity: isLeg ? 'LENDÁRIO' : 'RARO',
    soulsAmount,
    healPct,
  });

  // 4. Fill to exactly 3 distinct choices with XP Magnet Surge
  if (choices.length < 3) {
    const xpAmount = isLeg ? 190 : 110;
    choices.push({
      id: `chest_magnet_${tier}`,
      kind: 'magnet_xp',
      title: 'Vórtice de Essência',
      subtitle: `+${xpAmount} XP · Ímã Total do Mapa`,
      description: 'Atrai instantaneamente todos os orbes de XP espalhados e concede explosão de experiência.',
      rarity: isLeg ? 'ÉPICO' : 'RARO',
      xpAmount,
    });
  }

  return choices.slice(0, 3);
}

/**
 * Pure laser beam count progression for auto-tracking multi-laser weapons:
 * scales cleanly as the player evolves the laser weapon from Lv.1 to Lv.5.
 */
export function getLaserBeamCount(weaponId: string, level: number): number {
  const lv = Math.max(1, Math.min(5, Math.floor(level)));
  if (weaponId === 'feixe_prisma_infernal') {
    const table = [2, 3, 4, 5, 7];
    return table[lv - 1];
  }
  if (weaponId === 'raio_orbital_abissal') {
    const table = [1, 2, 3, 5, 6];
    return table[lv - 1];
  }
  return 1;
}

/**
 * Computes cinematic screen grayscale desaturation (0..0.92) as the hunter approaches death.
 * Full color above 45% HP; progressively drains color below 45% HP.
 */
export function computeLowHpDesaturation(hp: number, maxHp: number): number {
  if (maxHp <= 0) return 0;
  const pct = Math.max(0, Math.min(1, hp / maxHp));
  if (pct >= 0.45) return 0;
  const t = (0.45 - pct) / 0.45;
  return Math.round(Math.min(0.92, t * 0.92) * 1000) / 1000;
}

export interface ThreatEnemySample {
  x: number;
  y: number;
  alive: boolean;
  isBoss: boolean;
  isFlying?: boolean;
}

export interface ThreatIndicator {
  /** Clamped screen-space X coordinate along the viewport perimeter */
  x: number;
  /** Clamped screen-space Y coordinate along the viewport perimeter */
  y: number;
  /** Direction angle (radians) from screen center pointing toward incoming threat */
  angle: number;
  /** Number of off-screen enemies clustered in this directional sector */
  count: number;
  /** True if at least one boss is approaching from this direction */
  hasBoss: boolean;
  /** True if flying creatures are included in this sector */
  hasFlying: boolean;
  /** 0..1 proximity urgency (1 = just outside screen edge, 0 = far away) */
  urgency: number;
  /** Shortest world distance from camera center in this sector */
  minDist: number;
}

/**
 * Pure directional threat radar: clusters off-screen alive creatures into angular sectors
 * and computes clamped viewport-edge indicator positions & angles so the player always sees
 * where incoming hordes and bosses are approaching from.
 */
export function computeThreatIndicators(
  enemies: ThreatEnemySample[],
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  camZoom = 1,
  edgeMargin = 34
): ThreatIndicator[] {
  if (viewW <= 0 || viewH <= 0) return [];
  const zoom = Math.max(0.5, camZoom);
  const halfWorldW = viewW / (2 * zoom);
  const halfWorldH = viewH / (2 * zoom);
  const SECTORS = 16;

  interface Bucket {
    sumDx: number;
    sumDy: number;
    count: number;
    hasBoss: boolean;
    hasFlying: boolean;
    minDist: number;
  }

  const buckets = new Map<number, Bucket>();

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const dx = e.x - camX;
    const dy = e.y - camY;

    // Skip enemies already clearly visible inside the viewport
    if (Math.abs(dx) <= halfWorldW - 14 && Math.abs(dy) <= halfWorldH - 14) {
      continue;
    }

    const dist = Math.hypot(dx, dy);
    if (dist < 1 || dist > 1650) continue;

    const ang = Math.atan2(dy, dx);
    const norm = ((ang + Math.PI) / (Math.PI * 2) + 0.5 / SECTORS) % 1;
    const sector = Math.floor(norm * SECTORS) % SECTORS;

    let b = buckets.get(sector);
    if (!b) {
      b = { sumDx: 0, sumDy: 0, count: 0, hasBoss: false, hasFlying: false, minDist: dist };
      buckets.set(sector, b);
    }
    const weight = e.isBoss ? 5 : 1;
    b.sumDx += (dx / dist) * weight;
    b.sumDy += (dy / dist) * weight;
    b.count += 1;
    if (e.isBoss) b.hasBoss = true;
    if (e.isFlying) b.hasFlying = true;
    if (dist < b.minDist) b.minDist = dist;
  }

  const halfEdgeX = Math.max(20, viewW / 2 - edgeMargin);
  const halfEdgeY = Math.max(20, viewH / 2 - edgeMargin);
  const maxTrackDist = Math.hypot(halfWorldW, halfWorldH) + 520;
  const minTrackDist = Math.min(halfWorldW, halfWorldH);

  const results: ThreatIndicator[] = [];
  for (const b of buckets.values()) {
    const angle = Math.atan2(b.sumDy, b.sumDx);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const tx = Math.abs(cos) > 1e-4 ? halfEdgeX / Math.abs(cos) : Infinity;
    const ty = Math.abs(sin) > 1e-4 ? halfEdgeY / Math.abs(sin) : Infinity;
    const t = Math.min(tx, ty);
    const x = Math.round(viewW / 2 + cos * t);
    const y = Math.round(viewH / 2 + sin * t);
    const urgency = Math.max(
      0.15,
      Math.min(1, 1 - (b.minDist - minTrackDist) / Math.max(120, maxTrackDist - minTrackDist))
    );

    results.push({
      x,
      y,
      angle,
      count: b.count,
      hasBoss: b.hasBoss,
      hasFlying: b.hasFlying,
      urgency: Math.round(urgency * 100) / 100,
      minDist: Math.round(b.minDist),
    });
  }

  // Sort bosses first, then by highest urgency/count; cap to 10 crisp indicators so HUD never clutters
  results.sort((a, b) => {
    if (a.hasBoss !== b.hasBoss) return a.hasBoss ? -1 : 1;
    return b.urgency * 2 + b.count * 0.15 - (a.urgency * 2 + a.count * 0.15);
  });

  return results.slice(0, 10);
}

/**
 * Pure ecological biome rule: returns true ONLY for biomes with actual soil, mud,
 * or organic earth where trees can grow. Non-soil terrains (riveted Steampunk iron decking,
 * paved gothic stone flagstones, volcanic basalt lava, and void slate) NEVER spawn trees!
 */
export function biomeAllowsTrees(biomeId: BiomeId): boolean {
  return (
    biomeId === 'bio_forest' ||
    biomeId === 'blood_swamp' ||
    biomeId === 'flesh_woods' ||
    biomeId === 'corpse_plains'
  );
}

export type SpawnablePropKind = 'bio_tree' | 'buried_rock' | 'ribcage' | 'torch' | 'ruin_pillar' | 'destructible';

/**
 * Selects an ecologically accurate environment prop kind for a given biome and roll (0..1).
 * Non-soil biomes replace tree slots with Steampunk furnaces/gears, gothic mausoleums,
 * volcanic obsidian spires, streetlamps, and industrial/stone relics.
 */
export function pickPropKindForBiome(biomeId: BiomeId, roll: number): SpawnablePropKind {
  const r = Math.max(0, Math.min(0.9999, roll));

  if (!biomeAllowsTrees(biomeId)) {
    if (biomeId === 'steampunk_ruins') {
      // Riveted iron industrial factory deck: furnaces, steam boilers, gear machinery, iron streetlamps & crates/barrels!
      if (r < 0.36) return 'ruin_pillar'; // Steam furnace towers & iron pillars
      if (r < 0.64) return 'buried_rock'; // Giant rusted gear clusters, steam boilers & barbed barricades
      if (r < 0.78) return 'torch'; // Wrought-iron Steampunk streetlamps
      if (r < 0.86) return 'ribcage'; // Crashed boiler wreckage / iron barricades
      return 'destructible'; // Industrial crates, explosive barrels & chests
    }
    // Gothic stone crypts, volcanic lava fields, and void craters: mausoleums/spires, rocks, braziers/lamps, skulls & chests
    if (r < 0.34) return 'ruin_pillar'; // Gothic crypt mausoleums / volcanic spires / blood obelisks
    if (r < 0.62) return 'buried_rock'; // Basalt spires / crypt stone monuments / jagged boulders
    if (r < 0.76) return 'torch'; // Gothic streetlamps / iron braziers
    if (r < 0.88) return 'ribcage'; // Giant beast skulls & bone piles
    return 'destructible';
  }

  // Corpse plains: ash/mud trenches — sparse dead trees, heavy battlefield barricades & skulls
  if (biomeId === 'corpse_plains') {
    if (r < 0.14) return 'bio_tree';
    if (r < 0.44) return 'buried_rock'; // Barbed wooden barricades & boulders
    if (r < 0.68) return 'ribcage'; // Battlefield skulls & ribcages
    if (r < 0.80) return 'torch';
    if (r < 0.90) return 'ruin_pillar';
    return 'destructible';
  }

  // Soil & organic forest/swamp biomes: lush twisted trees, boulders, torches, skeletons & pillars
  if (r < 0.36) return 'bio_tree';
  if (r < 0.60) return 'buried_rock';
  if (r < 0.72) return 'torch';
  if (r < 0.82) return 'ribcage';
  if (r < 0.90) return 'ruin_pillar';
  return 'destructible';
}

export interface CreatureTierConfig {
  tier: CreatureRarityTier;
  label: string;
  glowColor: string;
  hpMult: number;
  damageMult: number;
  speedMult: number;
  scaleMult: number;
  xpOrbMult: number;
  orbCount: number;
  isDoubleXp: boolean;
}

const CREATURE_TIER_TABLE: Record<CreatureRarityTier, CreatureTierConfig> = {
  normal: {
    tier: 'normal',
    label: 'Comum',
    glowColor: '#f87171',
    hpMult: 1.0,
    damageMult: 1.0,
    speedMult: 1.0,
    scaleMult: 1.0,
    xpOrbMult: 1.0,
    orbCount: 1,
    isDoubleXp: false,
  },
  mystic: {
    tier: 'mystic',
    label: 'Místico',
    glowColor: '#c084fc',
    hpMult: 1.85,
    damageMult: 1.25,
    speedMult: 1.08,
    scaleMult: 1.15,
    xpOrbMult: 2.0,
    orbCount: 2,
    isDoubleXp: true,
  },
  legendary: {
    tier: 'legendary',
    label: 'Lendário',
    glowColor: '#fbbf24',
    hpMult: 2.75,
    damageMult: 1.45,
    speedMult: 1.14,
    scaleMult: 1.28,
    xpOrbMult: 2.0,
    orbCount: 3,
    isDoubleXp: true,
  },
  celestial: {
    tier: 'celestial',
    label: 'Celestial',
    glowColor: '#fef08a',
    hpMult: 3.8,
    damageMult: 1.65,
    speedMult: 1.2,
    scaleMult: 1.38,
    xpOrbMult: 2.5,
    orbCount: 4,
    isDoubleXp: true,
  },
};

export function getCreatureTierConfig(tier: CreatureRarityTier): CreatureTierConfig {
  return CREATURE_TIER_TABLE[tier] ?? CREATURE_TIER_TABLE.normal;
}

export function rollCreatureRarityTier(
  wave: number,
  difficultyId: DifficultyId,
  roll: number
): CreatureRarityTier {
  const diff = getDifficultyById(difficultyId);
  const w = Math.max(1, wave);
  const bonus = Math.min(0.2, (w - 1) * 0.015 + diff.specialChance * 0.2);
  const celestialChance = 0.012 + bonus * 0.14;
  const legendaryChance = 0.045 + bonus * 0.34;
  const mysticChance = 0.11 + bonus * 0.52;
  if (roll < celestialChance) return 'celestial';
  if (roll < celestialChance + legendaryChance) return 'legendary';
  if (roll < celestialChance + legendaryChance + mysticChance) return 'mystic';
  return 'normal';
}

export function getSpinningSawCount(level: number): number {
  const lv = Math.max(1, Math.min(5, Math.floor(level)));
  const table = [2, 3, 4, 6, 8];
  return table[lv - 1];
}

export function getOrbitalSkullCount(level: number): number {
  const lv = Math.max(1, Math.min(5, Math.floor(level)));
  const table = [1, 2, 3, 4, 5];
  return table[lv - 1];
}

export function getBladeSentinelCount(level: number): number {
  const lv = Math.max(1, Math.min(5, Math.floor(level)));
  const table = [1, 1, 2, 2, 3];
  return table[lv - 1];
}



