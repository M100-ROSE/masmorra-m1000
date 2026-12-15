import type { Ponto } from './dungeon'

const DIRECOES: readonly Ponto[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]

export function distanciaManhattan(a: Ponto, b: Ponto): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
}

/** Chave estável de um ponto para conjuntos/mapas. */
export function chavePonto(ponto: Ponto): string {
  return `${ponto.x},${ponto.y}`
}

/**
 * Busca em largura (BFS): próximo passo de `de` até `para` usando apenas
 * posições onde `transitavel(x, y)` é verdadeiro. Null se inalcançável.
 */
export function proximoPasso(
  de: Ponto,
  para: Ponto,
  transitavel: (x: number, y: number) => boolean,
): Ponto | null {
  if (de.x === para.x && de.y === para.y) return null
  const visitados = new Map<string, Ponto | null>()
  visitados.set(chavePonto(de), null)
  const fila: Ponto[] = [de]
  let indice = 0

  while (indice < fila.length) {
    const atual = fila[indice++]!
    if (atual.x === para.x && atual.y === para.y) break
    for (const direcao of DIRECOES) {
      const vizinho = { x: atual.x + direcao.x, y: atual.y + direcao.y }
      const chave = chavePonto(vizinho)
      if (visitados.has(chave)) continue
      const ehDestino = vizinho.x === para.x && vizinho.y === para.y
      if (!ehDestino && !transitavel(vizinho.x, vizinho.y)) continue
      visitados.set(chave, atual)
      fila.push(vizinho)
    }
  }

  if (!visitados.has(chavePonto(para))) return null
  let passo: Ponto | null = para
  let anterior = visitados.get(chavePonto(para)) ?? null
  while (anterior && !(anterior.x === de.x && anterior.y === de.y)) {
    passo = anterior
    anterior = visitados.get(chavePonto(anterior)) ?? null
  }
  return passo === para && anterior === null ? null : passo
}
