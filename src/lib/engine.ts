import {
  ANDAR_FINAL,
  ehChao,
  gerarMasmorra,
  type Item,
  type Masmorra,
  type Ponto,
} from './dungeon'
import { Aleatorio } from './rng'
import {
  calcularDano,
  criarInimigo,
  CURA_POCAO,
  curar,
  deveDroparPocao,
  tipoAleatorio,
  xpNecessario,
  type Inimigo,
} from './combat'
import {
  COOLDOWN_TIRO_ARQUEIRO,
  DANO_PROJETIL_ARQUEIRO,
  VELOCIDADE_PROJETIL_ARQUEIRO,
  decidirArqueiro,
  direcaoDoTiro,
} from './archer'
import { chavePonto, distanciaManhattan, proximoPasso } from './pathfinding'

export interface Jogador extends Ponto {
  hp: number
  hpMax: number
  ataque: number
  defesa: number
  nivel: number
  xp: number
  ouro: number
  pocoes: number
  espadas: number
  escudos: number
}

/** Flecha em voo: avança em linha reta, VELOCIDADE_PROJETIL_ARQUEIRO tiles por turno. */
export interface Projetil extends Ponto {
  dx: number
  dy: number
  dano: number
  origemId: number
}

export interface EstadoJogo {
  seed: number
  rng: Aleatorio
  masmorra: Masmorra
  itens: Item[]
  jogador: Jogador
  inimigos: Inimigo[]
  projeteis: Projetil[]
  turno: number
  /** Tiles já vistos (fog of war): "x,y" */
  explorados: Set<string>
  mensagens: string[]
  venceu: boolean
  morreu: boolean
  proximoIdInimigo: number
}

const RAIO_VISAO = 7
const DIRECOES: readonly Ponto[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]

function registrar(estado: EstadoJogo, mensagem: string): void {
  estado.mensagens.push(mensagem)
  if (estado.mensagens.length > 40) estado.mensagens.shift()
}

export function atualizarVisao(estado: EstadoJogo): void {
  const { x, y } = estado.jogador
  for (let dy = -RAIO_VISAO; dy <= RAIO_VISAO; dy += 1) {
    for (let dx = -RAIO_VISAO; dx <= RAIO_VISAO; dx += 1) {
      if (Math.abs(dx) + Math.abs(dy) > RAIO_VISAO) continue
      const tx = x + dx
      const ty = y + dy
      if (tx < 0 || dy + y < 0) continue
      if (tx >= estado.masmorra.largura || ty >= estado.masmorra.altura) continue
      estado.explorados.add(`${tx},${ty}`)
    }
  }
}

export function inimigoNaPosicao(estado: EstadoJogo, x: number, y: number): Inimigo | null {
  return estado.inimigos.find((i) => i.hp > 0 && i.x === x && i.y === y) ?? null
}

export function itemNaPosicao(estado: EstadoJogo, x: number, y: number): Item | null {
  return estado.itens.find((i) => i.x === x && i.y === y) ?? null
}

export function estaNaEscada(estado: EstadoJogo): boolean {
  return (
    estado.jogador.x === estado.masmorra.escada.x &&
    estado.jogador.y === estado.masmorra.escada.y
  )
}

function gerarInimigosDoAndar(estado: EstadoJogo): Inimigo[] {
  const { masmorra, rng, jogador } = estado
  const quantidade = 5 + masmorra.piso * 2
  const ocupados = new Set<string>([
    chavePonto(masmorra.inicio),
    chavePonto(masmorra.escada),
    ...masmorra.itens.map(chavePonto),
  ])
  const inimigos: Inimigo[] = []

  for (let i = 0; i < quantidade; i += 1) {
    let ponto: Ponto | null = null
    for (let tentativa = 0; tentativa < 160 && !ponto; tentativa += 1) {
      const sala = rng.escolher(masmorra.salas)
      const candidato = {
        x: rng.int(sala.x, sala.x + sala.largura - 1),
        y: rng.int(sala.y, sala.y + sala.altura - 1),
      }
      if (ocupados.has(chavePonto(candidato))) continue
      if (distanciaManhattan(candidato, jogador) <= 4) continue
      ponto = candidato
    }
    if (!ponto) continue
    ocupados.add(chavePonto(ponto))
    inimigos.push(
      criarInimigo(tipoAleatorio(masmorra.piso, rng), masmorra.piso, ponto, rng, estado.proximoIdInimigo++),
    )
  }

  if (masmorra.chefao) {
    inimigos.push(
      criarInimigo('chefao', masmorra.piso, masmorra.chefao, rng, estado.proximoIdInimigo++),
    )
  }
  return inimigos
}

function montarAndar(estado: EstadoJogo, piso: number): void {
  const seedAndar = (estado.seed + piso * 7919) >>> 0
  estado.masmorra = gerarMasmorra(piso, seedAndar, estado.masmorra.largura, estado.masmorra.altura)
  estado.itens = [...estado.masmorra.itens]
  estado.jogador.x = estado.masmorra.inicio.x
  estado.jogador.y = estado.masmorra.inicio.y
  estado.explorados = new Set<string>()
  estado.projeteis = []
  atualizarVisao(estado)
  estado.inimigos = gerarInimigosDoAndar(estado)
}

/** Cria uma nova partida determinística a partir da seed. */
export function novoJogo(seed: number): EstadoJogo {
  const rng = new Aleatorio(seed)
  const estado: EstadoJogo = {
    seed,
    rng,
    masmorra: gerarMasmorra(1, (seed + 7919) >>> 0),
    itens: [],
    jogador: {
      x: 0,
      y: 0,
      hp: 30,
      hpMax: 30,
      ataque: 6,
      defesa: 1,
      nivel: 1,
      xp: 0,
      ouro: 0,
      pocoes: 1,
      espadas: 0,
      escudos: 0,
    },
    inimigos: [],
    projeteis: [],
    turno: 0,
    explorados: new Set<string>(),
    mensagens: [],
    venceu: false,
    morreu: false,
    proximoIdInimigo: 1,
  }
  estado.jogador.x = estado.masmorra.inicio.x
  estado.jogador.y = estado.masmorra.inicio.y
  estado.itens = [...estado.masmorra.itens]
  atualizarVisao(estado)
  estado.inimigos = gerarInimigosDoAndar(estado)
  registrar(estado, `Andar ${estado.masmorra.piso}/${ANDAR_FINAL}: encontre a escada 🪜 e desça!`)
  return estado
}

function ganharXp(estado: EstadoJogo, quantidade: number): void {
  const jogador = estado.jogador
  jogador.xp += quantidade
  while (jogador.xp >= xpNecessario(jogador.nivel)) {
    jogador.xp -= xpNecessario(jogador.nivel)
    jogador.nivel += 1
    jogador.hpMax += 10
    jogador.ataque += 2
    jogador.defesa += 1
    curar(jogador, Math.floor(jogador.hpMax * 0.5))
    registrar(estado, `⭐ Nível ${jogador.nivel}! Ataque e defesa aumentaram.`)
  }
}

function coletarItem(estado: EstadoJogo, item: Item): void {
  const jogador = estado.jogador
  switch (item.tipo) {
    case 'ouro':
      jogador.ouro += item.valor
      registrar(estado, `🪙 +${item.valor} de ouro`)
      break
    case 'bau':
      jogador.ouro += item.valor
      registrar(estado, `🎁 Baú aberto: +${item.valor} de ouro!`)
      break
    case 'pocao':
      jogador.pocoes += 1
      registrar(estado, '🧪 Poção coletada (use com Q)')
      break
    case 'espada':
      jogador.espadas += 1
      jogador.ataque += 3
      registrar(estado, '🗡️ Espada! Ataque +3')
      break
    case 'escudo':
      jogador.escudos += 1
      jogador.defesa += 2
      registrar(estado, '🛡️ Escudo! Defesa +2')
      break
  }
  estado.itens = estado.itens.filter((i) => i !== item)
}

/** Tile da poção derrubada: o do inimigo ou um vizinho livre, nesta ordem. */
function tileParaDropPocao(estado: EstadoJogo, alvo: Inimigo): Ponto | null {
  const candidatos: Ponto[] = [
    { x: alvo.x, y: alvo.y },
    ...DIRECOES.map((d) => ({ x: alvo.x + d.x, y: alvo.y + d.y })),
  ]
  for (const candidato of candidatos) {
    if (!ehChao(estado.masmorra, candidato.x, candidato.y)) continue
    if (candidato.x === estado.jogador.x && candidato.y === estado.jogador.y) continue
    if (inimigoNaPosicao(estado, candidato.x, candidato.y)) continue
    if (itemNaPosicao(estado, candidato.x, candidato.y)) continue
    return candidato
  }
  return null
}

function atacarInimigo(estado: EstadoJogo, alvo: Inimigo): void {
  const { dano, critico } = calcularDano(estado.jogador.ataque, alvo.defesa, estado.rng)
  alvo.hp -= dano
  registrar(
    estado,
    critico
      ? `💥 Crítico! ${alvo.nome} sofreu ${dano} de dano`
      : `⚔️ Você acertou ${alvo.nome} (${dano} de dano)`,
  )
  if (alvo.hp > 0) return

  registrar(estado, `☠️ ${alvo.nome} derrotado! +${alvo.xp} XP, +${alvo.ouro} 🪙`)
  estado.jogador.ouro += alvo.ouro
  ganharXp(estado, alvo.xp)
  estado.inimigos = estado.inimigos.filter((i) => i !== alvo)

  if (deveDroparPocao(estado.rng)) {
    const destino = tileParaDropPocao(estado, alvo)
    if (destino) {
      estado.itens.push({ ...destino, tipo: 'pocao', valor: 0 })
      registrar(estado, '🧪 O inimigo derrubou uma poção no chão!')
    }
  }
  if (alvo.tipo === 'chefao') {
    estado.venceu = true
    registrar(estado, '🏆 O Rei Slime caiu! Você conquistou a Masmorra do M-1000!')
  }
}

/** Linha reta arqueiro→jogador sem parede ou outro inimigo no caminho. */
function linhaDeTiroLivre(estado: EstadoJogo, arqueiro: Inimigo): boolean {
  const direcao = direcaoDoTiro(arqueiro, estado.jogador)
  if (!direcao) return false
  let x = arqueiro.x + direcao.x
  let y = arqueiro.y + direcao.y
  while (!(x === estado.jogador.x && y === estado.jogador.y)) {
    if (!ehChao(estado.masmorra, x, y)) return false
    if (inimigoNaPosicao(estado, x, y)) return false
    x += direcao.x
    y += direcao.y
  }
  return true
}

/** Vizinho livre que mais afasta o arqueiro do jogador (só vale se afastar). */
function passoParaLonge(estado: EstadoJogo, arqueiro: Inimigo): Ponto | null {
  const jogador = estado.jogador
  let melhor: Ponto | null = null
  let melhorDistancia = distanciaManhattan(arqueiro, jogador)
  for (const direcao of DIRECOES) {
    const candidato = { x: arqueiro.x + direcao.x, y: arqueiro.y + direcao.y }
    if (!ehChao(estado.masmorra, candidato.x, candidato.y)) continue
    if (candidato.x === jogador.x && candidato.y === jogador.y) continue
    if (inimigoNaPosicao(estado, candidato.x, candidato.y)) continue
    const distancia = distanciaManhattan(candidato, jogador)
    if (distancia > melhorDistancia) {
      melhor = candidato
      melhorDistancia = distancia
    }
  }
  return melhor
}

/** Executa a decisão pura do arqueiro: atirar (cria projétil), recuar, aproximar ou manter. */
function turnoArqueiro(estado: EstadoJogo, arqueiro: Inimigo): void {
  const jogador = estado.jogador
  arqueiro.recargaTiro = Math.max(0, arqueiro.recargaTiro - 1)
  const decisao = decidirArqueiro(arqueiro, jogador, arqueiro.recargaTiro, linhaDeTiroLivre(estado, arqueiro))

  switch (decisao.acao) {
    case 'atirar': {
      if (!decisao.direcaoTiro) return
      estado.projeteis.push({
        x: arqueiro.x,
        y: arqueiro.y,
        dx: decisao.direcaoTiro.x,
        dy: decisao.direcaoTiro.y,
        dano: DANO_PROJETIL_ARQUEIRO,
        origemId: arqueiro.id,
      })
      arqueiro.recargaTiro = COOLDOWN_TIRO_ARQUEIRO
      registrar(estado, `🏹 ${arqueiro.nome} atirou uma flecha!`)
      return
    }
    case 'recuar': {
      const passo = passoParaLonge(estado, arqueiro)
      if (passo) {
        arqueiro.x = passo.x
        arqueiro.y = passo.y
      }
      return
    }
    case 'aproximar': {
      const ocupados = new Set(estado.inimigos.filter((i) => i !== arqueiro).map(chavePonto))
      const passo = proximoPasso(arqueiro, jogador, (x, y) =>
        ehChao(estado.masmorra, x, y) && !ocupados.has(`${x},${y}`),
      )
      if (
        passo &&
        !(passo.x === jogador.x && passo.y === jogador.y) &&
        !inimigoNaPosicao(estado, passo.x, passo.y)
      ) {
        arqueiro.x = passo.x
        arqueiro.y = passo.y
      }
      return
    }
    case 'manter':
      return
  }
}

/** Avança as flechas em voo; ao alcançar o jogador, aplica dano e remove o projétil. */
function moverProjeteis(estado: EstadoJogo): void {
  const jogador = estado.jogador
  const restantes: Projetil[] = []
  for (const projetil of estado.projeteis) {
    let ativo = true
    for (let passo = 0; passo < VELOCIDADE_PROJETIL_ARQUEIRO && ativo; passo += 1) {
      const nx = projetil.x + projetil.dx
      const ny = projetil.y + projetil.dy
      if (!ehChao(estado.masmorra, nx, ny)) {
        ativo = false
        break
      }
      projetil.x = nx
      projetil.y = ny
      if (nx === jogador.x && ny === jogador.y) {
        const { dano, critico } = calcularDano(projetil.dano, jogador.defesa, estado.rng)
        jogador.hp -= dano
        registrar(
          estado,
          critico
            ? `💥 Flecha CRÍTICA do arqueiro! -${dano} HP`
            : `🏹 Flecha do arqueiro acertou você (-${dano} HP)`,
        )
        ativo = false
        if (jogador.hp <= 0) {
          jogador.hp = 0
          estado.morreu = true
          registrar(estado, '💀 Você caiu na masmorra...')
          estado.projeteis = restantes
          return
        }
      }
    }
    if (ativo) restantes.push(projetil)
  }
  estado.projeteis = restantes
}

/**
 * Turno dos inimigos: flechas voam primeiro; arqueiros agem pela decisão pura;
 * os demais atacam se adjacentes, perseguem por BFS se perto, andam à toa se longe.
 */
export function turnoInimigos(estado: EstadoJogo): void {
  if (estado.morreu || estado.venceu) return
  moverProjeteis(estado)
  if (estado.morreu || estado.venceu) return
  const jogador = estado.jogador

  for (const inimigo of estado.inimigos) {
    if (inimigo.hp <= 0) continue
    const distancia = distanciaManhattan(inimigo, jogador)

    if (inimigo.tipo === 'arqueiro' && distancia <= inimigo.alcance) {
      turnoArqueiro(estado, inimigo)
      continue
    }

    if (distancia <= 1) {
      const { dano, critico } = calcularDano(inimigo.ataque, jogador.defesa, estado.rng)
      jogador.hp -= dano
      registrar(
        estado,
        critico
          ? `💥 ${inimigo.nome} acertou um CRÍTICO! -${dano} HP`
          : `${inimigo.nome} atacou você (-${dano} HP)`,
      )
      if (jogador.hp <= 0) {
        jogador.hp = 0
        estado.morreu = true
        registrar(estado, '💀 Você caiu na masmorra...')
        return
      }
      continue
    }

    if (distancia <= inimigo.alcance) {
      const ocupados = new Set(estado.inimigos.filter((i) => i !== inimigo).map(chavePonto))
      const passo = proximoPasso(inimigo, jogador, (x, y) =>
        ehChao(estado.masmorra, x, y) && !ocupados.has(`${x},${y}`),
      )
      if (
        passo &&
        !(passo.x === jogador.x && passo.y === jogador.y) &&
        !inimigoNaPosicao(estado, passo.x, passo.y)
      ) {
        inimigo.x = passo.x
        inimigo.y = passo.y
      }
      continue
    }

    if (estado.rng.chance(0.3)) {
      const direcao = estado.rng.escolher(DIRECOES)
      const nx = inimigo.x + direcao.x
      const ny = inimigo.y + direcao.y
      if (
        ehChao(estado.masmorra, nx, ny) &&
        !inimigoNaPosicao(estado, nx, ny) &&
        !(nx === jogador.x && ny === jogador.y)
      ) {
        inimigo.x = nx
        inimigo.y = ny
      }
    }
  }
}

function aposAcao(estado: EstadoJogo): void {
  estado.turno += 1
  atualizarVisao(estado)
  if (!estado.venceu && !estado.morreu) turnoInimigos(estado)
  atualizarVisao(estado)
}

/**
 * Move o jogador (dx, dy) com 1 tile. Se houver inimigo no destino, ataca
 * em vez de andar. Parede/outros bloqueios não consomem turno.
 * Retorna true se algo aconteceu.
 */
export function moverJogador(estado: EstadoJogo, dx: number, dy: number): boolean {
  if (estado.morreu || estado.venceu) return false
  const jogador = estado.jogador
  const nx = jogador.x + dx
  const ny = jogador.y + dy

  const alvo = inimigoNaPosicao(estado, nx, ny)
  if (alvo) {
    atacarInimigo(estado, alvo)
    aposAcao(estado)
    return true
  }
  if (!ehChao(estado.masmorra, nx, ny)) return false

  jogador.x = nx
  jogador.y = ny
  const item = itemNaPosicao(estado, nx, ny)
  if (item) coletarItem(estado, item)
  if (estaNaEscada(estado) && estado.masmorra.piso < ANDAR_FINAL) {
    registrar(estado, '🪜 Escada! Pressione Enter ou Descer para o próximo andar.')
  }
  aposAcao(estado)
  return true
}

/** Usa uma poção (cura CURA_POCAO de HP, até o máximo) e consome o turno. */
export function usarPocao(estado: EstadoJogo): boolean {
  if (estado.morreu || estado.venceu) return false
  const jogador = estado.jogador
  if (jogador.pocoes <= 0 || jogador.hp >= jogador.hpMax) return false
  jogador.pocoes -= 1
  const curado = curar(jogador, CURA_POCAO)
  registrar(estado, `🧪 Poção usada: +${curado} HP`)
  aposAcao(estado)
  return true
}

/** Desce para o próximo andar (precisa estar sobre a escada). */
export function descerAndar(estado: EstadoJogo): boolean {
  if (estado.morreu || estado.venceu) return false
  if (estado.masmorra.piso >= ANDAR_FINAL || !estaNaEscada(estado)) return false
  const proximo = estado.masmorra.piso + 1
  montarAndar(estado, proximo)
  curar(estado.jogador, 5)
  registrar(estado, `⬇️ Andar ${proximo}/${ANDAR_FINAL} — cuidado redobrado!`)
  return true
}
