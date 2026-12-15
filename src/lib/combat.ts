import type { Aleatorio } from './rng'
import type { Ponto } from './dungeon'

export type TipoInimigo = 'slime' | 'goblin' | 'esqueleto' | 'orc' | 'chefao'

export interface Inimigo extends Ponto {
  id: number
  tipo: TipoInimigo
  nome: string
  emoji: string
  hp: number
  hpMax: number
  ataque: number
  defesa: number
  xp: number
  ouro: number
  /** Alcance (Manhattan) a partir do qual o inimigo persegue o jogador */
  alcance: number
}

export interface ResultadoDano {
  dano: number
  critico: boolean
}

interface BaseInimigo {
  nome: string
  emoji: string
  hp: number
  ataque: number
  defesa: number
  xp: number
  alcance: number
}

const BASES: Record<TipoInimigo, BaseInimigo> = {
  slime: { nome: 'Slime', emoji: '🟢', hp: 9, ataque: 3, defesa: 0, xp: 12, alcance: 6 },
  goblin: { nome: 'Goblin', emoji: '👺', hp: 14, ataque: 4, defesa: 1, xp: 18, alcance: 8 },
  esqueleto: { nome: 'Esqueleto', emoji: '💀', hp: 18, ataque: 5, defesa: 1, xp: 24, alcance: 8 },
  orc: { nome: 'Orc', emoji: '👹', hp: 26, ataque: 7, defesa: 2, xp: 34, alcance: 9 },
  chefao: { nome: 'Rei Slime 👑', emoji: '👑', hp: 95, ataque: 10, defesa: 3, xp: 200, alcance: 12 },
}

export const TIPOS_COMUNS: readonly TipoInimigo[] = ['slime', 'goblin', 'esqueleto', 'orc']

/** Sorteia um tipo comum pesando conforme o andar (orcs surgem mais tarde). */
export function tipoAleatorio(piso: number, rng: Aleatorio): TipoInimigo {
  const sorteio = rng.next()
  if (piso >= 3 && sorteio < 0.18 + piso * 0.02) return 'orc'
  if (piso >= 2 && sorteio < 0.45) return 'esqueleto'
  if (sorteio < 0.72) return 'goblin'
  return 'slime'
}

/** Cria um inimigo já escalonado pelo andar em que aparece. */
export function criarInimigo(
  tipo: TipoInimigo,
  piso: number,
  posicao: Ponto,
  rng: Aleatorio,
  id: number,
): Inimigo {
  const base = BASES[tipo]
  const andar = Math.max(1, piso)
  const hpMax =
    tipo === 'chefao'
      ? base.hp
      : base.hp + (andar - 1) * 4 + rng.int(0, 3)
  const ataque = base.ataque + Math.floor((andar - 1) * 0.8)
  const defesa = base.defesa + (andar >= 4 && tipo === 'orc' ? 1 : 0)
  const ouro =
    tipo === 'chefao' ? rng.int(150, 300) : rng.int(3 + andar, 12 + andar * 4)
  return {
    id,
    tipo,
    nome: base.nome,
    emoji: base.emoji,
    hp: hpMax,
    hpMax,
    ataque,
    defesa,
    xp: base.xp + (andar - 1) * 4,
    ouro,
    alcance: base.alcance,
    x: posicao.x,
    y: posicao.y,
  }
}

/**
 * Dano de um golpe: ataque menos metade da defesa, variação de ±20%,
 * crítico de 15% (×1,8). Sempre pelo menos 1.
 */
export function calcularDano(ataque: number, defesa: number, rng: Aleatorio): ResultadoDano {
  const critico = rng.chance(0.15)
  const variacao = 0.8 + rng.next() * 0.4
  const bruto = (ataque - defesa * 0.5) * variacao * (critico ? 1.8 : 1)
  return { dano: Math.max(1, Math.round(bruto)), critico }
}

/** XP necessário para sair do nível informado para o próximo. */
export function xpNecessario(nivel: number): number {
  return Math.floor(50 * Math.pow(Math.max(1, nivel), 1.35))
}

/** Cura `quantidade` de HP sem ultrapassar o máximo; retorna o curado. */
export function curar(alvo: { hp: number; hpMax: number }, quantidade: number): number {
  const curado = Math.min(quantidade, Math.max(0, alvo.hpMax - alvo.hp))
  alvo.hp += curado
  return curado
}
