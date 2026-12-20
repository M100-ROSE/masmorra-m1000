import { describe, expect, it } from 'vitest'
import { Aleatorio } from './rng'
import { ANDAR_FINAL, ehChao, gerarMasmorra } from './dungeon'
import { proximoPasso, distanciaManhattan } from './pathfinding'
import {
  calcularDano,
  CHANCE_DROP_POCAO,
  criarInimigo,
  CURA_POCAO,
  deveDroparPocao,
  tipoAleatorio,
  xpNecessario,
} from './combat'
import {
  COOLDOWN_TIRO_ARQUEIRO,
  DANO_PROJETIL_ARQUEIRO,
  DISTANCIA_MINIMA_ARQUEIRO,
  PROPORCAO_ARQUEIRO,
  decidirArqueiro,
  direcaoDoTiro,
} from './archer'
import {
  descerAndar,
  estaNaEscada,
  moverJogador,
  novoJogo,
  turnoInimigos,
  usarPocao,
  type EstadoJogo,
} from './engine'

/** DFS verificando que todo tile de chão é alcançável a partir do início. */
function todosAlcancaveis(seed: number, piso = 1): boolean {
  const m = gerarMasmorra(piso, seed)
  const vistos = new Set<string>([`${m.inicio.x},${m.inicio.y}`])
  const fila = [m.inicio]
  while (fila.length) {
    const atual = fila.pop()!
    for (const d of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]) {
      const nx = atual.x + d.x
      const ny = atual.y + d.y
      const chave = `${nx},${ny}`
      if (!ehChao(m, nx, ny) || vistos.has(chave)) continue
      vistos.add(chave)
      fila.push({ x: nx, y: ny })
    }
  }
  for (let y = 0; y < m.altura; y += 1) {
    for (let x = 0; x < m.largura; x += 1) {
      if (ehChao(m, x, y) && !vistos.has(`${x},${y}`)) return false
    }
  }
  return vistos.has(`${m.escada.x},${m.escada.y}`)
}

describe('RNG determinístico', () => {
  it('mesma seed produz a mesma sequência', () => {
    const a = new Aleatorio(42)
    const b = new Aleatorio(42)
    const seqA = Array.from({ length: 8 }, () => a.int(1, 100))
    const seqB = Array.from({ length: 8 }, () => b.int(1, 100))
    expect(seqA).toEqual(seqB)
    expect(seqA.every((n) => n >= 1 && n <= 100)).toBe(true)
  })
})

describe('geração procedural da masmorra', () => {
  it('todos os andares são totalmente conectados (escada alcançável)', () => {
    for (const seed of [7, 123, 9999, 20261215]) {
      expect(todosAlcancaveis(seed)).toBe(true)
    }
    expect(todosAlcancaveis(555, ANDAR_FINAL)).toBe(true)
  })

  it('mesma seed = mesma masmorra; chefão só no último andar', () => {
    const a = gerarMasmorra(3, 4242)
    const b = gerarMasmorra(3, 4242)
    expect(a.tiles).toEqual(b.tiles)
    expect(a.escada).toEqual(b.escada)
    expect(a.itens).toEqual(b.itens)
    expect(a.chefao).toBeNull()

    const ultimo = gerarMasmorra(ANDAR_FINAL, 4242)
    expect(ultimo.chefao).not.toBeNull()
    expect(ehChao(ultimo, ultimo.chefao!.x, ultimo.chefao!.y)).toBe(true)
  })

  it('coloca itens variados sobre chão livre', () => {
    const m = gerarMasmorra(2, 77)
    const tipos = new Set(m.itens.map((i) => i.tipo))
    expect(m.itens.length).toBeGreaterThanOrEqual(10)
    expect(tipos.has('ouro')).toBe(true)
    expect(tipos.has('pocao')).toBe(true)
    expect(tipos.has('espada')).toBe(true)
    for (const item of m.itens) expect(ehChao(m, item.x, item.y)).toBe(true)
  })
})

describe('BFS (proximoPasso)', () => {
  it('acha o caminho contornando paredes e falha quando inalcançável', () => {
    const aberto = (x: number, y: number) => x >= 0 && x <= 4 && y >= 0 && y <= 4 && !(x === 2 && y !== 4)
    const passo = proximoPasso({ x: 0, y: 0 }, { x: 4, y: 0 }, aberto)
    expect(passo).not.toBeNull()
    expect(distanciaManhattan({ x: 0, y: 0 }, passo!)).toBe(1)

    const fechado = (x: number, y: number) => x >= 0 && x <= 2 && y >= 0 && y <= 2 && x !== 1
    expect(proximoPasso({ x: 0, y: 0 }, { x: 2, y: 0 }, fechado)).toBeNull()
    expect(proximoPasso({ x: 1, y: 1 }, { x: 1, y: 1 }, () => true)).toBeNull()
  })
})

describe('combate', () => {
  it('dano mínimo é 1 mesmo com defesa alta; chefão é muito mais forte que slime', () => {
    const rng = new Aleatorio(9)
    for (let i = 0; i < 30; i += 1) {
      expect(calcularDano(2, 99, rng).dano).toBeGreaterThanOrEqual(1)
    }
    const slime = criarInimigo('slime', 1, { x: 0, y: 0 }, new Aleatorio(1), 1)
    const chefao = criarInimigo('chefao', ANDAR_FINAL, { x: 0, y: 0 }, new Aleatorio(1), 2)
    expect(chefao.hpMax).toBeGreaterThan(slime.hpMax * 4)
    expect(chefao.xp).toBeGreaterThan(slime.xp)
    expect(xpNecessario(5)).toBeGreaterThan(xpNecessario(1))
  })
})

describe('arqueiro (lógica pura)', () => {
  const jogador = { x: 0, y: 0 }

  it('mantém distância, recua perto e só atira alinhado, com linha livre e sem recarga', () => {
    // Alinhado a 4 tiles, sem recarga e com linha livre: atira na direção do jogador.
    const tiro = decidirArqueiro({ x: 4, y: 0 }, jogador, 0, true)
    expect(tiro.acao).toBe('atirar')
    expect(tiro.podeAtirar).toBe(true)
    expect(tiro.direcaoTiro).toEqual({ x: -1, y: 0 })

    // Em recarga ou sem linha livre: não atira e mantém a distância preferida.
    expect(decidirArqueiro({ x: 4, y: 0 }, jogador, COOLDOWN_TIRO_ARQUEIRO, true)).toMatchObject({
      acao: 'manter',
      podeAtirar: false,
    })
    expect(decidirArqueiro({ x: 4, y: 0 }, jogador, 0, false)).toMatchObject({
      acao: 'manter',
      podeAtirar: false,
    })

    // Perto demais (inclusive adjacente): recua em vez de atirar.
    expect(decidirArqueiro({ x: DISTANCIA_MINIMA_ARQUEIRO - 1, y: 0 }, jogador, 0, true)).toMatchObject({
      acao: 'recuar',
      podeAtirar: false,
    })
    expect(decidirArqueiro({ x: 1, y: 0 }, jogador, 0, true).acao).toBe('recuar')

    // Longe demais para o tiro ou fora do alinhamento: aproxima-se.
    expect(decidirArqueiro({ x: 7, y: 0 }, jogador, 0, true)).toMatchObject({
      acao: 'aproximar',
      podeAtirar: false,
    })
    expect(decidirArqueiro({ x: 4, y: 2 }, jogador, 0, true).acao).toBe('aproximar')
    expect(direcaoDoTiro({ x: 3, y: 5 }, { x: 3, y: 1 })).toEqual({ x: 0, y: -1 })
    expect(direcaoDoTiro({ x: 3, y: 5 }, { x: 4, y: 1 })).toBeNull()
  })

  it('surge só do 2º andar em diante e é mais frágil que os corpo-a-corpo', () => {
    const rngComSorteio = (valor: number) => ({ next: () => valor }) as unknown as Aleatorio
    expect(tipoAleatorio(1, rngComSorteio(0.05))).not.toBe('arqueiro')
    expect(tipoAleatorio(2, rngComSorteio(PROPORCAO_ARQUEIRO - 0.01))).toBe('arqueiro')
    expect(tipoAleatorio(2, rngComSorteio(0.99))).not.toBe('arqueiro')

    const arqueiro = criarInimigo('arqueiro', 1, { x: 0, y: 0 }, new Aleatorio(1), 1)
    const slime = criarInimigo('slime', 1, { x: 0, y: 0 }, new Aleatorio(1), 2)
    const goblin = criarInimigo('goblin', 1, { x: 0, y: 0 }, new Aleatorio(1), 3)
    expect(arqueiro.hpMax).toBeLessThan(slime.hpMax)
    expect(arqueiro.hpMax).toBeLessThan(goblin.hpMax)
    expect(arqueiro.simbolo).toBe('A')
  })

  it('na engine: atira por cooldown, a flecha viaja e acerta; perto demais, ele recua', () => {
    const estado = novoJogo(123)
    const j = estado.jogador
    for (let x = j.x; x <= j.x + 4; x += 1) estado.masmorra.tiles[j.y]![x] = 'chao'
    const arqueiro = criarInimigo('arqueiro', 2, { x: j.x + 4, y: j.y }, new Aleatorio(5), 900)
    estado.inimigos = [arqueiro]
    estado.projeteis = []
    const hpAntes = j.hp

    turnoInimigos(estado)
    expect(estado.projeteis).toHaveLength(1)
    expect(estado.projeteis[0]).toMatchObject({ dx: -1, dy: 0, dano: DANO_PROJETIL_ARQUEIRO })
    expect(arqueiro.recargaTiro).toBe(COOLDOWN_TIRO_ARQUEIRO)
    expect(arqueiro).toMatchObject({ x: j.x + 4, y: j.y })

    // Turno seguinte: a flecha avança 2 tiles e o arqueiro não atira de novo (recarga).
    turnoInimigos(estado)
    expect(estado.projeteis).toHaveLength(1)
    expect(estado.projeteis[0]).toMatchObject({ x: j.x + 2, y: j.y })

    // Turno seguinte: a flecha alcança o jogador e aplica dano.
    turnoInimigos(estado)
    expect(estado.projeteis).toHaveLength(0)
    expect(j.hp).toBeLessThan(hpAntes)

    // Adjacente/perto demais: recua para manter distância (sem ataque corpo-a-corpo).
    arqueiro.x = j.x + 2
    arqueiro.y = j.y
    turnoInimigos(estado)
    expect(Math.abs(arqueiro.x - j.x) + Math.abs(arqueiro.y - j.y)).toBeGreaterThanOrEqual(
      DISTANCIA_MINIMA_ARQUEIRO,
    )
  })
})

describe('poção de cura: drop e uso', () => {
  it('drop é determinístico com RNG injetado e usa a chance de 25%', () => {
    expect(CHANCE_DROP_POCAO).toBe(0.25)
    let probabilidadeVista = -1
    const rngComSorteio = (valor: number) => ({
      chance: (p: number) => {
        probabilidadeVista = p
        return valor < p
      },
    })
    expect(deveDroparPocao(rngComSorteio(0.1))).toBe(true)
    expect(deveDroparPocao(rngComSorteio(0.24))).toBe(true)
    expect(deveDroparPocao(rngComSorteio(0.25))).toBe(false)
    expect(deveDroparPocao(rngComSorteio(0.9))).toBe(false)
    expect(probabilidadeVista).toBe(CHANCE_DROP_POCAO)
  })

  it('inimigo derruba a poção no chão e pisar nela vai para o inventário', () => {
    const estado = novoJogo(77)
    const slime = estado.inimigos[0]!
    slime.x = estado.jogador.x + 1
    slime.y = estado.jogador.y
    slime.hp = 1
    estado.masmorra.tiles[slime.y]![slime.x] = 'chao'
    estado.inimigos = [slime]
    estado.itens = []
    estado.rng = {
      chance: () => true,
      next: () => 0.5,
      int: (minimo: number) => minimo,
      escolher: (itens: readonly string[]) => itens[0]!,
    } as unknown as Aleatorio
    const pocoesAntes = estado.jogador.pocoes

    expect(moverJogador(estado, 1, 0)).toBe(true) // mata o slime
    expect(estado.jogador.pocoes).toBe(pocoesAntes) // drop ainda está no chão
    expect(estado.itens).toEqual([{ x: slime.x, y: slime.y, tipo: 'pocao', valor: 0 }])

    expect(moverJogador(estado, 1, 0)).toBe(true) // pisa na poção
    expect(estado.jogador.pocoes).toBe(pocoesAntes + 1)
    expect(estado.itens).toHaveLength(0)
  })

  it('usar poção cura 40 HP até o teto e não consome quando vazia ou cheia', () => {
    const estado = novoJogo(64)
    estado.inimigos = []
    estado.projeteis = []
    estado.jogador.hpMax = 100
    expect(CURA_POCAO).toBe(40)

    estado.jogador.hp = 10
    estado.jogador.pocoes = 1
    expect(usarPocao(estado)).toBe(true)
    expect(estado.jogador.hp).toBe(10 + CURA_POCAO)
    expect(estado.jogador.pocoes).toBe(0)

    // Vazia: nada acontece (nem consome turno).
    const turno = estado.turno
    expect(usarPocao(estado)).toBe(false)
    expect(estado.jogador.hp).toBe(10 + CURA_POCAO)
    expect(estado.turno).toBe(turno)

    // Perto do teto: cura só até o máximo e consome a poção.
    estado.jogador.hp = 95
    estado.jogador.pocoes = 1
    expect(usarPocao(estado)).toBe(true)
    expect(estado.jogador.hp).toBe(estado.jogador.hpMax)
    expect(estado.jogador.pocoes).toBe(0)

    // Cheia: não desperdiça.
    estado.jogador.pocoes = 1
    expect(usarPocao(estado)).toBe(false)
    expect(estado.jogador.pocoes).toBe(1)
  })
})

describe('motor do jogo', () => {
  it('nova partida: jogador na sala inicial, inimigos no mapa e visão marcada', () => {
    const estado = novoJogo(2026)
    expect(estado.jogador).toMatchObject({ x: estado.masmorra.inicio.x, y: estado.masmorra.inicio.y })
    expect(estado.jogador.hp).toBe(estado.jogador.hpMax)
    expect(estado.inimigos.length).toBeGreaterThan(0)
    expect(estado.explorados.has(`${estado.jogador.x},${estado.jogador.y}`)).toBe(true)
  })

  it('andar para tile de chão consome turno; parede não consome', () => {
    const estado = novoJogo(31)
    const dirs = [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]
    const livre = dirs.find((d) => ehChao(estado.masmorra, estado.jogador.x + d.x, estado.jogador.y + d.y) &&
      !estado.inimigos.some((i) => i.x === estado.jogador.x + d.x && i.y === estado.jogador.y + d.y))
    expect(livre).toBeDefined()
    const turno = estado.turno
    expect(moverJogador(estado, livre!.x, livre!.y)).toBe(true)
    expect(estado.turno).toBe(turno + 1)

    const parede = dirs.find((d) => !ehChao(estado.masmorra, estado.jogador.x + d.x, estado.jogador.y + d.y))
    if (parede) {
      const turno2 = estado.turno
      expect(moverJogador(estado, parede.x, parede.y)).toBe(false)
      expect(estado.turno).toBe(turno2)
    }
  })

  it('atacar inimigo adjacente mata, concede XP/ouro e remove do mapa', () => {
    const estado = novoJogo(88)
    const slime = estado.inimigos[0]!
    slime.x = estado.jogador.x + 1
    slime.y = estado.jogador.y
    slime.hp = 1
    const ouroAntes = estado.jogador.ouro
    const nivelAntes = estado.jogador.nivel
    expect(moverJogador(estado, 1, 0)).toBe(true)
    expect(estado.inimigos.some((i) => i.id === slime.id)).toBe(false)
    expect(estado.jogador.ouro).toBeGreaterThanOrEqual(ouroAntes + slime.ouro)
    expect(estado.jogador.nivel).toBeGreaterThanOrEqual(nivelAntes)
  })

  it('inimigo adjacente acerta o jogador no turno dele', () => {
    const estado = novoJogo(15)
    const goblin = estado.inimigos[0]!
    goblin.x = estado.jogador.x + 1
    goblin.y = estado.jogador.y
    const hpAntes = estado.jogador.hp
    turnoInimigos(estado)
    expect(estado.jogador.hp).toBeLessThan(hpAntes)
  })

  it('coleta ouro ao pisar no tile e usa poção para curar', () => {
    const estado = novoJogo(64)
    const destino = [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]
      .map((d) => ({ x: estado.jogador.x + d.x, y: estado.jogador.y + d.y }))
      .find((p) => ehChao(estado.masmorra, p.x, p.y) && !estado.inimigos.some((i) => i.x === p.x && i.y === p.y))!
    estado.itens = [{ x: destino.x, y: destino.y, tipo: 'ouro', valor: 17 }]
    const ouroAntes = estado.jogador.ouro
    moverJogador(estado, destino.x - estado.jogador.x, destino.y - estado.jogador.y)
    expect(estado.jogador.ouro).toBe(ouroAntes + 17)
    expect(estado.itens.length).toBe(0)

    estado.jogador.hp = 5
    estado.jogador.pocoes = 1
    expect(usarPocao(estado)).toBe(true)
    expect(estado.jogador.hp).toBeGreaterThan(5)
    expect(estado.jogador.pocoes).toBe(0)
    expect(usarPocao(estado)).toBe(false)
  })

  it('desce de andar apenas sobre a escada e vence ao derrotar o chefão', () => {
    const estado = novoJogo(7)
    expect(descerAndar(estado)).toBe(false)

    while (estado.masmorra.piso < ANDAR_FINAL) {
      estado.jogador.x = estado.masmorra.escada.x
      estado.jogador.y = estado.masmorra.escada.y
      expect(estaNaEscada(estado)).toBe(true)
      expect(descerAndar(estado)).toBe(true)
      expect(estado.jogador).toMatchObject({ x: estado.masmorra.inicio.x, y: estado.masmorra.inicio.y })
    }
    expect(estado.masmorra.piso).toBe(ANDAR_FINAL)

    const chefao = estado.inimigos.find((i) => i.tipo === 'chefao')!
    expect(chefao).toBeDefined()
    chefao.hp = 1
    chefao.x = estado.jogador.x + 1
    chefao.y = estado.jogador.y
    // garante chão no tile do chefão para o golpe ser válido
    estado.masmorra.tiles[chefao.y]![chefao.x] = 'chao'
    expect(moverJogador(estado, 1, 0)).toBe(true)
    expect(estado.venceu).toBe(true)
  })
})

export type { EstadoJogo }
