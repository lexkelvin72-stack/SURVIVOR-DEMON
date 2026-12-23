# Guia Rápido para Adicionar Conteúdo Sem Quebrar o Jogo

## 1. Adicionar ou alterar um Poder
Atualize **todos** estes pontos juntos:
1. `src/game/types.ts` — Adicione o ID em `PowerId`.
2. `src/game/data/powers.ts` — Adicione o objeto em `POWERS` (nome, papel curto, descrição, cooldown, dano, raio, maxLevel, cor). Sem isso, `getPowerById()` cai silenciosamente no primeiro poder!
3. `src/game/spriteAtlas.ts` — Se houver ícone raster em atlas, adicione em `store.powerIconUrls` (o tipo é `Partial<Record<PowerIconKey, string>>`, então o fallback SVG funciona mesmo sem imagem nova).
4. `src/components/SpriteCanvas.tsx` — Adicione o ícone vetorial em `PowerIconSvg`.
5. `src/game/rules.ts` — Se o poder escalar quantidade (como serras, crânios ou sentinelas), crie/atualize o helper puro lá.
6. `src/game/engine.ts` — Implemente comportamento de atualização e renderização do poder.
7. `src/game/rules.test.ts` — Atualize a contagem `powerCount` e adicione teste se criar regra nova.

## 2. Adicionar ou alterar uma Arma
1. `src/game/types.ts` — Adicione nova mecânica em `WeaponMechanic` (se necessário).
2. `src/game/data/weapons.ts` — Adicione a definição completa com 5 estágios em `evolutions`.
3. `src/game/audio.ts` — Adicione um `case` específico em `playWeaponFire(mechanic)`.
4. `src/game/spriteAtlas.ts` — Se houver sprite no atlas, mapeie em `WEAPON_INDEX_MAP`.
5. `src/game/engine.ts` — Implemente projétil/feixe/efeito especial se a mecânica for nova.
6. `src/components/modals/ArsenalModal.tsx` — Confira se `classifyWeapon()` classifica a mecânica corretamente e mantenha o subtítulo fiel às armas reais do catálogo.
7. `src/components/TitleScreen.tsx` — Opcional: inclua em `STARTER_WEAPONS` se puder ser arma inicial.
8. `src/game/rules.test.ts` — Atualize `weaponCount` se adicionar/remover armas.

## 3. Adicionar ou alterar um Chefe de Onda
1. `src/game/bosses/bossCatalog.ts` — Edite `WAVE_BOSSES`, `BossArchetype`, `BossAttackKind` e `getBossForWave`.
2. `src/game/spriteAtlas.ts` — Ajuste o mapeamento em `getAtlasBossSprite()` se criar novo `archetype`.
3. `src/game/engine.ts` — Implemente novos ataques em `executeBossAttack()` e valide `BossCutsceneInfo`.
4. `src/components/hud/BossCutsceneOverlay.tsx` — Confira textos e rótulos para o novo arquétipo.
5. `src/game/audio.ts` — Garanta uso de `playBossEntranceRoar(isFlying)` / `playBossRoar()`.

## 4. Adicionar ou alterar Biomas e Props de Cenário
1. `src/game/types.ts` — Atualize `BiomeId` / `BiomeTerrainStyle`.
2. `src/game/data/biomes.ts` — Adicione a definição do bioma.
3. `src/game/rules.ts` e `src/game/cenarios/objetosCenario.ts` — Mantenha `biomeAllowsTrees()` e `pickPropKindForBiome()` sincronizados! Biomas sem solo (`steampunk_ruins`, `infernal_lava`, `demon_graveyard`, `infestation_craters`) **nunca** devem spawnar árvores (`bio_tree`).
4. `src/game/spriteAtlas.ts` — Atualize o mapeamento de props e terreno em `getAtlasSceneryProp()`.
5. `src/game/rules.test.ts` — Atualize `biomeCount` se alterar o total de biomas.

## 5. Adicionar ou alterar Criaturas / Raridades
1. `src/game/data/creatures.ts` — Mantenha o equilíbrio de categorias (`small`, `medium`, `large`, `flying`).
2. `src/game/rules.ts` — Ajuste `CREATURE_TIER_TABLE`, `getCreatureTierConfig()` e `rollCreatureRarityTier()` para tiers (`normal`, `mystic`, `legendary`, `celestial`).
3. `src/game/pixelArt.ts` — `getCreatureSprite()` recebe `rarityTier` opcional e aplica o contorno de raridade.
4. `src/game/rules.test.ts` — Atualize `creatureCount` e o teste de categorias se alterar totais.

## 6. Adicionar Campos Novos no `HudSnapshot`
Sempre atualize os **3 lugares**:
1. `src/game/types.ts` (interface `HudSnapshot`)
2. `src/App.tsx` (`createInitialHud`)
3. `src/game/engine.ts` (`emitHud`)
