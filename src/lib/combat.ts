import type { Aleatorio } from './rng'
import type { Ponto } from './dungeon'
import {
  ANDAR_MINIMO_ARQUEIRO,
  PROPORCAO_ARQUEIRO,
} from './archer'

export type TipoInimigo = 'slime' | 'goblin' | 'esqueleto' | 'orc' | 'arqueiro' | 'chefao'

export interface Inimigo extends Ponto {
  id: number
  tipo: TipoInimigo
  nome: string
  simbolo: string
  cor: string
  hp: number
  hpMax: number
  ataque: number
  defesa: number
  xp: number
  ouro: number
  /** Alcance (Manhattan) a partir do qual o inimigo persegue o jogador */
  alcance: number
  /** Turnos restantes de recarga do tiro (arqueiro); 0 nos demais tipos */
  recargaTiro: number
}

export interface ResultadoDano {
  dano: number
  critico: boolean
}

interface BaseInimigo {
  nome: string
  simbolo: string
  cor: string
  hp: number
  ataque: number
  defesa: number
  xp: number
  alcance: number
}

const BASES: Record<TipoInimigo, BaseInimigo> = {
  slime: { nome: 'Slime', simbolo: 'S', cor: '#7bd88f', hp: 9, ataque: 3, defesa: 0, xp: 12, alcance: 6 },
  goblin: { nome: 'Goblin', simbolo: 'G', cor: '#ff8a5b', hp: 14, ataque: 4, defesa: 1, xp: 18, alcance: 8 },
  esqueleto: { nome: 'Esqueleto', simbolo: 'E', cor: '#e5e7eb', hp: 18, ataque: 5, defesa: 1, xp: 24, alcance: 8 },
  orc: { nome: 'Orc', simbolo: 'O', cor: '#ff6b6b', hp: 26, ataque: 7, defesa: 2, xp: 34, alcance: 9 },
  // Frágil (menos HP que qualquer corpo-a-corpo): o perigo é a flecha a distância.
  arqueiro: { nome: 'Arqueiro', simbolo: 'A', cor: '#ffc61a', hp: 8, ataque: 6, defesa: 0, xp: 28, alcance: 8 },
  chefao: { nome: 'Rei Slime', simbolo: 'R', cor: '#facc15', hp: 95, ataque: 10, defesa: 3, xp: 200, alcance: 12 },
}

export const TIPOS_COMUNS: readonly TipoInimigo[] = ['slime', 'goblin', 'esqueleto', 'orc', 'arqueiro']

/**
 * Sorteia um tipo comum pesando conforme o andar (orcs surgem mais tarde).
 * Arqueiros só aparecem do 2º andar em diante, ocupando PROPORCAO_ARQUEIRO
 * dos sorteios (convém manter um único rng.next() para preservar a cadência).
 */
export function tipoAleatorio(piso: number, rng: Aleatorio): TipoInimigo {
  const sorteio = rng.next()
  if (piso >= ANDAR_MINIMO_ARQUEIRO && sorteio < PROPORCAO_ARQUEIRO) return 'arqueiro'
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
    simbolo: base.simbolo,
    cor: base.cor,
    hp: hpMax,
    hpMax,
    ataque,
    defesa,
    xp: base.xp + (andar - 1) * 4,
    ouro,
    alcance: base.alcance,
    recargaTiro: 0,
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

/** Chance de um inimigo derrotado derrubar uma poção no chão. */
export const CHANCE_DROP_POCAO = 0.25
/** HP curados por uma poção (nunca além do máximo — ver `curar`). */
export const CURA_POCAO = 40

/**
 * Sorteia se o inimigo derrotado derruba poção. Aceita qualquer fonte com
 * `chance` (o Aleatorio do jogo ou um dublê determinístico em testes).
 */
export function deveDroparPocao(rng: Pick<Aleatorio, 'chance'>): boolean {
  return rng.chance(CHANCE_DROP_POCAO)
}
