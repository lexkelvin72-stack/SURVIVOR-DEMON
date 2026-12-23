# Mapa Atual do Projeto (Arquivos Ativos)

Use este mapa para saber exatamente qual arquivo editar. Evite criar arquivos duplicados.

## Entrada e Shell React
- `index.html` — Título, meta tags, fontes (`Cinzel`, `Manrope`, `JetBrains Mono`) e `<body data-state="...">`.
- `src/main.tsx` — Mount principal do React.
- `src/index.css` — Estilos globais Tailwind CSS v4 e classes utilitárias (`steampunk-plate`, `hud-text-shadow`, `pixel-canvas`).
- `src/App.tsx` — Monta `HellfallEngine` uma única vez, gerencia `save` (`localStorage`), modais, HUD e parâmetros de URL (`?autostart=1`, `?biome=`, `?weapon=`, `?boss=1`, `?bossWave=`).

## Motor e Lógica do Jogo (`src/game/`)
- `src/game/types.ts` — **Fonte única de verdade** para todos os tipos (`GamePhase`, `WeaponMechanic`, `PowerId`, `CreatureRarityTier`, `BossCutsceneInfo`, `HudSnapshot`, `SaveData`, etc.).
- `src/game/engine.ts` — Motor principal 2.5D em `<canvas>`: loop de simulação, colisão, spawn de ondas, chefes, cutscene, baús, partículas, poderes orbitais, câmera e renderização.
- `src/game/rules.ts` — Regras puras e balanceamento (XP, dano, críticos, ondas, evolução de armas, escolhas de level-up/baú, radar de ameaças, regras ecológicas de bioma, raridades de criaturas e contagem de poderes orbitais).
- `src/game/rules.test.ts` — Testes unitários (`node:test` + `tsx`) para validar catálogos e regras puras.
- `src/game/audio.ts` — `SoundEngine`: trilha sonora (`/audio/*.mp3`) e síntese Web Audio de todas as armas, impactos, XP (normal/2x), serras, baús e rugido de chefes.
- `src/game/storage.ts` — Persistência local em `localStorage` (`hellfall_demon_hunter_save_v1`).
- `src/game/spatialHash.ts` — Spatial hash de colisão + pools de partículas, decals e números de dano.
- `src/game/worldGen.ts` — Geração procedural de chunks, poças, props e terreno por bioma.
- `src/game/spriteAtlas.ts` — Pré-carregamento, recorte (remoção de fundo/halos), tint, contorno e getters de sprites, ícones, baús, terrenos, props e chefes (`getAtlasBossSprite`).
- `src/game/pixelArt.ts` — Sprites procedurais de fallback e integração com `spriteAtlas.ts` (`getCreatureSprite` com `rarityTier`).
- `src/game/spriteStudio.ts` — Renderização e perfis de empunhadura do caçador (desarmado, pistola, escopeta, pesado).
- `src/game/vfxStudio.ts` — Efeitos visuais cinematográficos (feixes laser, projéteis em lança, ondas de choque, baús).

## Dados e Catálogos (`src/game/data/` + subpastas ativas)
- `src/game/data/biomes.ts` — 8 biomas.
- `src/game/data/difficulties.ts` — 9 dificuldades.
- `src/game/data/suits.ts` — 20 trajes do caçador.
- `src/game/data/weapons.ts` — 22 armas evolutivas (5 estágios cada).
- `src/game/data/powers.ts` — 13 poderes + 8 meta-melhorias (`META_UPGRADES`).
- `src/game/data/creatures.ts` — 200 criaturas (50 small, 50 medium, 50 large, 50 flying).
- `src/game/bosses/bossCatalog.ts` — 10 chefes de onda (`WAVE_BOSSES`, `WAVE_BOSS_TRIGGER_SEC`, `getBossForWave`).
- `src/game/cenarios/objetosCenario.ts` — Regras e catálogo de props ecológicos por bioma (`biomeAllowsTrees`, `pickPropKindForBiome`).

## Interface e Modais (`src/components/`)
- `src/components/TitleScreen.tsx` — Tela inicial (logo, seleção de bioma/dificuldade/arma inicial, menu principal).
- `src/components/GameHud.tsx` — HUD em partida (vida, escudo, XP, onda, chefes, zoom, armas 1–5, poderes Q/E/R/T, controles mobile, overlay de sangue/baixo HP).
- `src/components/hud/BossCutsceneOverlay.tsx` — Cutscene cinematográfica de entrada dos chefes de onda.
- `src/components/modals/ArsenalModal.tsx` — **Arsenal ativo** usado por `src/App.tsx` (inclui filtro, barra de poder e botão "Equipar como Arma Inicial").
- `src/components/ArsenalModal.tsx` — Versão antiga mantida apenas como legado; prefira editar `src/components/modals/ArsenalModal.tsx`.
- `src/components/BestiaryModal.tsx` — Bestiário de 200 criaturas.
- `src/components/SuitsModal.tsx` — Seleção/desbloqueio dos 20 trajes.
- `src/components/LevelUpModal.tsx` — Escolha de evolução ao subir de nível.
- `src/components/ChestRewardModal.tsx` — Recompensas de baús demoníacos/lendários.
- `src/components/PauseAndOutcomeModals.tsx` — Pausa, vitória e game over.
- `src/components/UpgradesAndSettingsModals.tsx` — Meta-melhorias, configurações e confirmação de saída.
- `src/components/StudioModal.tsx` — Estúdio de sprites e VFX.
- `src/components/GothicFrame.tsx` — Molduras góticas da HUD.
- `src/components/SpriteCanvas.tsx` — Previews de caçador/arma, logo SVG e `PowerIconSvg` (com fallbacks vetoriais).
