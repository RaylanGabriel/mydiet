import { TriangleAlert } from 'lucide-react'

export function WarningSigns() {
  return (
    <details className="group rounded-2xl border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 font-semibold text-card-foreground [&::-webkit-details-marker]:hidden">
        <TriangleAlert className="size-6 shrink-0 text-destructive" aria-hidden="true" />
        Quando parar e procurar atendimento
      </summary>
      <div className="space-y-4 border-t border-border p-4 text-sm text-muted-foreground">
        <div>
          <p className="font-medium text-foreground">Vá na hora</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Estalo ou sensação de chute no calcanhar, sem conseguir apontar o pé para baixo.</li>
            <li>Estalo no joelho com dor ou inchaço forte, ou sem conseguir esticar a perna.</li>
            <li>Dor latejante e inchaço em uma panturrilha, com a pele quente ou escura.</li>
          </ul>
          <p className="mt-2">
            Com falta de ar ou dor no peito, ligue{' '}
            <a href="tel:192" className="font-semibold text-foreground underline underline-offset-2">
              192 (SAMU)
            </a>
            .
          </p>
        </div>
        <div>
          <p className="font-medium text-foreground">Marque uma consulta</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Joelho ou tornozelo inchado, vermelho e quente.</li>
            <li>Dor no tendão durante ou meses depois de usar ciprofloxacino ou levofloxacino. Se ainda estiver tomando, fale com o médico hoje.</li>
            <li>Nenhuma melhora depois de 6 a 12 semanas de exercícios.</li>
          </ul>
        </div>
      </div>
    </details>
  )
}
