import type { Ponto } from './dungeon'
import { distanciaManhattan } from './pathfinding'

/**
 * Lógica pura do arqueiro (sem Canvas/DOM): dado o arqueiro, o jogador,
 * a recarga atual e se a linha de tiro está livre, decide a ação do turno.
 * A engine apenas executa a decisão (mover/atirar).
 */

/** Arqueiros só surgem a partir deste andar. */
export const ANDAR_MINIMO_ARQUEIRO = 2
/** Fração dos inimigos comuns substituídos por arqueiros (do 2º andar em diante). */
export const PROPORCAO_ARQUEIRO = 0.18
/** Abaixo desta distância (Manhattan) o arqueiro recua em vez de atirar. */
export const DISTANCIA_MINIMA_ARQUEIRO = 3
/** Distância preferida: a menos que manter posição; acima dela, aproxima-se. */
export const DISTANCIA_PREFERIDA_ARQUEIRO = 4
/** Alcance máximo (Manhattan) do tiro, exigindo linha reta livre. */
export const ALCANCE_TIRO_ARQUEIRO = 6
/** Turnos de recarga entre um tiro e o próximo (contando o turno do disparo). */
export const COOLDOWN_TIRO_ARQUEIRO = 3
/** Tiles que o projétil percorre por turno inimigo. */
export const VELOCIDADE_PROJETIL_ARQUEIRO = 2
/** Dano base do projétil (antes de defesa, variação e crítico do combate). */
export const DANO_PROJETIL_ARQUEIRO = 6

export type AcaoArqueiro = 'atirar' | 'recuar' | 'aproximar' | 'manter'

export interface DecisaoArqueiro {
  acao: AcaoArqueiro
  distancia: number
  /** Verdadeiro somente se pode atirar neste turno. */
  podeAtirar: boolean
  /** Direção cardinal do tiro (só quando ator e jogador estão alinhados). */
  direcaoTiro: Ponto | null
}

/** Direção cardinal de `de` até `para` quando estão na mesma linha/coluna; senão null. */
export function direcaoDoTiro(de: Ponto, para: Ponto): Ponto | null {
  if (de.x === para.x && de.y === para.y) return null
  if (de.x === para.x) return { x: 0, y: Math.sign(para.y - de.y) }
  if (de.y === para.y) return { x: Math.sign(para.x - de.x), y: 0 }
  return null
}

/**
 * Decide a ação do arqueiro neste turno:
 * - perto demais (< DISTANCIA_MINIMA_ARQUEIRO): recua;
 * - alinhado, com linha livre, dentro do alcance e sem recarga: atira;
 * - longe demais (> DISTANCIA_PREFERIDA_ARQUEIRO): aproxima-se;
 * - caso contrário: mantém a posição.
 */
export function decidirArqueiro(
  arqueiro: Ponto,
  jogador: Ponto,
  recargaTiro: number,
  linhaLivre: boolean,
): DecisaoArqueiro {
  const distancia = distanciaManhattan(arqueiro, jogador)
  const direcaoTiro = direcaoDoTiro(arqueiro, jogador)
  const podeAtirar =
    recargaTiro <= 0 &&
    linhaLivre &&
    direcaoTiro !== null &&
    distancia >= DISTANCIA_MINIMA_ARQUEIRO &&
    distancia <= ALCANCE_TIRO_ARQUEIRO

  let acao: AcaoArqueiro
  if (distancia < DISTANCIA_MINIMA_ARQUEIRO) {
    acao = 'recuar'
  } else if (podeAtirar) {
    acao = 'atirar'
  } else if (distancia > DISTANCIA_PREFERIDA_ARQUEIRO) {
    acao = 'aproximar'
  } else {
    acao = 'manter'
  }
  return { acao, distancia, podeAtirar: acao === 'atirar', direcaoTiro }
}
