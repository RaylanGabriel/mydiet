'use client'

import { useState } from 'react'

/**
 * Mostra o esqueleto enquanto carrega e faz o conteúdo surgir quando chega.
 * Se os dados já estavam em cache (troca de aba), aparece direto, sem animação.
 */
export function Reveal({
  loading,
  skeleton,
  children,
}: {
  loading: boolean
  skeleton: React.ReactNode
  children: React.ReactNode
}) {
  const [carregou] = useState(loading)
  if (loading) {
    return (
      <div role="status">
        <span className="sr-only">Carregando...</span>
        {skeleton}
      </div>
    )
  }
  return <div className={carregou ? 'anim-surgir' : undefined}>{children}</div>
}
