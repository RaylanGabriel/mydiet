'use client'

import useSWR, { mutate as globalMutate } from 'swr'
import { createClient } from '@/lib/supabase/client'
import { getUserId } from '@/lib/supabase/get-user-id'
import type { Meal, MealItem, FoodOption, MealType } from '@/lib/types'

export type MealWithItems = Meal & { 
  items: (MealItem & { options: FoodOption[] })[] 
}

async function fetchMeals(date: string): Promise<MealWithItems[]> {
  const supabase = createClient()
  
  const { data: meals, error: mealsError } = await supabase
    .from('meals')
    .select('*')
    .eq('data', date)
    .order('ordem', { ascending: true })
    .order('horario', { ascending: true })

  if (mealsError) throw mealsError
  if (!meals || meals.length === 0) return []

  const mealIds = meals.map(m => m.id)

  const { data: items, error: itemsError } = await supabase
    .from('meal_items')
    .select('*')
    .in('meal_id', mealIds)
    .order('ordem', { ascending: true })

  if (itemsError) throw itemsError

  const itemIds = items?.map(i => i.id) || []

  let options: FoodOption[] = []
  if (itemIds.length > 0) {
    const { data: optionsData, error: optionsError } = await supabase
      .from('food_options')
      .select('*')
      .in('meal_item_id', itemIds)

    if (optionsError) throw optionsError
    options = optionsData || []
  }

  return meals.map(meal => ({
    ...meal,
    items: (items || [])
      .filter(item => item.meal_id === meal.id)
      .map(item => ({
        ...item,
        options: options.filter(opt => opt.meal_item_id === item.id)
      }))
  }))
}

/** Uma refeição com os itens, para abrir no formulário de edição. */
export async function fetchMeal(id: string): Promise<(Meal & { items: MealItem[] }) | null> {
  const supabase = createClient()
  const { data: meal, error } = await supabase.from('meals').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  if (!meal) return null
  const { data: items, error: itemsError } = await supabase
    .from('meal_items')
    .select('*')
    .eq('meal_id', id)
    .order('ordem', { ascending: true })
  if (itemsError) throw itemsError
  return { ...meal, items: items ?? [] }
}

export interface MealItemDraft {
  /** id em `meal_items` quando o item já existe (edição) */
  dbId?: string
  nome: string
  quantidade: string
  calorias: number
  proteina: number
  carboidratos: number
  gordura: number
}

export interface MealDraft {
  /** Presente ao editar uma refeição existente */
  id?: string
  /**
   * Refeição nova: id gerado uma vez por formulário. Repetir o envio depois de
   * uma falha regrava a mesma refeição em vez de criar outra.
   */
  novoId: string
  data: string
  tipo: MealType
  nome: string
  horario: string
  ordem: number
  /** Refeição nova que já entra marcada como feita */
  concluida?: boolean
  items: MealItemDraft[]
}

/** Refeições novas cujo envio falhou no meio: podem ter deixado itens no banco. */
const incompletas = new Set<string>()

/**
 * Cria ou atualiza uma refeição. Os itens são gravados de uma vez só (ou todos
 * ou nenhum) e os removidos só saem depois disso, então uma falha no meio nunca
 * apaga o que já estava salvo, e tentar de novo leva ao mesmo resultado.
 */
export async function saveMeal(draft: MealDraft): Promise<string> {
  const supabase = createClient()
  const userId = await getUserId()
  if (!userId) throw new Error('Sessão expirada')

  const editando = !!draft.id
  const mealId = draft.id ?? draft.novoId
  const agora = new Date().toISOString()
  const campos = {
    nome: draft.nome,
    horario: draft.horario,
    tipo: draft.tipo,
    ordem: draft.ordem,
    updated_at: agora,
  }
  const rows = draft.items
    .filter((item) => item.nome.trim() !== '')
    .map((item, ordem) => ({
      id: item.dbId ?? crypto.randomUUID(),
      meal_id: mealId,
      user_id: userId,
      nome: item.nome.trim(),
      quantidade: item.quantidade,
      calorias: Math.round(item.calorias),
      proteina: item.proteina,
      carboidratos: item.carboidratos,
      gordura: item.gordura,
      ordem,
      updated_at: agora,
    }))

  try {
    const { error } = editando
      ? await supabase.from('meals').update(campos).eq('id', mealId)
      : await supabase.from('meals').upsert({ ...campos, id: mealId, user_id: userId, data: draft.data, concluida: draft.concluida ?? false })
    if (error) throw error

    if (rows.length > 0) {
      const { error: itemsError } = await supabase.from('meal_items').upsert(rows)
      if (itemsError) throw itemsError
    }

    if (editando || incompletas.has(mealId)) {
      let sobras = supabase.from('meal_items').delete().eq('meal_id', mealId)
      if (rows.length > 0) sobras = sobras.not('id', 'in', `(${rows.map((row) => row.id).join(',')})`)
      const { error: deleteError } = await sobras
      if (deleteError) throw deleteError
    }
  } catch (error) {
    if (!editando) {
      incompletas.add(mealId)
      // Não deixa uma refeição vazia no dia. Se isto também falhar (sem rede),
      // o próximo envio usa o mesmo id e conserta.
      await supabase.from('meals').delete().eq('id', mealId)
    }
    throw error
  }

  incompletas.delete(mealId)
  await globalMutate(['meals', draft.data])
  return mealId
}

export function useMeals(date: string) {
  const { data, error, isLoading, mutate } = useSWR(
    ['meals', date],
    () => fetchMeals(date),
    {
      revalidateOnFocus: false,
    }
  )

  /** Muda na tela na hora; se a gravação falhar, volta ao que era e lança o erro. */
  const toggleMealComplete = async (mealId: string, concluida: boolean) => {
    const marcar = (meals: MealWithItems[] | undefined, valor: boolean) =>
      (meals ?? []).map((meal) => (meal.id === mealId ? { ...meal, concluida: valor } : meal))

    await mutate((current) => marcar(current, concluida), { revalidate: false })
    const { error: updateError } = await createClient()
      .from('meals')
      .update({ concluida, updated_at: new Date().toISOString() })
      .eq('id', mealId)
    if (updateError) {
      await mutate((current) => marcar(current, !concluida), { revalidate: false })
      throw updateError
    }
  }

  const deleteMeal = async (mealId: string) => {
    const supabase = createClient()
    
    // Delete will cascade to meal_items and food_options
    const { error } = await supabase
      .from('meals')
      .delete()
      .eq('id', mealId)

    if (error) throw error

    await mutate()
  }

  const selectFoodOption = async (itemId: string, optionId: string) => {
    const supabase = createClient()
    
    // First, get the option details
    const { data: option, error: optionError } = await supabase
      .from('food_options')
      .select('*')
      .eq('id', optionId)
      .single()

    if (optionError) throw optionError

    // Update the meal item with the option's values
    const { error: itemError } = await supabase
      .from('meal_items')
      .update({
        nome: option.nome,
        quantidade: option.quantidade,
        calorias: option.calorias,
        proteina: option.proteina,
        carboidratos: option.carboidratos,
        gordura: option.gordura,
        updated_at: new Date().toISOString(),
      })
      .eq('id', itemId)
    if (itemError) throw itemError

    // Mark this option as active, others as inactive
    const { error: clearError } = await supabase
      .from('food_options')
      .update({ is_active: false })
      .eq('meal_item_id', itemId)
    if (clearError) throw clearError

    const { error: activeError } = await supabase
      .from('food_options')
      .update({ is_active: true })
      .eq('id', optionId)
    if (activeError) throw activeError

    await mutate()
  }

  const totals = (data || []).reduce(
    (acc, meal) => {
      meal.items.forEach((item) => {
        acc.calorias += item.calorias
        acc.proteina += item.proteina || 0
        acc.carboidratos += item.carboidratos || 0
        acc.gordura += item.gordura || 0
      })
      return acc
    },
    { calorias: 0, proteina: 0, carboidratos: 0, gordura: 0 }
  )

  return {
    meals: data || [],
    totals,
    isLoading,
    error,
    toggleMealComplete,
    deleteMeal,
    selectFoodOption,
    mutate,
  }
}
