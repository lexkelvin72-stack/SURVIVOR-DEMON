# SEMPRE LER — Regras Obrigatórias para Atualizar o Jogo (HELLFALL)

Leia TODOS os arquivos desta pasta antes de modificar o código do projeto.

## Ordem de leitura
1. `SEMPRE_LER/LEIA_PRIMEIRO.md` (este arquivo)
2. `SEMPRE_LER/MAPA_DO_PROJETO.md` (onde cada coisa realmente mora)
3. `SEMPRE_LER/GUIA_DE_CONTEUDO.md` (como adicionar armas, poderes, chefes, biomas, sprites e sons)
4. `SEMPRE_LER/CHECKLIST_TESTES_E_ERROS.md` (erros já ocorridos e como testar antes de entregar)

---

## Regras de Ouro (NUNCA violar)

1. **Edite os arquivos ativos, nunca crie pastas duplicadas vazias.**
   - Os tipos centrais ficam em `src/game/types.ts`.
   - As regras puras ficam em `src/game/rules.ts`.
   - Os catálogos ficam em `src/game/data/`.
   - **NÃO** crie cópias paralelas em `src/game/core/`, `src/game/armas/`, `src/game/poderes/`, `src/game/render/` ou `src/components/menu/` / `src/components/sprites/` sem migrar e remover completamente os antigos no mesmo passo.

2. **Não deixe código pela metade.**
   - Se `src/game/engine.ts` passar a usar um novo tipo, poder, arma, som, função ou campo no `HudSnapshot`, adicione-o imediatamente no módulo correspondente **na mesma alteração**.

3. **Mantenha a arquitetura desacoplada.**
   - A simulação e o loop `requestAnimationFrame` ficam isolados em `src/game/engine.ts`.
   - O React (`src/App.tsx` e `src/components/`) recebe apenas snapshots (`HudSnapshot`) em taxa controlada. Não mova o loop do jogo para componentes React nem chame `setState` a 60Hz.
   - Regras matemáticas e de progressão devem ficar como funções puras em `src/game/rules.ts` para serem testadas com `node:test`.

4. **Preserve o contrato de contagem dos testes (`src/game/rules.test.ts`).**
   - Valores atuais esperados pelos testes:
     - `200` criaturas
     - `22` armas
     - `20` trajes
     - `13` poderes
     - `8` biomas
     - `9` dificuldades
     - `10` chefes de onda (`WAVE_BOSSES`)
   - Se o pedido da I.A. alterar intencionalmente algum desses totais, atualize `src/game/rules.test.ts` junto.

5. **Preserve assets e configurações de build.**
   - Nunca remova o plugin `copy-unbundled-src-assets` em `vite.config.ts` (ele copia `src/assets` para `dist/src/assets`).
   - Imagens de sprite atlases ficam em `src/assets/images/`; áudios da trilha em `public/audio/`.
   - Não renomeie o projeto em `metadata.json`.

6. **Idioma e interface.**
   - A interface do jogo é em **português do Brasil (pt-BR)**.
   - Mantenha a estética Steampunk gótica em pixel art (`Cinzel`, `Manrope`, `JetBrains Mono`, Tailwind em `src/index.css`).

---

## Verificação Obrigatória Antes de Finalizar

Execute sempre os 3 comandos abaixo após qualquer alteração de código:

```bash
npm run lint
npm run build
npx --yes tsx --test src/game/rules.test.ts
```

Todos os 3 precisam terminar **sem erros**.
