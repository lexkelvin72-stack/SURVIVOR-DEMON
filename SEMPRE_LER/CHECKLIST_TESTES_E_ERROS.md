# Checklist de Testes e Erros Comuns a Evitar

## Erros que já ocorreram neste projeto (evite repetir!)

- **Arquivos vazios / imports de pastas antigas**: Nunca deixe arquivos `.ts`/`.tsx` de 0 bytes nem importe de `src/game/core/*`, `src/game/armas/*`, `src/game/poderes/*`, `src/game/render/*` ou `src/components/sprites/*`. Todos os módulos ativos estão listados em `MAPA_DO_PROJETO.md`.
- **Vite compila mesmo com erros de TypeScript**: `npm run build` pode passar mesmo com variáveis/funções inexistentes que quebram em runtime (`ReferenceError`). **Sempre** rode `npm run lint` (`tsc --noEmit`).
- **`ArsenalModal` duplicado**: `src/App.tsx` usa `src/components/modals/ArsenalModal.tsx` (que aceita `startingWeaponId` e `onSelectStartingWeapon`). Não troque de volta para o arquivo legado sem preservar essas props.
- **Poderes sem entrada em `POWERS`**: Adicionar um `PowerId` só em `types.ts` e `engine.ts` faz `getPowerById()` retornar `fire_nova` por engano. Sempre cadastre em `src/game/data/powers.ts`.
- **Ícones de poderes (`powerIconUrls`)**: Use `Partial<Record<PowerIconKey, string>>` em `src/game/spriteAtlas.ts` para não quebrar a compilação quando novos poderes ainda usam ícone SVG em `SpriteCanvas.tsx`.
- **Métodos de áudio ausentes**: Antes de chamar um método novo em `soundEngine` no `engine.ts`, confirme que ele existe em `src/game/audio.ts` com a assinatura exata (ex.: `playXpPickup(isDouble?: boolean)`, `playSawSlice()`, `playChestBeacon()`, `playBossEntranceRoar(isFlying?: boolean)`).
- **Testes unitários desatualizados**: Ao adicionar armas, poderes, chefes, trajes ou biomas, atualize as asserções em `src/game/rules.test.ts`.
- **Textos desencontrados na UI**: Não mencione no título/subtítulo de modais armas ou recursos que ainda não estejam em `src/game/data/`.

---

## Parâmetros de URL Úteis para Testar Rapidamente

- Tela inicial normal: `http://localhost:3000/`
- Entrar direto em combate: `http://localhost:3000/?autostart=1`
- Testar bioma específico: `http://localhost:3000/?autostart=1&biome=steampunk_ruins`
- Testar arma inicial específica: `http://localhost:3000/?autostart=1&weapon=feixe_prisma_infernal`
- Testar cutscene de chefe direto: `http://localhost:3000/?autostart=1&boss=1&bossWave=3`

> **Dica de console no navegador:** Em `?autostart=1` sem clique prévio do usuário, avisos do navegador sobre `AudioContext` bloqueado por autoplay são normais — não são erros de JavaScript. O que deve ser sempre `0` são **Errors** no console.

---

## Checklist Final Rápido (copie e confira)

- [ ] Li todos os arquivos da pasta `SEMPRE_LER/`
- [ ] Editei apenas arquivos ativos (sem criar pastas/stubs vazios)
- [ ] Atualizei `types.ts` + `data/*` + `rules.ts` + `audio.ts` + `spriteAtlas.ts` + `engine.ts` + UI quando aplicável
- [ ] `npm run lint` (`tsc --noEmit`) passou com **0 erros**
- [ ] `npm run build` passou com **0 erros**
- [ ] `npx --yes tsx --test src/game/rules.test.ts` passou em **todos os testes**
- [ ] Testei a tela afetada no navegador sem erros no console
