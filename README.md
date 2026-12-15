# 🏰 Masmorra do M-1000 — Roguelike

> **Canvas + TypeScript + Vite** — roguelike completo e jogável no navegador:
> **5 andares gerados proceduralmente** (mesma seed = mesma masmorra), inimigos com
> **IA por busca em largura (BFS)**, chefão final, sistema de XP/níveis, itens,
> fog of war, minimapa, sons via WebAudio e recorde salvo localmente.

🔗 **Jogue agora:** https://m100-rose.github.io/masmorra-m1000/

## 🎮 Como jogar

| Ação | Como |
|---|---|
| Mover / atacar | **Setas** ou **WASD** (andar na direção do inimigo ataca) |
| Usar poção | **Q** ou botão 🧪 (cura 40% do HP, consome o turno) |
| Descer de andar | **Enter** ou botão ⬇️ sobre a escada 🪜 |
| Pausar | **P** |
| No celular | D-pad na tela + botões de poção |

Cada passo seu é um turno: os inimigos atacam se estiverem adjacentes, perseguem
você por BFS quando entram no alcance visual e perambulam quando estão longe.
Encontre a escada, desça os 5 andares e derrote o **Rei Slime 👑** no último.

## ⚙️ Sistemas do jogo

- **Geração procedural**: salas não sobrepostas ligadas por corredores (mapa 100%
  conectado, verificado por DFS nos testes), escada na sala mais distante e itens
  espalhados (🪙 ouro, 🎁 baú, 🧪 poções, 🗡️ espada, 🛡️ escudo).
- **Combate por turnos**: dano com variação ±20%, defesa que reduz o golpe,
  **críticos** de 15% (×1,8), XP com level-up (cura parcial, +ataque/defesa/HP máx).
- **Inimigos escalonados**: 🟢 slime, 👺 goblin, 💀 esqueleto e 👹 orc ficam mais
  fortes a cada andar; o chefão guarda a escada do 5º andar.
- **Fog of war + minimapa**: só os tiles explorados aparecem (vizinhos atenuados),
  com minimapa mostrando escada, inimigos próximos e sua posição.
- **Apresentação**: câmera suave, vinheta, partículas de hit/level/cura, tema de
  cores por andar, sons sintetizados com WebAudio (sem arquivos) e layout
  responsivo com D-pad para toque.
- **Recorde persistente** (`localStorage`): partidas, vitórias, maior andar/ouro/nível.

## 🚀 Como rodar

```bash
npm install
npm run dev     # desenvolvimento
npm test        # Vitest: RNG, conectividade, BFS, combate e motor do jogo
npm run build   # typecheck (tsc -b) + build de produção em dist/
```

## 🗂 Estrutura

```
src/
  lib/
    rng.ts          # RNG determinístico mulberry32 (seed reprodutível)
    dungeon.ts      # geração procedural de andares, salas, corredores e itens
    pathfinding.ts  # BFS: próximo passo dos inimigos
    combat.ts       # tipos de inimigo, dano/crítico, XP e cura
    engine.ts       # estado do jogo, turnos, IA, coleta de itens, descida de andar
    game.test.ts    # suíte Vitest (12 testes)
  main.ts           # Canvas/câmera/fog/partículas, HUD, minimapa, WebAudio, teclado/toque
  style.css
index.html          # telas inicial/pausa/fim, HUD, D-pad
```

Feito por [Kaike Guerlinguer (@M100-ROSE)](https://github.com/M100-ROSE) ·
deploy automático no GitHub Pages a cada push (testes + build no CI).
