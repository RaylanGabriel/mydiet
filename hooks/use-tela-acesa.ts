'use client'

import { useEffect } from 'react'

/** Impede a tela de apagar enquanto `ativo`. Sem suporte no aparelho, não faz nada. */
export function useTelaAcesa(ativo: boolean) {
  useEffect(() => {
    if (!ativo || !('wakeLock' in navigator)) return
    let trava: WakeLockSentinel | null = null
    let cancelado = false
    const pedir = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const nova = await navigator.wakeLock.request('screen')
        if (cancelado) void nova.release()
        else trava = nova
      } catch {
        // Bateria fraca ou permissão negada: a tela só apaga como de costume
      }
    }
    void pedir()
    // O sistema solta a trava quando o app sai da tela
    document.addEventListener('visibilitychange', pedir)
    return () => {
      cancelado = true
      document.removeEventListener('visibilitychange', pedir)
      void trava?.release()
    }
  }, [ativo])
}
