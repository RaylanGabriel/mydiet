'use client'

import { useEffect, useState } from 'react'
import { Snowflake } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Escolha } from '@/components/fisio/pain-scale'
import { useTelaAcesa } from '@/hooks/use-tela-acesa'
import { liberarSom, tocar } from '@/lib/sinal-sonoro'
import { formatDuration } from '@/lib/workout-types'

// O prefixo "treino-" faz o progresso sair junto com a conta (lib/session.ts)
const CHAVE = 'treino-fisio-gelo'
const INTERVALO_MS = 2 * 60 * 60 * 1000
const MINUTOS = [10, 15, 20].map((valor) => ({ valor, texto: `${valor} min` }))

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Fim da última aplicação (no futuro = em andamento) */
function lerFim(): number | null {
  try {
    const n = Number(localStorage.getItem(CHAVE))
    return Number.isFinite(n) && n > 0 ? n : null
  } catch {
    return null
  }
}

export function IceTimer() {
  const [minutos, setMinutos] = useState(10)
  const [fim, setFim] = useState<number | null>(null)
  const [agora, setAgora] = useState(() => Date.now())
  const correndo = fim != null && fim > agora
  const liberadoEm = fim != null ? fim + INTERVALO_MS : 0
  const esperando = !correndo && liberadoEm > agora

  useEffect(() => {
    setFim(lerFim())
    setAgora(Date.now())
  }, [])
  useTelaAcesa(correndo)

  useEffect(() => {
    if (!correndo && !esperando) return
    const interval = setInterval(() => setAgora(Date.now()), correndo ? 500 : 30_000)
    return () => clearInterval(interval)
  }, [correndo, esperando])

  useEffect(() => {
    if (!correndo) return
    // Ao sair de "correndo" porque o tempo acabou, avisa; ao parar antes, não
    return () => {
      if (fim && Date.now() >= fim) tocar('parar')
    }
  }, [correndo, fim])

  const gravar = (valor: number) => {
    setFim(valor)
    setAgora(Date.now())
    try {
      localStorage.setItem(CHAVE, String(valor))
    } catch {
      // Sem armazenamento: só não continua ao recarregar
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4" aria-labelledby="gelo-title">
      <div className="flex items-start gap-3">
        <Snowflake className="size-6 shrink-0 text-chart-3" aria-hidden="true" />
        <div>
          <h2 id="gelo-title" className="font-semibold text-card-foreground">
            Gelo
          </h2>
          <p className="text-sm text-muted-foreground">Alivia a dor, mas não trata o tendão. Prefira depois do exercício.</p>
        </div>
      </div>

      {correndo ? (
        <div className="mt-4 flex items-center gap-4" role="timer">
          <p className="flex-1 font-mono text-4xl font-bold tabular-nums text-foreground">{formatDuration(Math.ceil((fim - agora) / 1000))}</p>
          <Button variant="secondary" className="h-11 rounded-xl px-5" onClick={() => gravar(Date.now())}>
            Tirei o gelo
          </Button>
        </div>
      ) : esperando ? (
        <p className="mt-4 text-sm font-medium text-foreground" role="status">
          Pronto. Dê um descanso à pele até {hora.format(liberadoEm)}.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <Escolha label="Quanto tempo?" opcoes={MINUTOS} value={minutos} onChange={setMinutos} />
          <Button
            variant="secondary"
            className="h-11 rounded-xl"
            onClick={() => {
              liberarSom()
              gravar(Date.now() + minutos * 60_000)
            }}
          >
            Começar
          </Button>
        </div>
      )}

      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Sempre com um pano entre o gelo e a pele. Nunca sobre ferida.</li>
        <li>Tire antes se a pele ficar muito vermelha ou pálida, ou se formigar.</li>
        <li>Não durma com o gelo.</li>
        <li>Com diabetes, má circulação ou pouca sensibilidade, pergunte antes a um médico.</li>
      </ul>
    </section>
  )
}
