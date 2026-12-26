'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ExerciseInfo } from '@/components/fisio/exercise-info'
import { estimarMinutos, montarPassos, type DiaDoPlano } from '@/lib/fisio'
import { lerAndamento } from '@/lib/fisio-andamento'
import { doseTexto, NOME_TIPO, type FisioExercicio } from '@/lib/fisio-catalogo'
import { NOME_TENDAO, type Onde } from '@/lib/fisio-types'
import { cn } from '@/lib/utils'

export function TodayCard({ dias, onde, onOnde }: { dias: DiaDoPlano[]; onde: Onde; onOnde: (onde: Onde) => void }) {
  const [emAndamento, setEmAndamento] = useState(false)
  useEffect(() => setEmAndamento(!!lerAndamento()), [])

  const comExercicio = dias.filter((d) => d.exercicios.length > 0)
  const passos = montarPassos(comExercicio)
  const feito = comExercicio.length > 0 && comExercicio.every((d) => d.feitoHoje)
  const temCarga = dias.some((d) => d.tipo === 'forca' && !d.feitoHoje)

  return (
    <section className="rounded-3xl border border-border bg-card p-4" aria-labelledby="hoje-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="hoje-title" className="text-xl font-bold tracking-tight text-card-foreground">
            Hoje
          </h2>
          <p className="text-sm text-muted-foreground">
            {passos.length === 0 ? 'Dia livre' : feito ? 'Sessão feita' : `Cerca de ${estimarMinutos(passos)} min`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label="Onde vai treinar">
          {(['casa', 'academia'] as const).map((o) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={onde === o}
              onClick={() => onOnde(o)}
              className={cn(
                'h-9 rounded-lg px-3 text-sm font-medium transition-colors',
                onde === o ? 'bg-card text-card-foreground shadow-sm' : 'text-muted-foreground',
              )}
            >
              {o === 'casa' ? 'Casa' : 'Academia'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {dias.map((dia) => (
          <div key={dia.plano.id}>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-card-foreground">
              {NOME_TENDAO[dia.plano.tendao]}
              <span className="font-normal text-muted-foreground">
                {dia.tipo ? NOME_TIPO[dia.tipo] : 'Descanso'}
                {dia.leve && ' leve'}
              </span>
              {dia.feitoHoje && <Check className="size-4 text-success" aria-label="Feito hoje" />}
            </p>
            {dia.motivo && <p className="mt-1 text-sm text-pretty text-muted-foreground">{dia.motivo}</p>}
            {dia.exercicios.length > 0 && (
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {dia.exercicios.map((ex) => (
                  <ExerciseRow key={ex.id} ex={ex} />
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {temCarga && onde === 'academia' && (
        <p className="mt-4 text-sm text-pretty text-muted-foreground">
          Hoje estes exercícios entram no lugar de leg press, extensora e panturrilha da sua ficha. Fazer os dois dobra a
          carga no tendão.
        </p>
      )}

      {(passos.length > 0 || emAndamento) && (
        <Button
          asChild
          size="lg"
          variant={feito && !emAndamento ? 'secondary' : 'default'}
          className="mt-4 h-12 w-full rounded-xl text-base"
        >
          <Link href={`/treinos/fisio/executar?onde=${onde}`}>
            <Play className="size-5" aria-hidden="true" />
            {emAndamento ? 'Continuar sessão' : feito ? 'Fazer de novo' : 'Começar sessão'}
          </Link>
        </Button>
      )}
    </section>
  )
}

function ExerciseRow({ ex }: { ex: FisioExercicio }) {
  const [aberto, setAberto] = useState(false)
  return (
    <li>
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
        className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left"
      >
        <span className="min-w-0 flex-1 text-sm font-medium text-card-foreground">{ex.nome}</span>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{doseTexto(ex)}</span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-muted-foreground transition-transform', aberto && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
      {aberto && (
        <div className="px-3 pb-3">
          <ExerciseInfo ex={ex} />
        </div>
      )}
    </li>
  )
}
