import { Aleatorio } from './rng'

export type TipoTile = 'parede' | 'chao'
export type TipoItem = 'pocao' | 'ouro' | 'bau' | 'espada' | 'escudo'

export interface Ponto {
  x: number
  y: number
}

export interface Sala extends Ponto {
  largura: number
  altura: number
  centro: Ponto
}

export interface Item extends Ponto {
  tipo: TipoItem
  /** Valor em ouro (para 'ouro' e 'bau') */
  valor: number
}

export interface Masmorra {
  piso: number
  largura: number
  altura: number
  /** tiles[y][x] */
  tiles: TipoTile[][]
  salas: Sala[]
  inicio: Ponto
  escada: Ponto
  itens: Item[]
  /** Posição do chefão no último andar (null nos demais) */
  chefao: Ponto | null
}

export const ANDAR_FINAL = 5

function sobrepoe(a: Sala, b: Sala, margem = 1): boolean {
  return (
    a.x - margem < b.x + b.largura &&
    a.x + a.largura + margem > b.x &&
    a.y - margem < b.y + b.altura &&
    a.y + a.altura + margem > b.y
  )
}

function escavarCorredor(
  tiles: TipoTile[][],
  de: Ponto,
  para: Ponto,
  rng: Aleatorio,
): void {
  let { x, y } = de
  const horizontalPrimeiro = rng.chance(0.5)
  const escavar = (px: number, py: number) => {
    tiles[py]![px] = 'chao'
  }
  escavar(x, y)
  if (horizontalPrimeiro) {
    while (x !== para.x) {
      x += Math.sign(para.x - x)
      escavar(x, y)
    }
    while (y !== para.y) {
      y += Math.sign(para.y - y)
      escavar(x, y)
    }
  } else {
    while (y !== para.y) {
      y += Math.sign(para.y - y)
      escavar(x, y)
    }
    while (x !== para.x) {
      x += Math.sign(para.x - x)
      escavar(x, y)
    }
  }
}

/**
 * Gera um andar completo: salas aleatórias não sobrepostas ligadas em sequência
 * por corredores (tudo alcançável), escada na sala mais distante e itens espalhados.
 */
export function gerarMasmorra(
  piso: number,
  seed: number,
  largura = 46,
  altura = 32,
): Masmorra {
  const rng = new Aleatorio(seed)
  const tiles: TipoTile[][] = Array.from({ length: altura }, () =>
    Array.from({ length: largura }, () => 'parede' as TipoTile),
  )

  const salas: Sala[] = []
  for (let tentativa = 0; tentativa < 240 && salas.length < 14; tentativa += 1) {
    const larguraSala = rng.int(5, 10)
    const alturaSala = rng.int(4, 8)
    const sala: Sala = {
      x: rng.int(1, largura - larguraSala - 1),
      y: rng.int(1, altura - alturaSala - 1),
      largura: larguraSala,
      altura: alturaSala,
      centro: { x: 0, y: 0 },
    }
    sala.centro = {
      x: sala.x + Math.floor(larguraSala / 2),
      y: sala.y + Math.floor(alturaSala / 2),
    }
    if (salas.some((outra) => sobrepoe(sala, outra))) continue
    salas.push(sala)
    for (let y = sala.y; y < sala.y + sala.altura; y += 1) {
      for (let x = sala.x; x < sala.x + sala.largura; x += 1) {
        tiles[y]![x] = 'chao'
      }
    }
  }

  for (let i = 1; i < salas.length; i += 1) {
    escavarCorredor(tiles, salas[i - 1]!.centro, salas[i]!.centro, rng)
  }

  const inicio = salas[0]!.centro
  let escada = salas[salas.length - 1]!.centro
  let maiorDistancia = -1
  for (const sala of salas) {
    const distancia =
      (sala.centro.x - inicio.x) ** 2 + (sala.centro.y - inicio.y) ** 2
    if (distancia > maiorDistancia) {
      maiorDistancia = distancia
      escada = sala.centro
    }
  }

  const ocupados = new Set<string>([
    `${inicio.x},${inicio.y}`,
    `${escada.x},${escada.y}`,
  ])
  const posicaoLivre = (): Ponto | null => {
    for (let tentativa = 0; tentativa < 120; tentativa += 1) {
      const sala = rng.escolher(salas)
      const ponto = {
        x: rng.int(sala.x, sala.x + sala.largura - 1),
        y: rng.int(sala.y, sala.y + sala.altura - 1),
      }
      const chave = `${ponto.x},${ponto.y}`
      if (!ocupados.has(chave)) {
        ocupados.add(chave)
        return ponto
      }
    }
    return null
  }

  const itens: Item[] = []
  const colocar = (tipo: TipoItem, quantidade: number, valorMin = 0, valorMax = 0) => {
    for (let i = 0; i < quantidade; i += 1) {
      const ponto = posicaoLivre()
      if (ponto) {
        itens.push({ ...ponto, tipo, valor: rng.int(valorMin, valorMax) })
      }
    }
  }
  colocar('ouro', 9, 5, 25)
  colocar('pocao', 2 + Math.min(2, piso))
  colocar('bau', 2, 20, 60)
  colocar('espada', 1)
  colocar('escudo', 1)

  const chefao = piso >= ANDAR_FINAL ? { ...escada } : null
  if (chefao) {
    const salaEscada = salas.reduce((melhor, sala) =>
      (sala.centro.x - escada.x) ** 2 + (sala.centro.y - escada.y) ** 2 <
      (melhor.centro.x - escada.x) ** 2 + (melhor.centro.y - escada.y) ** 2
        ? sala
        : melhor,
    )
    chefao.x = salaEscada.x + 1
    chefao.y = salaEscada.y + 1
  }

  return { piso, largura, altura, tiles, salas, inicio, escada, itens, chefao }
}

export function tileEm(masmorra: Masmorra, x: number, y: number): TipoTile {
  if (x < 0 || y < 0 || x >= masmorra.largura || y >= masmorra.altura) return 'parede'
  return masmorra.tiles[y]![x]!
}

export function ehChao(masmorra: Masmorra, x: number, y: number): boolean {
  return tileEm(masmorra, x, y) === 'chao'
}
