'use client'

import { Check, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { mealTotals, selectedPortion, type MealId, type PlannedMeal, type SwapSelection } from '@/lib/meal-plan'
import { medidoDoPlano, textoQuantidade } from '@/lib/medido'
import { cn } from '@/lib/utils'

interface PlanSuggestionCardProps {
  meal: PlannedMeal
  sel: SwapSelection
  /** Refeições do plano que cabem no tipo escolhido (ex.: café e lanche da manhã) */
  opcoes: PlannedMeal[]
  onEscolher: (id: MealId) => void
  /** Nome com que esta refeição já aparece no dia */
  jaRegistrada: string | null
  salvando: boolean
  onComi: () => void
  onAjustar: () => void
}

/** A refeição do cardápio, para registrar com um toque ou ajustar antes de salvar. */
export function PlanSuggestionCard({
  meal,
  sel,
  opcoes,
  onEscolher,
  jaRegistrada,
  salvando,
  onComi,
  onAjustar,
}: PlanSuggestionCardProps) {
  const livres = meal.itens.flatMap((item) => (item.livre ? [item.livre.texto] : []))

  return (
    <section aria-labelledby="sugestao-title" className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="sugestao-title" className="font-semibold">
          Do seu plano
        </h2>
        <p className="shrink-0 text-sm font-semibold tabular-nums">{Math.round(mealTotals(meal, sel).kcal)} kcal</p>
      </div>

      {opcoes.length > 1 && (
        <div role="group" aria-label="Refeição do plano" className="mt-3 flex rounded-full bg-muted p-1">
          {opcoes.map((opcao) => (
            <button
              key={opcao.id}
              type="button"
              aria-pressed={opcao.id === meal.id}
              onClick={() => onEscolher(opcao.id)}
              className={cn(
                'toque h-10 flex-1 rounded-full px-2 text-sm font-medium',
                opcao.id === meal.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
              )}
            >
              {opcao.nome}
            </button>
          ))}
        </div>
      )}

      <ul className="mt-3 space-y-1.5 text-sm">
        {meal.itens.map((item) => {
          const porcao = selectedPortion(item, sel)
          if (!porcao) return null
          const medido = medidoDoPlano(porcao.foodId, [meal.id])
          return (
            <li key={item.id} className="flex justify-between gap-3">
              <span className="min-w-0">{medido.nome}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{textoQuantidade(medido, porcao.gramas)}</span>
            </li>
          )
        })}
      </ul>
      {livres.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{livres.join('. ')}.</p>}
      {jaRegistrada && <p className="mt-2 text-xs font-medium text-foreground">Você já registrou {jaRegistrada.toLowerCase()} neste dia.</p>}

      <div className="mt-4 flex gap-2">
        <Button type="button" onClick={onComi} disabled={salvando} className="h-11 flex-1 rounded-xl">
          {salvando ? <Spinner /> : <Check className="size-4" aria-hidden="true" />}
          Comi isso
        </Button>
        <Button type="button" variant="secondary" onClick={onAjustar} disabled={salvando} className="h-11 flex-1 rounded-xl">
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Ajustar
        </Button>
      </div>
    </section>
  )
}
