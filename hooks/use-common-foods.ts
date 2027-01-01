'use client'

import useSWR from 'swr'
import { createClient } from '@/lib/supabase/client'
import type { CommonFood } from '@/lib/types'

/** Base de alimentos compartilhada. Revalide com `mutate('common-foods')` depois de inserir. */
export function useCommonFoods() {
  const { data: foods = [], isLoading } = useSWR<CommonFood[]>(
    'common-foods',
    async () => {
      const supabase = createClient()
      const { data, error } = await supabase.from('common_foods').select('*').order('nome')
      if (error) throw error
      return (data ?? []).map((food) => ({ ...food, source: 'supabase' as const }))
    },
    { revalidateOnFocus: false },
  )
  return { foods, isLoading }
}
