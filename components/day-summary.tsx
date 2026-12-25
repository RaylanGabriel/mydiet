import Link from 'next/link'
import { cn } from '@/lib/utils'

export interface MacroGoals {
  proteina: number
  carboidratos: number
  gordura: number
}

interface DaySummaryProps {
  consumed: number
  goal: number
  proteina: number
  carboidratos: number
  gordura: number
  /** Null enquanto a pessoa não preencheu os dados corporais no Plano */
  macroGoals: MacroGoals | null
}

const RAIO = 44
const VOLTA = 2 * Math.PI * RAIO
const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR')

export function DaySummary({ consumed, goal, proteina, carboidratos, gordura, macroGoals }: DaySummaryProps) {
  const restante = goal - consumed
  const passou = restante < 0
  const fracao = Math.min(consumed / goal, 1)

  const macros = [
    { label: 'Proteína', valor: proteina, meta: macroGoals?.proteina, cor: 'bg-chart-1' },
    { label: 'Carbo', valor: carboidratos, meta: macroGoals?.carboidratos, cor: 'bg-chart-2' },
    { label: 'Gordura', valor: gordura, meta: macroGoals?.gordura, cor: 'bg-chart-3' },
  ]

  return (
    <section aria-label="Resumo do dia" className="flex items-center gap-5">
      <div className="relative size-[clamp(7.5rem,38vw,9.5rem)] shrink-0">
        <svg className="size-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={RAIO} fill="none" strokeWidth="8" className="stroke-secondary" />
          <circle
            cx="50"
            cy="50"
            r={RAIO}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={VOLTA}
            strokeDashoffset={VOLTA * (1 - fracao)}
            className={cn(
              'transition-[stroke-dashoffset] duration-500 ease-out',
              passou ? 'stroke-warning' : 'stroke-chart-1',
              consumed <= 0 && 'opacity-0',
            )}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs text-muted-foreground">{passou ? 'passou' : 'faltam'}</span>
          <span className="text-3xl leading-tight font-bold tracking-tight tabular-nums text-foreground">
            {fmt(Math.abs(restante))}
          </span>
          <span className="text-xs text-muted-foreground">kcal</span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        <p className="text-sm text-muted-foreground">
          <strong className="font-semibold tabular-nums text-foreground">{fmt(consumed)}</strong> de {fmt(goal)} kcal
        </p>
        {macros.map((m) => (
          <div key={m.label}>
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate text-muted-foreground">{m.label}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                <strong className="font-semibold text-foreground">{fmt(m.valor)}</strong>
                {m.meta ? ` / ${fmt(m.meta)} g` : ' g'}
              </span>
            </div>
            {!!m.meta && (
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn('h-full origin-left rounded-full transition-transform duration-500 ease-out', m.cor)}
                  style={{ transform: `scaleX(${Math.min(m.valor / m.meta, 1)})` }}
                />
              </div>
            )}
          </div>
        ))}
        {!macroGoals && (
          <Link href="/plano" className="inline-block text-xs font-medium text-primary underline-offset-4 hover:underline">
            Calcular metas de macros
          </Link>
        )}
      </div>
    </section>
  )
}
