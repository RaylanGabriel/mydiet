import { ViewTransition } from 'react'
import { cn } from '@/lib/utils'

/**
 * Capa do treino. O mesmo nome na lista e na ficha faz o navegador animar a
 * imagem de um lugar ao outro. Só pode haver uma por treino em cada tela.
 */
export function WorkoutCover({
  workoutId,
  url,
  alt = '',
  className,
}: {
  workoutId: string
  url: string
  alt?: string
  className?: string
}) {
  return (
    <ViewTransition name={`capa-${workoutId}`} share="capa" default="none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} className={cn('h-full w-full object-cover', className)} />
    </ViewTransition>
  )
}
