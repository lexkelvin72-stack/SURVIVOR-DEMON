import {
  BiomeId,
  CreatureAI,
  CreatureCategory,
  CreatureDefinition,
  CreatureFamilyId,
} from '../types';

interface FamilyBlueprint {
  family: CreatureFamilyId;
  category: CreatureCategory;
  baseName: string;
  baseHp: number;
  baseDamage: number;
  baseSpeed: number;
  baseRadius: number;
  baseXp: number;
  defaultAi: CreatureAI;
  defaultBiome: BiomeId;
  baseLimbs: number;
  isFlying: boolean;
  lorePrefix: string;
}

interface VariantBlueprint {
  suffix: string;
  aiOverride?: CreatureAI;
  hpMult: number;
  dmgMult: number;
  spdMult: number;
  scaleMult: number;
  hasWings?: boolean;
  hasHorns?: boolean;
  hasSpines?: boolean;
  hasTentacles?: boolean;
  armored?: boolean;
  extraLimbs?: number;
  biomeOverride?: BiomeId;
  palette: {
    skin: string;
    skinDark: string;
    bone: string;
    accent: string;
    eye: string;
  };
  traitNote: string;
}

const FAMILIES: FamilyBlueprint[] = [
  // PEQUENAS (50)
  {
    family: 'crawler',
    category: 'small',
    baseName: 'Rastejante',
    baseHp: 26,
    baseDamage: 7,
    baseSpeed: 108,
    baseRadius: 12,
    baseXp: 9,
    defaultAi: 'swarmer',
    defaultBiome: 'bio_forest',
    baseLimbs: 4,
    isFlying: false,
    lorePrefix: 'Predador baixo que desliza entre raízes e lama',
  },
  {
    family: 'parasite',
    category: 'small',
    baseName: 'Parasita',
    baseHp: 22,
    baseDamage: 8,
    baseSpeed: 128,
    baseRadius: 11,
    baseXp: 10,
    defaultAi: 'flanker',
    defaultBiome: 'infestation_craters',
    baseLimbs: 6,
    isFlying: false,
    lorePrefix: 'Organismo segmentado ávido por penetrar frestas de armaduras',
  },
  {
    family: 'imp',
    category: 'small',
    baseName: 'Diabrete',
    baseHp: 30,
    baseDamage: 9,
    baseSpeed: 142,
    baseRadius: 12,
    baseXp: 11,
    defaultAi: 'flanker',
    defaultBiome: 'infernal_lava',
    baseLimbs: 2,
    isFlying: false,
    lorePrefix: 'Demônio ágil e esquivo que ataca pelos flancos',
  },
  {
    family: 'ghoul',
    category: 'small',
    baseName: 'Zumbi Deformado',
    baseHp: 36,
    baseDamage: 8,
    baseSpeed: 88,
    baseRadius: 13,
    baseXp: 10,
    defaultAi: 'swarmer',
    defaultBiome: 'demon_graveyard',
    baseLimbs: 2,
    isFlying: false,
    lorePrefix: 'Cadáver retorcido reanimado por miasma demoníaco',
  },
  {
    family: 'swarmling',
    category: 'small',
    baseName: 'Enxameador',
    baseHp: 20,
    baseDamage: 6,
    baseSpeed: 136,
    baseRadius: 10,
    baseXp: 8,
    defaultAi: 'swarmer',
    defaultBiome: 'blood_swamp',
    baseLimbs: 4,
    isFlying: false,
    lorePrefix: 'Criatura frenética que surge em matilhas compactas',
  },

  // MÉDIAS (50)
  {
    family: 'skinwalker',
    category: 'medium',
    baseName: 'Skinwalker',
    baseHp: 74,
    baseDamage: 14,
    baseSpeed: 116,
    baseRadius: 17,
    baseXp: 20,
    defaultAi: 'stalker',
    defaultBiome: 'flesh_woods',
    baseLimbs: 4,
    isFlying: false,
    lorePrefix: 'Metamorfo ossudo e faminto de garras ensanguentadas',
  },
  {
    family: 'hell_soldier',
    category: 'medium',
    baseName: 'Soldado Demoníaco',
    baseHp: 88,
    baseDamage: 16,
    baseSpeed: 98,
    baseRadius: 17,
    baseXp: 22,
    defaultAi: 'charger',
    defaultBiome: 'demon_graveyard',
    baseLimbs: 2,
    isFlying: false,
    lorePrefix: 'Infantaria infernal treinada para quebrar linhas de defesa',
  },
  {
    family: 'mutant',
    category: 'medium',
    baseName: 'Humano Mutante',
    baseHp: 82,
    baseDamage: 15,
    baseSpeed: 92,
    baseRadius: 17,
    baseXp: 21,
    defaultAi: 'bomber',
    defaultBiome: 'steampunk_ruins',
    baseLimbs: 3,
    isFlying: false,
    lorePrefix: 'Sobrevivente contaminado com tumores industriais instáveis',
  },
  {
    family: 'quadruped',
    category: 'medium',
    baseName: 'Fera Quadrúpede',
    baseHp: 70,
    baseDamage: 16,
    baseSpeed: 132,
    baseRadius: 16,
    baseXp: 22,
    defaultAi: 'charger',
    defaultBiome: 'corpse_plains',
    baseLimbs: 4,
    isFlying: false,
    lorePrefix: 'Cão demoníaco musculoso capaz de arrancadas brutais',
  },
  {
    family: 'corrupted_hunter',
    category: 'medium',
    baseName: 'Caçador Corrompido',
    baseHp: 94,
    baseDamage: 18,
    baseSpeed: 104,
    baseRadius: 17,
    baseXp: 26,
    defaultAi: 'ranged',
    defaultBiome: 'steampunk_ruins',
    baseLimbs: 2,
    isFlying: false,
    lorePrefix: 'Antigo integrante da ordem tomado pela ferrugem maldita',
  },

  // GRANDES (50)
  {
    family: 'flesh_giant',
    category: 'large',
    baseName: 'Gigante de Carne',
    baseHp: 220,
    baseDamage: 28,
    baseSpeed: 64,
    baseRadius: 27,
    baseXp: 52,
    defaultAi: 'juggernaut',
    defaultBiome: 'flesh_woods',
    baseLimbs: 2,
    isFlying: false,
    lorePrefix: 'Colosso retalhado de massa muscular e ossos expostos',
  },
  {
    family: 'armored_demon',
    category: 'large',
    baseName: 'Demônio Blindado',
    baseHp: 250,
    baseDamage: 26,
    baseSpeed: 68,
    baseRadius: 26,
    baseXp: 58,
    defaultAi: 'juggernaut',
    defaultBiome: 'infernal_lava',
    baseLimbs: 2,
    isFlying: false,
    lorePrefix: 'Couraçado por chapas infernais resistentes a disparos comuns',
  },
  {
    family: 'arachnid',
    category: 'large',
    baseName: 'Aracnídeo Abissal',
    baseHp: 185,
    baseDamage: 24,
    baseSpeed: 84,
    baseRadius: 25,
    baseXp: 48,
    defaultAi: 'toxic_spitter',
    defaultBiome: 'infestation_craters',
    baseLimbs: 8,
    isFlying: false,
    lorePrefix: 'Monstro de múltiplas patas articuladas com glândulas venenosas',
  },
  {
    family: 'abomination',
    category: 'large',
    baseName: 'Aberração Sísmica',
    baseHp: 235,
    baseDamage: 30,
    baseSpeed: 62,
    baseRadius: 28,
    baseXp: 56,
    defaultAi: 'bomber',
    defaultBiome: 'blood_swamp',
    baseLimbs: 4,
    isFlying: false,
    lorePrefix: 'Massa biológica inchada capaz de esmagar o solo ao redor',
  },
  {
    family: 'broodmother',
    category: 'large',
    baseName: 'Progenitora',
    baseHp: 210,
    baseDamage: 22,
    baseSpeed: 58,
    baseRadius: 27,
    baseXp: 64,
    defaultAi: 'summoner',
    defaultBiome: 'bio_forest',
    baseLimbs: 6,
    isFlying: false,
    lorePrefix: 'Besta incubadora que libera criaturas menores em combate',
  },

  // VOADORAS (50)
  {
    family: 'winged_demon',
    category: 'flying',
    baseName: 'Demônio Alado',
    baseHp: 64,
    baseDamage: 15,
    baseSpeed: 138,
    baseRadius: 16,
    baseXp: 24,
    defaultAi: 'swooper',
    defaultBiome: 'infernal_lava',
    baseLimbs: 2,
    isFlying: true,
    lorePrefix: 'Predador de asas rasgadas que cruza o céu em mergulhos rápidos',
  },
  {
    family: 'sky_parasite',
    category: 'flying',
    baseName: 'Parasita Aéreo',
    baseHp: 46,
    baseDamage: 12,
    baseSpeed: 152,
    baseRadius: 14,
    baseXp: 19,
    defaultAi: 'flanker',
    defaultBiome: 'infestation_craters',
    baseLimbs: 4,
    isFlying: true,
    lorePrefix: 'Vetor flutuante de esporos com tentáculos suspensos',
  },
  {
    family: 'hell_bat',
    category: 'flying',
    baseName: 'Morcego Monstruoso',
    baseHp: 52,
    baseDamage: 14,
    baseSpeed: 160,
    baseRadius: 15,
    baseXp: 21,
    defaultAi: 'swooper',
    defaultBiome: 'demon_graveyard',
    baseLimbs: 2,
    isFlying: true,
    lorePrefix: 'Quiróptero colossal com presas serrilhadas e eco ensurdecedor',
  },
  {
    family: 'harpy_diver',
    category: 'flying',
    baseName: 'Mergulhador Rubro',
    baseHp: 68,
    baseDamage: 18,
    baseSpeed: 168,
    baseRadius: 16,
    baseXp: 26,
    defaultAi: 'swooper',
    defaultBiome: 'corpse_plains',
    baseLimbs: 2,
    isFlying: true,
    lorePrefix: 'Caçador aéreo que rasga a névoa antes de despencar sobre a presa',
  },
  {
    family: 'wraith_spitter',
    category: 'flying',
    baseName: 'Espectro Atirador',
    baseHp: 60,
    baseDamage: 16,
    baseSpeed: 124,
    baseRadius: 15,
    baseXp: 25,
    defaultAi: 'ranged',
    defaultBiome: 'blood_swamp',
    baseLimbs: 2,
    isFlying: true,
    lorePrefix: 'Entidade alada que dispara projéteis cáusticos à distância',
  },
];

// 10 distinct anatomical & behavioral archetypes per family -> 20 * 10 = 200 unique creatures
const VARIANTS: VariantBlueprint[] = [
  {
    suffix: 'Clássico',
    hpMult: 1.0,
    dmgMult: 1.0,
    spdMult: 1.0,
    scaleMult: 1.0,
    palette: { skin: '#7d6b64', skinDark: '#3b302d', bone: '#c7b8a3', accent: '#8f1d24', eye: '#ef4444' },
    traitNote: 'Anatomia predatória padrão da linhagem.',
  },
  {
    suffix: 'Mutilado',
    aiOverride: 'swarmer',
    hpMult: 0.92,
    dmgMult: 1.15,
    spdMult: 1.08,
    scaleMult: 1.0,
    palette: { skin: '#91383c', skinDark: '#471519', bone: '#d9c5b4', accent: '#dc2626', eye: '#ff3b30' },
    traitNote: 'Carne exposta em fúria incessante e sangramento constante.',
  },
  {
    suffix: 'Esquelético',
    aiOverride: 'flanker',
    hpMult: 0.84,
    dmgMult: 1.05,
    spdMult: 1.18,
    scaleMult: 0.96,
    hasSpines: true,
    palette: { skin: '#b8aa96', skinDark: '#52493f', bone: '#e6dccb', accent: '#7f1d1d', eye: '#fbbf24' },
    traitNote: 'Estrutura ossuda leve com espinhos vertebrais afiados.',
  },
  {
    suffix: 'Infernal',
    aiOverride: 'charger',
    hpMult: 1.24,
    dmgMult: 1.25,
    spdMult: 1.06,
    scaleMult: 1.08,
    hasHorns: true,
    biomeOverride: 'infernal_lava',
    palette: { skin: '#2a1d1f', skinDark: '#120b0c', bone: '#523430', accent: '#ef4444', eye: '#f97316' },
    traitNote: 'Chifres carbonizados e fissuras térmicas sob a carapaça.',
  },
  {
    suffix: 'Bruto',
    aiOverride: 'juggernaut',
    hpMult: 1.52,
    dmgMult: 1.32,
    spdMult: 0.84,
    scaleMult: 1.22,
    armored: true,
    palette: { skin: '#857069', skinDark: '#3d302d', bone: '#cbbba8', accent: '#6b3421', eye: '#ef4444' },
    traitNote: 'Musculatura hipertrofiada e ossatura densa contra recuo.',
  },
  {
    suffix: 'Veloz',
    aiOverride: 'stalker',
    hpMult: 0.78,
    dmgMult: 1.04,
    spdMult: 1.34,
    scaleMult: 0.92,
    palette: { skin: '#6b5350', skinDark: '#2e2020', bone: '#bfa89b', accent: '#b91c1c', eye: '#f43f5e' },
    traitNote: 'Tendões alongados para perseguições em alta velocidade.',
  },
  {
    suffix: 'Tóxico',
    aiOverride: 'toxic_spitter',
    hpMult: 1.06,
    dmgMult: 1.14,
    spdMult: 0.96,
    scaleMult: 1.04,
    biomeOverride: 'bio_forest',
    palette: { skin: '#454f34', skinDark: '#1f2617', bone: '#9ca87b', accent: '#84cc16', eye: '#bef264' },
    traitNote: 'Bolsas purulentas que expelem bile corrosiva.',
  },
  {
    suffix: 'Espinhoso',
    aiOverride: 'charger',
    hpMult: 1.3,
    dmgMult: 1.22,
    spdMult: 0.95,
    scaleMult: 1.1,
    hasSpines: true,
    armored: true,
    palette: { skin: '#6e5c52', skinDark: '#332823', bone: '#d4c3b0', accent: '#991b1b', eye: '#f87171' },
    traitNote: 'Coberto por esporões ósseos defensivos e crostas rígidas.',
  },
  {
    suffix: 'Alado',
    aiOverride: 'swooper',
    hpMult: 0.94,
    dmgMult: 1.16,
    spdMult: 1.24,
    scaleMult: 1.02,
    hasWings: true,
    palette: { skin: '#634347', skinDark: '#2c191c', bone: '#bfa29e', accent: '#9f1239', eye: '#fb7185' },
    traitNote: 'Membranas alares rasgadas adaptadas para saltos e ataques rápidos.',
  },
  {
    suffix: 'Amaldiçoado',
    aiOverride: 'ranged',
    hpMult: 1.28,
    dmgMult: 1.3,
    spdMult: 1.02,
    scaleMult: 1.08,
    hasTentacles: true,
    extraLimbs: 2,
    biomeOverride: 'demon_graveyard',
    palette: { skin: '#4d414e', skinDark: '#211924', bone: '#b8a8b5', accent: '#a855f7', eye: '#e879f9' },
    traitNote: 'Tentáculos dorsais parasitas que amplificam ataques profanos.',
  },
];

export const CREATURES: CreatureDefinition[] = (() => {
  const list: CreatureDefinition[] = [];
  let id = 1;
  for (const fam of FAMILIES) {
    for (let vIdx = 0; vIdx < VARIANTS.length; vIdx++) {
      const v = VARIANTS[vIdx];
      // For flying families, make variant 9 ("Alado") named "Abissal" so we don't repeat "Demônio Alado Alado"
      const suffix = fam.isFlying && v.suffix === 'Alado' ? 'Sombrio' : v.suffix;
      const ai: CreatureAI =
        fam.family === 'broodmother' && vIdx % 3 === 0
          ? 'summoner'
          : fam.isFlying && v.aiOverride === 'juggernaut'
          ? 'swooper'
          : v.aiOverride ?? fam.defaultAi;

      list.push({
        id,
        code: `CR-${String(id).padStart(3, '0')}`,
        name: `${fam.baseName} ${suffix}`,
        family: fam.family,
        category: fam.category,
        ai,
        hp: Math.round(fam.baseHp * v.hpMult),
        damage: Math.round(fam.baseDamage * v.dmgMult),
        speed: Math.round(fam.baseSpeed * v.spdMult),
        radius: Math.round(fam.baseRadius * v.scaleMult),
        xpValue: Math.max(6, Math.round(fam.baseXp * ((v.hpMult + v.dmgMult) / 2))),
        biomeAffinity: v.biomeOverride ?? fam.defaultBiome,
        traits: {
          limbs: fam.baseLimbs + (v.extraLimbs ?? 0),
          hasWings: fam.isFlying || Boolean(v.hasWings),
          hasHorns: Boolean(v.hasHorns) || fam.family === 'armored_demon' || fam.family === 'imp',
          hasSpines: Boolean(v.hasSpines) || fam.family === 'flesh_giant',
          hasTentacles: Boolean(v.hasTentacles) || fam.family === 'sky_parasite',
          armored: Boolean(v.armored) || fam.family === 'armored_demon' || fam.family === 'hell_soldier',
          scale: v.scaleMult,
        },
        palette: v.palette,
        description: `${fam.lorePrefix}. ${v.traitNote}`,
      });
      id++;
    }
  }
  return list;
})();

export function getCreatureById(id: number): CreatureDefinition {
  return CREATURES[id - 1] ?? CREATURES[0];
}

export function getCreaturesByCategory(category: CreatureCategory): CreatureDefinition[] {
  return CREATURES.filter((c) => c.category === category);
}
