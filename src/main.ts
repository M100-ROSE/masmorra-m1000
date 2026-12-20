import './style.css'
import { ANDAR_FINAL, type Item } from './lib/dungeon'
import {
  descerAndar,
  estaNaEscada,
  moverJogador,
  novoJogo,
  usarPocao,
  type EstadoJogo,
} from './lib/engine'
import { xpNecessario } from './lib/combat'

const TILE = 32
const LARGURA_TELA = 25
const ALTURA_TELA = 17
const CHAVE_RECORDE = 'masmorra-m1000-recorde-v1'
const CHAVE_SOM = 'masmorra-m1000-som-v1'

const TEMAS = [
  { chao: '#2e3242', chaoAlt: '#272b39', parede: '#171b26', paredeAlt: '#10131d' },
  { chao: '#24333a', chaoAlt: '#1f2c32', parede: '#131e24', paredeAlt: '#0e161b' },
  { chao: '#2c2f22', chaoAlt: '#25281d', parede: '#171a12', paredeAlt: '#12140d' },
  { chao: '#33272e', chaoAlt: '#2b2128', parede: '#1d141a', paredeAlt: '#170f14' },
  { chao: '#3a2323', chaoAlt: '#311d1d', parede: '#211212', paredeAlt: '#1a0e0e' },
]

const SIMBOLO_ITEM: Record<Item['tipo'], { simbolo: string; cor: string }> = {
  pocao: { simbolo: '+', cor: '#4ade80' },
  ouro: { simbolo: 'O', cor: '#ffc61a' },
  bau: { simbolo: 'B', cor: '#f59e0b' },
  espada: { simbolo: '†', cor: '#f4f2ec' },
  escudo: { simbolo: 'D', cor: '#93c5fd' },
}

interface Particula {
  x: number
  y: number
  vx: number
  vy: number
  vida: number
  vidaMax: number
  cor: string
  texto?: string
}

interface Recorde {
  partidas: number
  vitorias: number
  maiorAndar: number
  maiorOuro: number
  maiorNivel: number
}

interface Instantaneo {
  hp: number
  ouro: number
  nivel: number
  pocoes: number
  projeteis: number
  inimigos: Map<number, { x: number; y: number }>
}

function elemento<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (!el) throw new Error(`Elemento #${id} não encontrado no HTML`)
  return el as T
}

const canvas = elemento<HTMLCanvasElement>('jogo')
const ctx = canvas.getContext('2d')!
const minimapa = elemento<HTMLCanvasElement>('minimapa')
const ctxMinimap = minimapa.getContext('2d')!
const telaInicial = elemento('tela-inicial')
const telaFim = elemento('tela-fim')
const telaPausa = elemento('tela-pausa')
const seedInput = elemento<HTMLInputElement>('seed')
const hud = {
  hpTexto: elemento('hp-texto'),
  xpTexto: elemento('xp-texto'),
  hpBarra: elemento('hp-barra'),
  xpBarra: elemento('xp-barra'),
  ataque: elemento('stat-ataque'),
  defesa: elemento('stat-defesa'),
  ouro: elemento('stat-ouro'),
  andar: elemento('stat-andar'),
  turno: elemento('stat-turno'),
  inimigos: elemento('stat-inimigos'),
  pocoes: elemento('pocoes'),
  btnPocao: elemento<HTMLButtonElement>('btn-pocao'),
  dpadPocao: elemento<HTMLButtonElement>('dpad-pocao'),
  btnDescer: elemento<HTMLButtonElement>('btn-descer'),
  btnPausa: elemento<HTMLButtonElement>('btn-pausa'),
  btnSom: elemento<HTMLButtonElement>('btn-som'),
  log: elemento<HTMLOListElement>('log'),
  recordePainel: elemento('recorde-painel'),
  recordeInicial: elemento('recorde-inicial'),
  fimTitulo: elemento('fim-titulo'),
  fimResumo: elemento('fim-resumo'),
}

let estado: EstadoJogo | null = null
let jogando = false
let pausado = false
let fimRegistrado = false
let somLigado = localStorage.getItem(CHAVE_SOM) !== 'desligado'
let contextoAudio: AudioContext | null = null
const particulas: Particula[] = []
let recorde = carregarRecorde()

function carregarRecorde(): Recorde {
  const padrao: Recorde = { partidas: 0, vitorias: 0, maiorAndar: 0, maiorOuro: 0, maiorNivel: 0 }
  try {
    const bruto = localStorage.getItem(CHAVE_RECORDE)
    if (!bruto) return padrao
    const dados = JSON.parse(bruto) as Partial<Recorde>
    return { ...padrao, ...dados }
  } catch {
    return padrao
  }
}

function salvarRecordeAtual(): void {
  if (!estado || !jogando) return
  recorde.maiorAndar = Math.max(recorde.maiorAndar, estado.masmorra.piso)
  recorde.maiorOuro = Math.max(recorde.maiorOuro, estado.jogador.ouro)
  recorde.maiorNivel = Math.max(recorde.maiorNivel, estado.jogador.nivel)
  localStorage.setItem(CHAVE_RECORDE, JSON.stringify(recorde))
}

function textoRecorde(): string {
  if (recorde.partidas === 0) return 'Nenhuma partida registrada ainda — seja o primeiro herói!'
  return `Recorde — partidas: ${recorde.partidas} · vitórias: ${recorde.vitorias} · maior andar: ${recorde.maiorAndar} · mais ouro: ${recorde.maiorOuro} · maior nível: ${recorde.maiorNivel}`
}

function atualizarTextoRecorde(): void {
  hud.recordeInicial.textContent = textoRecorde()
  hud.recordePainel.textContent = recorde.partidas > 0 ? textoRecorde() : ''
}

// ------------------------------------------------------------------ áudio
function tocar(notas: number[], duracao = 0.12, intervalo = 0.09): void {
  if (!somLigado) return
  try {
    contextoAudio ??= new AudioContext()
    if (contextoAudio.state === 'suspended') void contextoAudio.resume()
    const inicio = contextoAudio.currentTime
    notas.forEach((frequencia, indice) => {
      const osc = contextoAudio!.createOscillator()
      const ganho = contextoAudio!.createGain()
      osc.type = 'square'
      osc.frequency.value = frequencia
      ganho.gain.setValueAtTime(0.07, inicio + indice * intervalo)
      ganho.gain.exponentialRampToValueAtTime(0.001, inicio + indice * intervalo + duracao)
      osc.connect(ganho).connect(contextoAudio!.destination)
      osc.start(inicio + indice * intervalo)
      osc.stop(inicio + indice * intervalo + duracao)
    })
  } catch {
    // Áudio indisponível: o jogo continua em silêncio.
  }
}

function falarSom(): void {
  hud.btnSom.textContent = somLigado ? 'Som ligado' : 'Som desligado'
}

// ------------------------------------------------------------------ efeitos
function centroTile(x: number, y: number): { x: number; y: number } {
  return { x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 }
}

function explodir(x: number, y: number, cor: string, quantidade = 12, texto?: string): void {
  const centro = centroTile(x, y)
  for (let i = 0; i < quantidade; i += 1) {
    const angulo = Math.random() * Math.PI * 2
    const velocidade = 40 + Math.random() * 90
    particulas.push({
      x: centro.x,
      y: centro.y,
      vx: Math.cos(angulo) * velocidade,
      vy: Math.sin(angulo) * velocidade - 20,
      vida: 0,
      vidaMax: 0.45 + Math.random() * 0.4,
      cor,
      texto: i === 0 ? texto : undefined,
    })
  }
}

function fotografar(): Instantaneo | null {
  if (!estado) return null
  return {
    hp: estado.jogador.hp,
    ouro: estado.jogador.ouro,
    nivel: estado.jogador.nivel,
    pocoes: estado.jogador.pocoes,
    projeteis: estado.projeteis.length,
    inimigos: new Map(estado.inimigos.map((i) => [i.id, { x: i.x, y: i.y }])),
  }
}

function efeitosApos(antes: Instantaneo | null): void {
  if (!estado || !antes) return
  const jogador = estado.jogador
  const vivos = new Set(estado.inimigos.map((i) => i.id))
  let matou = false
  for (const [id, pos] of antes.inimigos) {
    if (!vivos.has(id)) {
      matou = true
      explodir(pos.x, pos.y, '#f5b942', 16)
    }
  }
  if (estado.venceu) {
    explodir(jogador.x, jogador.y, '#ffd700', 40, 'VITÓRIA')
    tocar([523, 659, 784, 1046], 0.16, 0.12)
  } else if (estado.morreu) {
    explodir(jogador.x, jogador.y, '#e5484d', 24, 'FIM')
    tocar([220, 165, 110, 73], 0.22, 0.14)
  } else if (jogador.nivel > antes.nivel) {
    explodir(jogador.x, jogador.y, '#8b5cf6', 22, 'NÍVEL!')
    tocar([440, 554, 659, 880], 0.14, 0.09)
  } else if (jogador.hp < antes.hp) {
    explodir(jogador.x, jogador.y, '#e5484d', 10)
    tocar([150, 110], 0.12, 0.08)
  } else if (jogador.hp > antes.hp) {
    explodir(jogador.x, jogador.y, '#4ade80', 12, '+HP')
    tocar([520, 780], 0.12, 0.08)
  } else if (estado.projeteis.length > antes.projeteis) {
    tocar([880, 660], 0.09, 0.06)
  } else if (matou) {
    tocar([200, 140], 0.1, 0.07)
  } else if (jogador.ouro > antes.ouro || jogador.pocoes > antes.pocoes) {
    explodir(jogador.x, jogador.y, '#fde68a', 8)
    tocar([660, 990], 0.1, 0.07)
  }
}

// ------------------------------------------------------------------ desenho
function cameraAtual(atual: EstadoJogo): { x: number; y: number } {
  const maxX = Math.max(0, atual.masmorra.largura - LARGURA_TELA)
  const maxY = Math.max(0, atual.masmorra.altura - ALTURA_TELA)
  return {
    x: Math.min(maxX, Math.max(0, atual.jogador.x - Math.floor(LARGURA_TELA / 2))),
    y: Math.min(maxY, Math.max(0, atual.jogador.y - Math.floor(ALTURA_TELA / 2))),
  }
}

function desenharSimbolo(texto: string, px: number, py: number, cor: string, tamanho = 22): void {
  ctx.font = `800 ${tamanho}px Syne, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
  ctx.fillText(texto, px + 1, py + 2)
  ctx.fillStyle = cor
  ctx.fillText(texto, px, py + 1)
}

function desenhar(dt: number): void {
  if (!estado) return
  const atual = estado
  const tema = TEMAS[Math.min(ANDAR_FINAL, atual.masmorra.piso - 1)] ?? TEMAS[0]!
  const cam = cameraAtual(atual)
  ctx.fillStyle = '#03040a'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  for (let sy = 0; sy < ALTURA_TELA; sy += 1) {
    for (let sx = 0; sx < LARGURA_TELA; sx += 1) {
      const wx = cam.x + sx
      const wy = cam.y + sy
      if (wx >= atual.masmorra.largura || wy >= atual.masmorra.altura) continue
      const chave = `${wx},${wy}`
      if (!atual.explorados.has(chave)) continue
      const visivel =
        Math.abs(wx - atual.jogador.x) + Math.abs(wy - atual.jogador.y) <= 7
      const px = sx * TILE
      const py = sy * TILE
      const tile = atual.masmorra.tiles[wy]![wx]
      const variacao = (wx * 31 + wy * 17) % 5 === 0
      ctx.globalAlpha = visivel ? 1 : 0.45
      if (tile === 'chao') {
        ctx.fillStyle = variacao ? tema.chaoAlt : tema.chao
        ctx.fillRect(px, py, TILE, TILE)
        if (variacao) {
          ctx.fillStyle = 'rgba(255,255,255,0.06)'
          ctx.fillRect(px + 6, py + 20, 4, 4)
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.18)'
        ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1)
      } else {
        ctx.fillStyle = variacao ? tema.paredeAlt : tema.parede
        ctx.fillRect(px, py, TILE, TILE)
        ctx.fillStyle = 'rgba(255,255,255,0.10)'
        ctx.fillRect(px, py, TILE, 5)
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.fillRect(px, py + TILE - 5, TILE, 5)
      }
      ctx.globalAlpha = 1
    }
  }

  const paraTela = (wx: number, wy: number) => ({
    x: (wx - cam.x) * TILE + TILE / 2,
    y: (wy - cam.y) * TILE + TILE / 2,
  })

  if (atual.explorados.has(`${atual.masmorra.escada.x},${atual.masmorra.escada.y}`)) {
    const p = paraTela(atual.masmorra.escada.x, atual.masmorra.escada.y)
    desenharSimbolo('↓', p.x, p.y, '#93c5fd', 24)
  }

  for (const item of atual.itens) {
    const visivel =
      Math.abs(item.x - atual.jogador.x) + Math.abs(item.y - atual.jogador.y) <= 7
    if (!visivel) continue
    const p = paraTela(item.x, item.y)
    const balanco = Math.sin(performance.now() / 300 + item.x) * 2
    const info = SIMBOLO_ITEM[item.tipo]
    desenharSimbolo(info.simbolo, p.x, p.y + balanco, info.cor, item.tipo === 'bau' ? 24 : 20)
  }

  for (const inimigo of atual.inimigos) {
    const visivel =
      Math.abs(inimigo.x - atual.jogador.x) + Math.abs(inimigo.y - atual.jogador.y) <= 7
    if (!visivel) continue
    const p = paraTela(inimigo.x, inimigo.y)
    ctx.fillStyle = 'rgba(0,0,0,0.4)'
    ctx.beginPath()
    ctx.ellipse(p.x, p.y + 11, 11, 4, 0, 0, Math.PI * 2)
    ctx.fill()
    desenharSimbolo(inimigo.simbolo, p.x, p.y, inimigo.cor, inimigo.tipo === 'chefao' ? 30 : 22)
    if (inimigo.hp < inimigo.hpMax) {
      const largura = 26
      ctx.fillStyle = '#111827'
      ctx.fillRect(p.x - largura / 2, p.y - 20, largura, 5)
      ctx.fillStyle = '#e5484d'
      ctx.fillRect(p.x - largura / 2, p.y - 20, (largura * inimigo.hp) / inimigo.hpMax, 5)
    }
  }

  for (const projetil of atual.projeteis) {
    const visivel =
      Math.abs(projetil.x - atual.jogador.x) + Math.abs(projetil.y - atual.jogador.y) <= 7
    if (!visivel) continue
    const p = paraTela(projetil.x, projetil.y)
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(Math.atan2(projetil.dy, projetil.dx))
    ctx.strokeStyle = 'rgba(251,146,60,0.9)'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(-7, 0)
    ctx.lineTo(5, 0)
    ctx.stroke()
    ctx.fillStyle = 'rgba(251,146,60,0.9)'
    ctx.beginPath()
    ctx.moveTo(9, 0)
    ctx.lineTo(2, -4)
    ctx.lineTo(2, 4)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  const pj = paraTela(atual.jogador.x, atual.jogador.y)
  ctx.fillStyle = 'rgba(245,185,66,0.18)'
  ctx.beginPath()
  ctx.arc(pj.x, pj.y, 20 + Math.sin(performance.now() / 250) * 2, 0, Math.PI * 2)
  ctx.fill()
  desenharSimbolo(atual.morreu ? 'X' : '@', pj.x, pj.y, atual.morreu ? '#e5484d' : '#ffc61a', 26)

  for (let i = particulas.length - 1; i >= 0; i -= 1) {
    const p = particulas[i]!
    p.vida += dt
    if (p.vida >= p.vidaMax) {
      particulas.splice(i, 1)
      continue
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 130 * dt
    const sx = p.x - cam.x * TILE
    const sy = p.y - cam.y * TILE
    ctx.globalAlpha = 1 - p.vida / p.vidaMax
    if (p.texto) {
      ctx.font = 'bold 15px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = p.cor
      ctx.fillText(p.texto, sx, sy - 14)
    } else {
      ctx.fillStyle = p.cor
      ctx.fillRect(sx - 2, sy - 2, 4, 4)
    }
    ctx.globalAlpha = 1
  }

  const vinheta = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    canvas.height * 0.35,
    canvas.width / 2,
    canvas.height / 2,
    canvas.height * 0.85,
  )
  vinheta.addColorStop(0, 'rgba(0,0,0,0)')
  vinheta.addColorStop(1, 'rgba(0,0,0,0.45)')
  ctx.fillStyle = vinheta
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  desenharMinimapa(atual)
}

function desenharMinimapa(atual: EstadoJogo): void {
  const escalaX = minimapa.width / atual.masmorra.largura
  const escalaY = minimapa.height / atual.masmorra.altura
  ctxMinimap.fillStyle = '#05070d'
  ctxMinimap.fillRect(0, 0, minimapa.width, minimapa.height)
  for (let y = 0; y < atual.masmorra.altura; y += 1) {
    for (let x = 0; x < atual.masmorra.largura; x += 1) {
      if (!atual.explorados.has(`${x},${y}`)) continue
      ctxMinimap.fillStyle = atual.masmorra.tiles[y]![x] === 'chao' ? '#3d465e' : '#1a2030'
      ctxMinimap.fillRect(x * escalaX, y * escalaY, escalaX, escalaY)
    }
  }
  ctxMinimap.fillStyle = '#f5b942'
  ctxMinimap.fillRect(
    atual.masmorra.escada.x * escalaX - 1,
    atual.masmorra.escada.y * escalaY - 1,
    escalaX + 2,
    escalaY + 2,
  )
  for (const inimigo of atual.inimigos) {
    const visivel =
      Math.abs(inimigo.x - atual.jogador.x) + Math.abs(inimigo.y - atual.jogador.y) <= 7
    if (!visivel) continue
    ctxMinimap.fillStyle =
      inimigo.tipo === 'chefao' ? '#facc15' : inimigo.tipo === 'arqueiro' ? '#fb923c' : '#e5484d'
    ctxMinimap.fillRect(inimigo.x * escalaX, inimigo.y * escalaY, escalaX + 1, escalaY + 1)
  }
  ctxMinimap.fillStyle = '#ffffff'
  ctxMinimap.fillRect(atual.jogador.x * escalaX - 1, atual.jogador.y * escalaY - 1, escalaX + 2, escalaY + 2)
}

// ------------------------------------------------------------------ HUD
function atualizarHUD(): void {
  if (!estado) return
  const atual = estado
  const jogador = atual.jogador
  const porcentagemHp = Math.max(0, (jogador.hp / jogador.hpMax) * 100)
  const necessario = xpNecessario(jogador.nivel)
  hud.hpTexto.textContent = `${jogador.hp}/${jogador.hpMax}`
  hud.hpBarra.style.width = `${porcentagemHp}%`
  hud.xpTexto.textContent = `Nível ${jogador.nivel} · ${jogador.xp}/${necessario} XP`
  hud.xpBarra.style.width = `${Math.min(100, (jogador.xp / necessario) * 100)}%`
  hud.ataque.textContent = String(jogador.ataque)
  hud.defesa.textContent = String(jogador.defesa)
  hud.ouro.textContent = String(jogador.ouro)
  hud.andar.textContent = `${atual.masmorra.piso}/${ANDAR_FINAL}`
  hud.turno.textContent = String(atual.turno)
  hud.inimigos.textContent = String(atual.inimigos.length)
  hud.pocoes.textContent = String(jogador.pocoes)
  hud.dpadPocao.textContent = jogador.pocoes > 0 ? `+×${jogador.pocoes}` : '+'
  hud.dpadPocao.disabled =
    !jogando || pausado || atual.morreu || atual.venceu || jogador.pocoes <= 0 || jogador.hp >= jogador.hpMax

  const jogavel = jogando && !pausado && !atual.morreu && !atual.venceu
  hud.btnPocao.disabled = !jogavel || jogador.pocoes <= 0 || jogador.hp >= jogador.hpMax
  hud.btnDescer.disabled = !jogavel || !estaNaEscada(atual) || atual.masmorra.piso >= ANDAR_FINAL

  hud.log.innerHTML = ''
  for (const mensagem of atual.mensagens.slice(-9).reverse()) {
    const li = document.createElement('li')
    li.textContent = mensagem
    hud.log.appendChild(li)
  }
  salvarRecordeAtual()
  atualizarTextoRecorde()
}

// ------------------------------------------------------------------ fluxo
function verificarFim(): void {
  if (!estado || fimRegistrado || (!estado.venceu && !estado.morreu)) return
  fimRegistrado = true
  if (estado.venceu) recorde.vitorias += 1
  salvarRecordeAtual()
  localStorage.setItem(CHAVE_RECORDE, JSON.stringify(recorde))
  const jogador = estado.jogador
  hud.fimTitulo.textContent = estado.venceu ? 'Vitória!' : 'Você caiu...'
  hud.fimResumo.textContent = estado.venceu
    ? `O Rei Slime foi derrotado! Andar ${estado.masmorra.piso}, nível ${jogador.nivel}, ${jogador.ouro} de ouro em ${estado.turno} turnos (seed ${estado.seed}).`
    : `A masmorra venceu desta vez... Andar ${estado.masmorra.piso}, nível ${jogador.nivel}, ${jogador.ouro} de ouro em ${estado.turno} turnos (seed ${estado.seed}).`
  window.setTimeout(() => {
    telaFim.classList.remove('escondido')
    atualizarHUD()
  }, 700)
}

function novaPartida(seed: number): void {
  estado = novoJogo(seed)
  jogando = true
  pausado = false
  fimRegistrado = false
  particulas.length = 0
  recorde.partidas += 1
  localStorage.setItem(CHAVE_RECORDE, JSON.stringify(recorde))
  telaInicial.classList.add('escondido')
  telaFim.classList.add('escondido')
  telaPausa.classList.add('escondido')
  hud.btnPausa.textContent = 'Pausar'
  explodir(estado.jogador.x, estado.jogador.y, '#f5b942', 16)
  tocar([392, 523], 0.12, 0.1)
  atualizarHUD()
}

function seedAleatoria(): number {
  return Math.floor(Math.random() * 2_147_483_647) + 1
}

function tentarMover(dx: number, dy: number): void {
  if (!estado || !jogando || pausado || estado.morreu || estado.venceu) return
  const antes = fotografar()
  if (!moverJogador(estado, dx, dy)) {
    tocar([90], 0.07)
    return
  }
  efeitosApos(antes)
  atualizarHUD()
  verificarFim()
}

function tentarPocao(): void {
  if (!estado || !jogando || pausado || estado.morreu || estado.venceu) return
  const antes = fotografar()
  if (!usarPocao(estado)) return
  efeitosApos(antes)
  atualizarHUD()
  verificarFim()
}

function tentarDescer(): void {
  if (!estado || !jogando || pausado || estado.morreu || estado.venceu) return
  const antes = fotografar()
  if (!descerAndar(estado)) return
  efeitosApos(antes)
  explodir(estado.jogador.x, estado.jogador.y, '#93c5fd', 18, `ANDAR ${estado.masmorra.piso}`)
  atualizarHUD()
}

function alternarPausa(): void {
  if (!jogando || fimRegistrado) return
  pausado = !pausado
  telaPausa.classList.toggle('escondido', !pausado)
  hud.btnPausa.textContent = pausado ? 'Continuar' : 'Pausar'
  atualizarHUD()
}

// ------------------------------------------------------------------ eventos
elemento<HTMLButtonElement>('btn-comecar').addEventListener('click', () => {
  const texto = seedInput.value.trim()
  const seed = /^\d+$/.test(texto) ? Number(texto) : seedAleatoria()
  novaPartida(seed)
})
elemento<HTMLButtonElement>('btn-nova').addEventListener('click', () => novaPartida(seedAleatoria()))
elemento<HTMLButtonElement>('btn-de-novo').addEventListener('click', () => novaPartida(seedAleatoria()))
elemento<HTMLButtonElement>('btn-continuar').addEventListener('click', alternarPausa)
hud.btnPausa.addEventListener('click', alternarPausa)
hud.btnPocao.addEventListener('click', tentarPocao)
hud.btnDescer.addEventListener('click', tentarDescer)
hud.btnSom.addEventListener('click', () => {
  somLigado = !somLigado
  localStorage.setItem(CHAVE_SOM, somLigado ? 'ligado' : 'desligado')
  falarSom()
  if (somLigado) tocar([660, 880], 0.1, 0.07)
})

document.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach((botao) => {
  botao.addEventListener('click', () => {
    const direcao = botao.dataset.dir
    if (direcao === 'up') tentarMover(0, -1)
    else if (direcao === 'down') tentarMover(0, 1)
    else if (direcao === 'left') tentarMover(-1, 0)
    else if (direcao === 'right') tentarMover(1, 0)
  })
})
elemento<HTMLButtonElement>('dpad-pocao').addEventListener('click', tentarPocao)

window.addEventListener('keydown', (evento) => {
  const tecla = evento.key
  if (document.activeElement === seedInput && tecla !== 'Enter') return

  if (tecla === 'Enter') {
    evento.preventDefault()
    if (!telaInicial.classList.contains('escondido')) {
      elemento<HTMLButtonElement>('btn-comecar').click()
    } else if (!telaFim.classList.contains('escondido')) {
      novaPartida(seedAleatoria())
    } else if (pausado) {
      alternarPausa()
    } else {
      tentarDescer()
    }
    return
  }

  if (tecla === 'p' || tecla === 'P') {
    alternarPausa()
    return
  }
  if (!jogando || pausado) return

  switch (tecla) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      evento.preventDefault()
      tentarMover(0, -1)
      break
    case 'ArrowDown':
    case 's':
    case 'S':
      evento.preventDefault()
      tentarMover(0, 1)
      break
    case 'ArrowLeft':
    case 'a':
    case 'A':
      evento.preventDefault()
      tentarMover(-1, 0)
      break
    case 'ArrowRight':
    case 'd':
    case 'D':
      evento.preventDefault()
      tentarMover(1, 0)
      break
    case 'q':
    case 'Q':
      tentarPocao()
      break
  }
})

// ------------------------------------------------------------------ início
estado = novoJogo(42)
falarSom()
atualizarHUD()

let ultimoQuadro = performance.now()
function loop(agora: number): void {
  const dt = Math.min(0.05, (agora - ultimoQuadro) / 1000)
  ultimoQuadro = agora
  desenhar(dt)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
