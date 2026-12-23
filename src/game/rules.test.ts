import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDamage,
  calculatePlayerDamageTaken,
  canUnlockSuit,
  computePlayerBaseStats,
  computeWaveComposition,
  formatTimeMMSS,
  generateLevelUpChoices,
  getBladeSentinelCount,
  getCreatureTierConfig,
  getOrbitalSkullCount,
  getSpinningSawCount,
  getWeaponEffectiveStats,
  pickCreatureForWave,
  rollCreatureRarityTier,
  validateCatalogIntegrity,
  xpRequiredForLevel,
} from './rules';
import { getBossForWave, WAVE_BOSSES } from './bosses/bossCatalog';
import { createDefaultSave } from './storage';
import { DIFFICULTIES } from './data/difficulties';
import { CREATURES } from './data/creatures';

test('catalog meets full content targets (200 creatures, 22 weapons, 20 suits, 13 powers, 8 biomes, 9 difficulties)', () => {
  const counts = validateCatalogIntegrity();
  assert.equal(counts.creatureCount, 200);
  assert.equal(counts.weaponCount, 22);
  assert.equal(counts.suitCount, 20);
  assert.equal(counts.powerCount, 13);
  assert.equal(counts.biomeCount, 8);
  assert.equal(DIFFICULTIES.length, 9);

  const categories = {
    small: CREATURES.filter((c) => c.category === 'small').length,
    medium: CREATURES.filter((c) => c.category === 'medium').length,
    large: CREATURES.filter((c) => c.category === 'large').length,
    flying: CREATURES.filter((c) => c.category === 'flying').length,
  };
  assert.deepEqual(categories, { small: 50, medium: 50, large: 50, flying: 50 });
});

test('XP curve grows monotonically with level', () => {
  let prev = xpRequiredForLevel(1);
  for (let lv = 2; lv <= 25; lv++) {
    const next = xpRequiredForLevel(lv);
    assert.ok(next > prev, `Expected level ${lv} XP (${next}) > level ${lv - 1} XP (${prev})`);
    prev = next;
  }
});

test('damage calculation handles crits, resistance, and minimum floor of 1', () => {
  const normal = calculateDamage({
    baseDamage: 40,
    damageMultiplier: 1.5,
    critChance: 0.25,
    critRoll: 0.5,
    targetResistance: 0.2,
  });
  assert.equal(normal.isCrit, false);
  assert.equal(normal.amount, 48);

  const crit = calculateDamage({
    baseDamage: 40,
    damageMultiplier: 1.5,
    critChance: 0.25,
    critRoll: 0.1,
    targetResistance: 0.2,
  });
  assert.equal(crit.isCrit, true);
  assert.ok(crit.amount > normal.amount);

  const reduced = calculatePlayerDamageTaken(25, 24);
  assert.equal(reduced, 13);
});

test('wave composition scales across waves and difficulties and activates flying creatures from wave 2', () => {
  const w1Easy = computeWaveComposition(1, 'easy');
  const w1Apoc = computeWaveComposition(1, 'apocalypse');
  const w4Med = computeWaveComposition(4, 'medium');

  assert.equal(w1Easy.allowFlying, false);
  assert.equal(w4Med.allowFlying, true);
  assert.ok(w1Apoc.hpScale > w1Easy.hpScale * 4);
  assert.ok(w1Apoc.targetEnemyCap > w1Easy.targetEnemyCap);
  assert.ok(w4Med.hpScale > computeWaveComposition(1, 'medium').hpScale);
});

test('weapon evolution stats scale up to level 5 final form', () => {
  const lv1 = getWeaponEffectiveStats('espingarda_infernal', 1);
  const lv5 = getWeaponEffectiveStats('espingarda_infernal', 5);
  assert.equal(lv1.isMaxEvolution, false);
  assert.equal(lv5.isMaxEvolution, true);
  assert.ok(lv5.damage > lv1.damage * 2);
  assert.ok(lv5.projectileCount > lv1.projectileCount);
  assert.ok(lv5.pierce > lv1.pierce);
});

test('level up choice generator returns 3 distinct choices including gear upgrades', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const choices = generateLevelUpChoices(
    [
      {
        weaponId: 'espingarda_infernal',
        level: 1,
        ammo: 8,
        maxAmmo: 8,
        reloading: false,
        reloadProgress: 0,
        cooldown: 0,
      },
    ],
    [],
    rng,
    3
  );
  assert.equal(choices.length, 3);
  const uniqueIds = new Set(choices.map((c) => c.id));
  assert.equal(uniqueIds.size, 3);
  assert.ok(choices.some((c) => c.kind !== 'stat'));
});

test('suit unlock, player stats, creature wave picker, and timer formatting behave accurately', () => {
  const save = createDefaultSave();
  assert.equal(canUnlockSuit(save, 'cacador_enferrujado'), false); // already unlocked
  assert.equal(canUnlockSuit(save, 'executor_infernal'), true); // 250 <= 350 starter souls
  assert.equal(canUnlockSuit(save, 'guerreiro_demoniaco'), false); // 1500 > 350

  const base = computePlayerBaseStats(save);
  assert.ok(base.maxHp >= 140);
  assert.ok(base.moveSpeed >= 200);

  const picked = pickCreatureForWave('bio_forest', 3, 'flying', () => 0.4);
  assert.equal(picked.category, 'flying');

  assert.equal(formatTimeMMSS(102), '01:42');
});

import {
  clampCameraZoom,
  generateChestRewards,
  MAX_CAMERA_ZOOM,
  MIN_CAMERA_ZOOM,
} from './rules';
import { getWeaponGripProfile } from './spriteStudio';
import { getWeaponById } from './data/weapons';

test('camera zoom clamps cleanly to valid tactical range', () => {
  assert.equal(clampCameraZoom(0.2), MIN_CAMERA_ZOOM);
  assert.equal(clampCameraZoom(3.0), MAX_CAMERA_ZOOM);
  assert.equal(clampCameraZoom(1.15), 1.15);
  assert.equal(clampCameraZoom(Number.NaN), 1);
});

test('epic chest reward generator returns 3 distinct rewards tailored to chest tier', () => {
  const rng = () => 0.25;
  const weapons = [
    {
      weaponId: 'espingarda_infernal',
      level: 1,
      ammo: 8,
      maxAmmo: 8,
      reloading: false,
      reloadProgress: 0,
      cooldown: 0,
    },
  ];
  const demonic = generateChestRewards(weapons, [], 'demonic', rng);
  const legendary = generateChestRewards(weapons, [], 'legendary', rng);

  assert.equal(demonic.length, 3);
  assert.equal(new Set(demonic.map((c) => c.id)).size, 3);
  assert.equal(legendary.length, 3);
  assert.ok(demonic.some((c) => c.kind === 'weapon_evolve'));
  assert.ok(demonic.some((c) => c.kind === 'souls_heal'));
  const dSouls = demonic.find((c) => c.kind === 'souls_heal')!.soulsAmount ?? 0;
  const lSouls = legendary.find((c) => c.kind === 'souls_heal')!.soulsAmount ?? 0;
  assert.ok(lSouls > dSouls);
});

test('sprite studio grip profile adapts cleanly from unarmed to pistol, shotgun, and heavy cannon', () => {
  const unarmed = getWeaponGripProfile(null);
  assert.equal(unarmed.style, 'unarmed');
  assert.equal(unarmed.twoHanded, false);

  const pistol = getWeaponGripProfile(getWeaponById('revolver_demoniaco'));
  assert.equal(pistol.style, 'one_handed_pistol');
  assert.equal(pistol.twoHanded, false);

  const shotgun = getWeaponGripProfile(getWeaponById('espingarda_infernal'));
  assert.equal(shotgun.style, 'two_handed_shotgun');
  assert.equal(shotgun.twoHanded, true);

  const heavy = getWeaponGripProfile(getWeaponById('canhao_plasma'));
  assert.equal(heavy.style, 'heavy_cannon');
  assert.equal(heavy.twoHanded, true);
  assert.ok(heavy.widthScale > pistol.widthScale);
});

import { computeLowHpDesaturation, computeThreatIndicators, getLaserBeamCount } from './rules';

test('laser weapon beam count scales upward with evolution level', () => {
  assert.equal(getLaserBeamCount('feixe_prisma_infernal', 1), 2);
  assert.equal(getLaserBeamCount('feixe_prisma_infernal', 3), 4);
  assert.equal(getLaserBeamCount('feixe_prisma_infernal', 5), 7);
  assert.equal(getLaserBeamCount('raio_orbital_abissal', 1), 1);
  assert.equal(getLaserBeamCount('raio_orbital_abissal', 5), 6);
});

test('low-HP grayscale desaturation stays 0 when healthy and ramps cleanly near death', () => {
  assert.equal(computeLowHpDesaturation(100, 100), 0);
  assert.equal(computeLowHpDesaturation(46, 100), 0);
  const mid = computeLowHpDesaturation(22, 100);
  const crit = computeLowHpDesaturation(5, 100);
  assert.ok(mid > 0.3 && mid < 0.7);
  assert.ok(crit > mid && crit <= 0.92);
});

test('off-screen threat indicators ignore visible enemies, clamp to screen perimeter, and prioritize bosses', () => {
  const indicators = computeThreatIndicators(
    [
      // On-screen enemy (should be ignored)
      { x: 100, y: 100, alive: true, isBoss: false },
      // Dead off-screen enemy (should be ignored)
      { x: 900, y: 0, alive: false, isBoss: false },
      // Two enemies approaching from the East
      { x: 920, y: 12, alive: true, isBoss: false },
      { x: 960, y: -20, alive: true, isBoss: false },
      // Boss approaching from the North
      { x: 0, y: -760, alive: true, isBoss: true },
    ],
    0,
    0,
    1280,
    720,
    1,
    36
  );

  assert.equal(indicators.length, 2);
  // Boss indicator comes first and sits on top edge (y = 36)
  assert.equal(indicators[0].hasBoss, true);
  assert.equal(indicators[0].y, 36);
  // East swarm sits on right edge (x = 1280 - 36 = 1244) with count 2
  assert.equal(indicators[1].count, 2);
  assert.equal(indicators[1].x, 1244);
});

import { biomeAllowsTrees, pickPropKindForBiome } from './rules';

test('non-soil biomes (steampunk_ruins, infernal_lava, demon_graveyard, infestation_craters) never spawn trees', () => {
  const nonSoil = ['steampunk_ruins', 'infernal_lava', 'demon_graveyard', 'infestation_craters'] as const;
  for (const biome of nonSoil) {
    assert.equal(biomeAllowsTrees(biome), false);
    for (let step = 0; step < 100; step++) {
      const kind = pickPropKindForBiome(biome, step / 100);
      assert.notEqual(kind, 'bio_tree', `Biome ${biome} unexpectedly spawned a tree at roll ${step / 100}`);
    }
  }

  // Earth/organic biomes still spawn trees normally
  assert.equal(biomeAllowsTrees('bio_forest'), true);
  assert.equal(biomeAllowsTrees('blood_swamp'), true);
  assert.equal(biomeAllowsTrees('flesh_woods'), true);
  assert.equal(pickPropKindForBiome('bio_forest', 0.1), 'bio_tree');
});

test('boss catalog, rarity tiers, and orbital power counts scale accurately', () => {
  assert.equal(WAVE_BOSSES.length, 10);
  assert.equal(getBossForWave(1).wave, 1);
  assert.equal(getBossForWave(3).isFlying, true);
  assert.equal(getBossForWave(99).wave, 10);

  assert.equal(rollCreatureRarityTier(1, 'easy', 0.0), 'celestial');
  assert.equal(rollCreatureRarityTier(1, 'easy', 0.99), 'normal');
  assert.equal(getCreatureTierConfig('mystic').isDoubleXp, true);
  assert.equal(getCreatureTierConfig('normal').isDoubleXp, false);

  assert.ok(getSpinningSawCount(5) > getSpinningSawCount(1));
  assert.ok(getOrbitalSkullCount(5) > getOrbitalSkullCount(1));
  assert.ok(getBladeSentinelCount(5) >= getBladeSentinelCount(1));
});
