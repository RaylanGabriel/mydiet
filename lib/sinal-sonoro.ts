'use client'

/**
 * Bipes gerados na hora, sem arquivo de áudio. O navegador só libera som depois
 * de um toque: chame `liberarSom()` dentro do clique que inicia o cronômetro.
 */
let contexto: AudioContext | null = null

export function liberarSom() {
  try {
    contexto ??= new AudioContext()
    if (contexto.state !== 'running') void contexto.resume()
  } catch {
    // Sem áudio no aparelho: o cronômetro segue só na tela
  }
}

function nota(frequencia: number, inicio: number, duracao: number) {
  if (!contexto) return
  const t = contexto.currentTime + inicio
  const osc = contexto.createOscillator()
  const ganho = contexto.createGain()
  osc.frequency.value = frequencia
  // Sobe e desce suave: ligar e desligar de uma vez estala
  ganho.gain.setValueAtTime(0, t)
  ganho.gain.linearRampToValueAtTime(0.5, t + 0.01)
  ganho.gain.setValueAtTime(0.5, t + duracao - 0.03)
  ganho.gain.linearRampToValueAtTime(0, t + duracao)
  osc.connect(ganho).connect(contexto.destination)
  osc.start(t)
  osc.stop(t + duracao)
}

const SINAIS = {
  /** Contagem dos últimos segundos */
  contagem: { notas: [[660, 0, 0.1]], vibrar: 0 },
  /** Começar a série */
  comecar: { notas: [[1046, 0, 0.35]], vibrar: 200 },
  /** Acabou a série: pode soltar */
  parar: { notas: [[784, 0, 0.15], [523, 0.18, 0.3]], vibrar: [150, 80, 150] },
  sobe: { notas: [[880, 0, 0.1]], vibrar: 0 },
  segura: { notas: [[740, 0, 0.1]], vibrar: 0 },
  desce: { notas: [[587, 0, 0.1]], vibrar: 0 },
} as const

export type Sinal = keyof typeof SINAIS

export function tocar(sinal: Sinal) {
  const { notas, vibrar } = SINAIS[sinal]
  if (contexto?.state === 'suspended') void contexto.resume()
  for (const [f, i, d] of notas) nota(f, i, d)
  if (vibrar && 'vibrate' in navigator) navigator.vibrate?.(vibrar as number | number[])
}
