'use client'

/**
 * Sons de treino gerados na hora, sem arquivo de áudio: batida de madeira na
 * contagem, sino de boxe no começo e no fim, e um sopro que acompanha o
 * movimento. O navegador só libera som depois de um toque: chame `liberarSom()`
 * dentro do clique que inicia o cronômetro.
 */
let contexto: AudioContext | null = null
let saida: AudioNode | null = null

export function liberarSom() {
  try {
    contexto ??= new AudioContext()
    saida ??= criarSaida(contexto)
    if (contexto.state !== 'running') void contexto.resume()
  } catch {
    // Sem áudio no aparelho: o cronômetro segue só na tela
  }
}

/** Limita os picos quando dois sons se somam, para não distorcer no alto-falante do celular */
export function criarSaida(ctx: BaseAudioContext): AudioNode {
  const limite = ctx.createDynamicsCompressor()
  limite.threshold.value = -12
  limite.ratio.value = 12
  limite.attack.value = 0.002
  limite.release.value = 0.12
  limite.connect(ctx.destination)
  return limite
}

const ruidos = new WeakMap<BaseAudioContext, AudioBuffer>()

function ruido(ctx: BaseAudioContext) {
  let buffer = ruidos.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const amostras = buffer.getChannelData(0)
    for (let i = 0; i < amostras.length; i++) amostras[i] = Math.random() * 2 - 1
    ruidos.set(ctx, buffer)
  }
  const fonte = ctx.createBufferSource()
  fonte.buffer = buffer
  return fonte
}

/** Volume que ataca de uma vez e some aos poucos, como algo que levou uma batida */
function batida(ctx: BaseAudioContext, destino: AudioNode, t: number, volume: number, duracao: number) {
  const ganho = ctx.createGain()
  ganho.gain.setValueAtTime(0.0001, t)
  ganho.gain.exponentialRampToValueAtTime(volume, t + 0.003)
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao)
  ganho.connect(destino)
  return ganho
}

function tom(ctx: BaseAudioContext, destino: AudioNode, t: number, frequencia: number, volume: number, duracao: number) {
  const osc = ctx.createOscillator()
  osc.frequency.value = frequencia
  osc.connect(batida(ctx, destino, t, volume, duracao))
  osc.start(t)
  osc.stop(t + duracao)
}

/** Dois blocos de madeira se chocando */
function madeira(ctx: BaseAudioContext, destino: AudioNode, t: number, volume = 0.7) {
  tom(ctx, destino, t, 1150, volume, 0.07)
  tom(ctx, destino, t, 1870, volume * 0.5, 0.045)
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.frequency.value = 2400
  filtro.connect(batida(ctx, destino, t, volume * 0.8, 0.025))
  const estalo = ruido(ctx)
  estalo.connect(filtro)
  estalo.start(t, 0, 0.03)
}

/** Parciais de um sino: [múltiplo da nota, volume, quanto dura]. Os múltiplos quebrados dão o timbre de metal. */
const PARCIAIS = [
  [1, 0.34, 1],
  [2.01, 0.24, 0.75],
  [2.76, 0.2, 0.55],
  [4.07, 0.13, 0.35],
  [5.4, 0.09, 0.22],
] as const

function sino(ctx: BaseAudioContext, destino: AudioNode, t: number, duracao: number) {
  for (const [multiplo, volume, resto] of PARCIAIS) tom(ctx, destino, t, 760 * multiplo, volume, duracao * resto)
  madeira(ctx, destino, t, 0.25)
}

/** Sopro que sobe ou desce de tom junto com o movimento */
function sopro(ctx: BaseAudioContext, destino: AudioNode, t: number, de: number, ate: number) {
  const duracao = 0.45
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.Q.value = 2.5
  filtro.frequency.setValueAtTime(de, t)
  filtro.frequency.exponentialRampToValueAtTime(ate, t + duracao)
  const ganho = ctx.createGain()
  ganho.gain.setValueAtTime(0, t)
  ganho.gain.linearRampToValueAtTime(1, t + duracao * 0.4)
  ganho.gain.linearRampToValueAtTime(0, t + duracao)
  const fonte = ruido(ctx)
  fonte.connect(filtro).connect(ganho).connect(destino)
  fonte.start(t, 0, duracao)
}

type Som = (ctx: BaseAudioContext, destino: AudioNode, t: number) => void

export const SINAIS = {
  /** Últimos 3 segundos */
  contagem: { som: (ctx, destino, t) => madeira(ctx, destino, t), vibrar: 0 },
  /** Uma batida do sino: comece */
  comecar: { som: (ctx, destino, t) => sino(ctx, destino, t, 2), vibrar: 200 },
  /** Três batidas, como no fim de um round: pode soltar */
  parar: {
    som: (ctx, destino, t) => {
      sino(ctx, destino, t, 0.5)
      sino(ctx, destino, t + 0.24, 0.5)
      sino(ctx, destino, t + 0.48, 2.2)
    },
    vibrar: [150, 80, 150],
  },
  sobe: { som: (ctx, destino, t) => sopro(ctx, destino, t, 500, 2600), vibrar: 0 },
  /** Batida baixa, só para marcar o topo */
  segura: { som: (ctx, destino, t) => madeira(ctx, destino, t, 0.3), vibrar: 0 },
  desce: { som: (ctx, destino, t) => sopro(ctx, destino, t, 2600, 500), vibrar: 0 },
} satisfies Record<string, { som: Som; vibrar: number | number[] }>

export type Sinal = keyof typeof SINAIS

export function tocar(sinal: Sinal) {
  const { som, vibrar } = SINAIS[sinal]
  if (contexto && saida) {
    if (contexto.state === 'suspended') void contexto.resume()
    som(contexto, saida, contexto.currentTime)
  }
  if (vibrar && 'vibrate' in navigator) navigator.vibrate?.(vibrar)
}
