import { SaveData } from './types';

const STORAGE_KEY = 'hellfall_demon_hunter_save_v1';

export function createDefaultSave(): SaveData {
  return {
    souls: 350, // starter demon souls so players can test meta-upgrades or unlock a suit right away
    bestScore: 0,
    bestWave: 0,
    totalKills: 0,
    totalRuns: 0,
    selectedSuitId: 'cacador_enferrujado',
    selectedBiomeId: 'bio_forest',
    selectedDifficultyId: 'medium',
    unlockedSuitIds: ['cacador_enferrujado'],
    discoveredCreatureIds: [1, 51, 52, 101, 151], // starter scout records
    metaRanks: {
      damage: 0,
      maxHp: 0,
      moveSpeed: 0,
      reloadSpeed: 0,
      magnet: 0,
      armor: 0,
      critChance: 0,
      soulGreed: 0,
    },
    settings: {
      masterVolume: 0.72,
      sfxVolume: 0.85,
      ambientVolume: 0.5,
      muted: false,
      screenShake: true,
      damageNumbers: true,
      qualityMode: 'high',
      cameraZoom: 1,
    },
  };
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSave();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...fallback,
      ...parsed,
      metaRanks: {
        ...fallback.metaRanks,
        ...(parsed.metaRanks ?? {}),
      },
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
      },
      unlockedSuitIds:
        Array.isArray(parsed.unlockedSuitIds) && parsed.unlockedSuitIds.length > 0
          ? Array.from(new Set(['cacador_enferrujado', ...parsed.unlockedSuitIds]))
          : fallback.unlockedSuitIds,
      discoveredCreatureIds: Array.isArray(parsed.discoveredCreatureIds)
        ? parsed.discoveredCreatureIds
        : fallback.discoveredCreatureIds,
    };
  } catch {
    return fallback;
  }
}

export function saveSaveData(data: SaveData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSave();
  saveSaveData(fresh);
  return fresh;
}
