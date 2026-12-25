'use client'

import { toast } from 'sonner'
import { Check, Droplets, Minus, Plus } from 'lucide-react'
import { useWater } from '@/hooks/use-water'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

interface WaterTrackerProps {
  date: string
  metaAgua?: number
  /** ml adicionados por toque (configurável no perfil) */
  mlPorCopo?: number
}

/** Só para barrar engano: ninguém bebe mais que isso em um dia */
const MAX_ML = 15_000
const fmt = (n: number) => n.toLocaleString('pt-BR')

export function WaterTracker({ date, metaAgua = 2500, mlPorCopo = 250 }: WaterTrackerProps) {
  const passo = Math.max(50, mlPorCopo)
  const { waterMl, error, isLoading, setWater, retry } = useWater(date)
  const bateu = waterMl >= metaAgua

  const updateWater = (ml: number) => {
    setWater(Math.max(0, Math.min(ml, MAX_ML))).catch((saveError) => {
      console.error('Erro ao salvar consumo de água:', saveError)
      // id fixo: vários toques seguidos geram um aviso só
      toast.error('Não foi possível salvar a água', { id: 'agua', description: 'Verifique sua conexão e tente novamente.' })
    })
  }

  if (isLoading) return <Skeleton className="h-[104px] rounded-2xl" />

  // Sem o valor atual, um toque no + gravaria por cima do que já foi registrado
  if (error) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4" role="alert">
        <p className="text-sm text-muted-foreground">Não foi possível carregar o consumo de água.</p>
        <Button variant="outline" size="sm" onClick={() => retry()}>
          Tentar de novo
        </Button>
      </div>
    )
  }

  return (
    <section aria-label="Água" className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            {bateu ? (
              <Check className="size-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            ) : (
              <Droplets className="size-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            )}
            {bateu ? 'Meta de água batida' : 'Água'}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground" aria-live="polite">
            <strong className="text-xl font-bold tabular-nums text-foreground">{fmt(waterMl)}</strong> / {fmt(metaAgua)} ml
          </p>
        </div>
        <button
          type="button"
          onClick={() => updateWater(waterMl - passo)}
          disabled={waterMl === 0}
          aria-label={`Remover ${passo} ml`}
          className="toque flex size-11 items-center justify-center rounded-full bg-muted text-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => updateWater(waterMl + passo)}
          aria-label={`Adicionar ${passo} ml`}
          className="toque flex h-11 items-center gap-1 rounded-full bg-blue-600 pr-4 pl-3 text-sm font-semibold tabular-nums text-white"
        >
          <Plus className="size-5" aria-hidden="true" />
          {fmt(passo)} ml
        </button>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-500/15">
        <div
          className="h-full origin-left rounded-full bg-blue-500 transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${Math.min(waterMl / metaAgua, 1)})` }}
        />
      </div>
    </section>
  )
}
