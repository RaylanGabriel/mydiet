'use client'

import { useEffect, useState } from 'react'
import { toLocalDateString } from '@/lib/date'

/** Data de hoje, atualizada quando o app volta para a tela ou o dia vira com ele aberto */
export function useHoje() {
  const [hoje, setHoje] = useState(() => toLocalDateString())
  useEffect(() => {
    const atualizar = () => setHoje(toLocalDateString())
    document.addEventListener('visibilitychange', atualizar)
    const interval = setInterval(atualizar, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', atualizar)
      clearInterval(interval)
    }
  }, [])
  return hoje
}
