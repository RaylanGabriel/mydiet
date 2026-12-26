'use client'

import { cn } from '@/lib/utils'

const NIVEIS = Array.from({ length: 11 }, (_, i) => i)

const cor = (n: number) =>
  n <= 3 ? 'border-success bg-success text-success-foreground' : n <= 5 ? 'border-warning bg-warning text-warning-foreground' : 'border-destructive bg-destructive text-white'

/** Nota de dor de 0 a 10, em duas linhas para os botões caberem no dedo */
export function PainScale({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-baseline justify-between gap-2 text-sm font-medium text-foreground first-letter:uppercase">
        {label}
      </legend>
      <div className="grid grid-cols-6 gap-1.5" role="radiogroup" aria-label={`${label}, dor de 0 a 10`}>
        {NIVEIS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}${n === 0 ? ', sem dor' : n === 10 ? ', pior dor possível' : ''}`}
            onClick={() => onChange(n)}
            className={cn(
              'h-11 rounded-lg border text-base font-semibold tabular-nums transition-colors',
              value === n ? cor(n) : 'border-input bg-background text-foreground hover:bg-muted',
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function PainLegend() {
  return <p className="text-xs text-muted-foreground">0 é sem dor e 10 é a pior dor possível.</p>
}

/** Botões de escolha única (perna, local da dor, tempo de rigidez) */
export function Escolha<T extends string | number>({
  label,
  opcoes,
  value,
  onChange,
}: {
  label: string
  opcoes: { valor: T; texto: string; detalhe?: string }[]
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={value === o.valor}
            onClick={() => onChange(o.valor)}
            className={cn(
              'min-h-11 rounded-lg border px-3.5 py-2 text-left text-sm font-medium transition-colors',
              o.detalhe && 'w-full',
              value === o.valor ? 'border-primary bg-primary/10 text-foreground' : 'border-input bg-background text-foreground hover:bg-muted',
            )}
          >
            {o.texto}
            {o.detalhe && <span className="block text-xs font-normal text-muted-foreground">{o.detalhe}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
