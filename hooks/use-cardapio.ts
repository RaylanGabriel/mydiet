'use client'

import { useEffect, useMemo, useState } from 'react'
import type { NutritionPlan } from '@/lib/fitness-plan'
import { MEAL_COUNT_OPTIONS, buildMealPlan, type MealCount, type SwapSelection } from '@/lib/meal-plan'

/** Apagada ao sair da conta: veja PERSONAL_KEYS em lib/session.ts */
const STORAGE_KEY = 'mydiet-cardapio'

function readStored(): { refeicoes?: MealCount; sel?: SwapSelection } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return (raw && JSON.parse(raw)) || {}
  } catch {
    return {}
  }
}

/** Cardápio do plano com as preferências do aparelho: refeições por dia e trocas escolhidas. */
export function useCardapio(plan: NutritionPlan | null) {
  const [escolha, setEscolha] = useState<MealCount | null>(null)
  const [sel, setSel] = useState<SwapSelection>({})
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const stored = readStored()
    if (stored.refeicoes && MEAL_COUNT_OPTIONS.includes(stored.refeicoes)) setEscolha(stored.refeicoes)
    if (stored.sel && typeof stored.sel === 'object') setSel(stored.sel)
    setLoaded(true)
  }, [])

  const calorias = plan?.calorias ?? 0
  const proteina_g = plan?.proteina_g ?? 0
  const refeicoes: MealCount = escolha ?? (calorias > 2800 ? 6 : 5)

  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ refeicoes: escolha ?? undefined, sel }))
    } catch {
      // Sem armazenamento local: as escolhas valem só nesta visita
    }
  }, [escolha, sel, loaded])

  const meals = useMemo(
    () => (calorias > 0 ? buildMealPlan({ calorias, proteina_g }, refeicoes) : []),
    [calorias, proteina_g, refeicoes],
  )

  return { meals, refeicoes, setRefeicoes: setEscolha, sel, setSel, loaded }
}
