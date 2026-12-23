import { BiomeId } from '../types';

export type SpawnablePropKind =
  | 'bio_tree'
  | 'buried_rock'
  | 'ribcage'
  | 'torch'
  | 'ruin_pillar'
  | 'destructible';

export interface SceneryObjectDefinition {
  id: string;
  name: string;
  category: 'vegetacao' | 'estrutura' | 'industrial' | 'gotico' | 'vulcanico' | 'interativo';
  requiresSoil: boolean;
  allowedBiomes: BiomeId[];
  destructible: boolean;
}

export const SCENERY_OBJECTS_CATALOG: SceneryObjectDefinition[] = [
  {
    id: 'bio_tree',
    name: 'Árvore Retorcida',
    category: 'vegetacao',
    requiresSoil: true,
    allowedBiomes: ['bio_forest', 'blood_swamp', 'flesh_woods', 'corpse_plains'],
    destructible: false,
  },
  {
    id: 'steam_furnace',
    name: 'Fornalha a Vapor Rebitada',
    category: 'industrial',
    requiresSoil: false,
    allowedBiomes: ['steampunk_ruins'],
    destructible: false,
  },
  {
    id: 'steam_gears',
    name: 'Engrenagens e Válvulas Industriais',
    category: 'industrial',
    requiresSoil: false,
    allowedBiomes: ['steampunk_ruins'],
    destructible: false,
  },
  {
    id: 'crypt_mausoleum',
    name: 'Mausoléu Gótico de Pedra',
    category: 'gotico',
    requiresSoil: false,
    allowedBiomes: ['demon_graveyard'],
    destructible: false,
  },
  {
    id: 'volcanic_spire',
    name: 'Pináculo de Basalto e Magma',
    category: 'vulcanico',
    requiresSoil: false,
    allowedBiomes: ['infernal_lava', 'infestation_craters'],
    destructible: false,
  },
  {
    id: 'epic_chest',
    name: 'Baú Demoníaco / Lendário',
    category: 'interativo',
    requiresSoil: false,
    allowedBiomes: [
      'bio_forest',
      'blood_swamp',
      'demon_graveyard',
      'steampunk_ruins',
      'flesh_woods',
      'corpse_plains',
      'infernal_lava',
      'infestation_craters',
    ],
    destructible: true,
  },
];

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

/**
 * Selects an ecologically accurate environment prop kind for a given biome and roll (0..1).
 * Non-soil biomes replace tree slots with Steampunk furnaces/gears, gothic mausoleums,
 * volcanic obsidian spires, streetlamps, and industrial/stone relics.
 */
export function pickPropKindForBiome(biomeId: BiomeId, roll: number): SpawnablePropKind {
  const r = Math.max(0, Math.min(0.9999, roll));

  if (!biomeAllowsTrees(biomeId)) {
    if (biomeId === 'steampunk_ruins') {
      if (r < 0.36) return 'ruin_pillar';
      if (r < 0.64) return 'buried_rock';
      if (r < 0.78) return 'torch';
      if (r < 0.86) return 'ribcage';
      return 'destructible';
    }
    if (r < 0.34) return 'ruin_pillar';
    if (r < 0.62) return 'buried_rock';
    if (r < 0.76) return 'torch';
    if (r < 0.88) return 'ribcage';
    return 'destructible';
  }

  if (biomeId === 'corpse_plains') {
    if (r < 0.14) return 'bio_tree';
    if (r < 0.44) return 'buried_rock';
    if (r < 0.68) return 'ribcage';
    if (r < 0.80) return 'torch';
    if (r < 0.90) return 'ruin_pillar';
    return 'destructible';
  }

  if (r < 0.36) return 'bio_tree';
  if (r < 0.60) return 'buried_rock';
  if (r < 0.72) return 'torch';
  if (r < 0.82) return 'ribcage';
  if (r < 0.90) return 'ruin_pillar';
  return 'destructible';
}
