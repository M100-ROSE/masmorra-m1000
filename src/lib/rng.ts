/** RNG determinístico (mulberry32): mesma seed = mesma masmorra, sempre. */
export class Aleatorio {
  private estado: number

  constructor(seed: number) {
    this.estado = seed >>> 0 || 1
  }

  /** Próximo número pseudoaleatório em [0, 1). */
  next(): number {
    this.estado = (this.estado + 0x6d2b79f5) >>> 0
    let t = this.estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /** Inteiro entre min e max (inclusivo). */
  int(minimo: number, maximo: number): number {
    return minimo + Math.floor(this.next() * (maximo - minimo + 1))
  }

  /** Verdadeiro com probabilidade p (0–1). */
  chance(p: number): boolean {
    return this.next() < p
  }

  /** Elemento aleatório de um array não vazio. */
  escolher<T>(itens: readonly T[]): T {
    const indice = Math.floor(this.next() * itens.length)
    return itens[Math.min(indice, itens.length - 1)] as T
  }
}

export function criarAleatorio(seed: number): Aleatorio {
  return new Aleatorio(seed)
}
