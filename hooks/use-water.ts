'use client'

import useSWR, { mutate as globalMutate } from 'swr'
import { createClient } from '@/lib/supabase/client'
import { getUserId } from '@/lib/supabase/get-user-id'

async function fetchWater(date: string): Promise<number> {
  const userId = await getUserId()
  if (!userId) throw new Error('Sessão expirada')
  const { data, error } = await createClient()
    .from('water_intake')
    .select('quantidade_ml')
    .eq('user_id', userId)
    .eq('data', date)
    .maybeSingle()
  if (error) throw error
  return data?.quantidade_ml ?? 0
}

async function saveWater(date: string, ml: number) {
  const userId = await getUserId()
  if (!userId) throw new Error('Sessão expirada')
  const { error } = await createClient()
    .from('water_intake')
    .upsert(
      { user_id: userId, data: date, quantidade_ml: ml, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,data' },
    )
  if (error) throw error
}

interface Queue {
  /** Próximo valor a gravar; toques seguidos só substituem este valor */
  next: number | null
  /** Último valor que o banco confirmou */
  saved: number
  done: Promise<void>
}

// Uma gravação por vez em cada dia: com requisições em paralelo, a mais antiga
// podia chegar por último e vencer.
const queues = new Map<string, Queue>()

async function drain(date: string, queue: Queue) {
  try {
    while (queue.next != null) {
      const ml = queue.next
      queue.next = null
      await saveWater(date, ml)
      queue.saved = ml
    }
  } catch (error) {
    await globalMutate(['water', date], queue.saved, { revalidate: false })
    throw error
  } finally {
    queues.delete(date)
  }
}

export function useWater(date: string) {
  const { data, error, isLoading, mutate } = useSWR(['water', date], () => fetchWater(date), {
    revalidateOnFocus: false,
  })

  /** Mostra o novo valor na hora e grava. Se falhar, volta ao último valor salvo e lança o erro. */
  const setWater = async (ml: number) => {
    const running = queues.get(date)
    void mutate(ml, { revalidate: false })
    if (running) {
      running.next = ml
      return running.done
    }
    const queue: Queue = { next: ml, saved: data ?? 0, done: Promise.resolve() }
    queues.set(date, queue)
    queue.done = drain(date, queue)
    return queue.done
  }

  return { waterMl: data ?? 0, error, isLoading, setWater, retry: () => mutate() }
}
