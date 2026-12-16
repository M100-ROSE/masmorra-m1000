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
| Usar poção | **Q** ou botão 🧪 na HUD (cura 40 HP, até o máximo, consome o turno) |
| Descer de andar | **Enter** ou botão ⬇️ sobre a escada 🪜 |
| Pausar | **P** |
| No celular | D-pad na tela + botões de poção |

Cada passo seu é um turno: os inimigos atacam se estiverem adjacentes, perseguem
você por BFS quando entram no alcance visual e perambulam quando estão longe.
Encontre a escada, desça os 5 andares e derrote o **Rei Slime 👑** no último.

## ✨ Novidades

- **🏹 Arqueiro (inimigo à distância)**: aparece só a partir do **2º andar**
  (18% dos inimigos comuns daquele andar em diante — o 1º andar segue sem ele).
  É frágil (menos HP que qualquer inimigo corpo-a-corpo), mantém distância do
  herói (recua se você chegar a menos de 3 tiles, prefere ficar a ~4) e atira
  **flechas em linha reta** (até 6 tiles, sem parede/inimigo no caminho) a cada
  **3 turnos**. A flecha viaja **2 tiles por turno** — dá para sair da linha e
  desviar — e causa **6 de dano base** (antes de defesa, variação e crítico).
  No mapa ele é o 🏹 e, no minimapa, o ponto laranja.
- **🧪 Poção derrubada no chão**: inimigos derrotados têm **25% de chance** de
  derrubar uma poção onde caem (além das poções que já nascem nos andares).
  Pisar nela coleta para o inventário; a HUD mostra o contador. Use com **Q**
  (tecla), botão 🧪 da HUD ou botão 🧪 do D-pad no celular: cura **40 HP**
  sem passar do máximo e consome o turno. Poção vazia/HP cheio não gasta nada.

## ⚙️ Sistemas do jogo

- **Geração procedural**: salas não sobrepostas ligadas por corredores (mapa 100%
  conectado, verificado por DFS nos testes), escada na sala mais distante e itens
  espalhados (🪙 ouro, 🎁 baú, 🧪 poções, 🗡️ espada, 🛡️ escudo).
- **Combate por turnos**: dano com variação ±20%, defesa que reduz o golpe,
  **críticos** de 15% (×1,8), XP com level-up (cura parcial, +ataque/defesa/HP máx).
- **Inimigos escalonados**: 🟢 slime, 👺 goblin, 💀 esqueleto, 👹 orc e 🏹 arqueiro
  (a partir do 2º andar) ficam mais fortes a cada andar; o chefão guarda a
  escada do 5º andar.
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
npm test        # Vitest: RNG, conectividade, BFS, combate, arqueiro, poções e motor do jogo
npm run build   # typecheck (tsc -b) + build de produção em dist/
```

## 🗂 Estrutura

```
src/
  lib/
    rng.ts          # RNG determinístico mulberry32 (seed reprodutível)
    dungeon.ts      # geração procedural de andares, salas, corredores e itens
    pathfinding.ts  # BFS: próximo passo dos inimigos
    archer.ts       # lógica pura do arqueiro: distância/recarga/tiro e constantes
    combat.ts       # tipos de inimigo, dano/crítico, XP, cura e drop de poção
    engine.ts       # estado do jogo, turnos, IA (incl. arqueiro/flechas), itens, descida de andar
    game.test.ts    # suíte Vitest (18 testes)
  main.ts           # Canvas/câmera/fog/partículas, HUD, minimapa, WebAudio, teclado/toque
  style.css
index.html          # telas inicial/pausa/fim, HUD, D-pad
```

Feito por [Kaike Guerlinguer (@M100-ROSE)](https://github.com/M100-ROSE) ·
deploy automático no GitHub Pages a cada push (testes + build no CI).
