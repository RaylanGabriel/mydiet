import { ExternalLink } from 'lucide-react'
import { youtubeSearchUrl } from '@/components/workouts/exercise-video'
import { FONTES, type FisioExercicio } from '@/lib/fisio-catalogo'

/** Como fazer, dica de carga, vídeo e de onde veio a dose */
export function ExerciseInfo({ ex }: { ex: FisioExercicio }) {
  const fonte = FONTES[ex.fonte]
  return (
    <div className="space-y-3 text-sm">
      <ol className="list-decimal space-y-1.5 pl-5 text-foreground">
        {ex.passos.map((passo) => (
          <li key={passo}>{passo}</li>
        ))}
      </ol>
      {ex.comCarga && ex.carga && (
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">Carga:</span> {ex.carga}
        </p>
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <a
          href={youtubeSearchUrl(ex.busca)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center gap-1.5 font-medium text-primary"
        >
          Ver vídeos no YouTube
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
        <a
          href={fonte.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center text-muted-foreground underline underline-offset-2"
        >
          Fonte: {fonte.nome}
        </a>
      </p>
    </div>
  )
}
