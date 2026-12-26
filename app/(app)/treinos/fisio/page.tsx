'use client'

import { useEffect, useState } from 'react'
import { Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/reveal'
import { AfterCard } from '@/components/fisio/after-card'
import { CheckinCard } from '@/components/fisio/checkin-card'
import { IceTimer } from '@/components/fisio/ice-timer'
import { PhaseCard } from '@/components/fisio/phase-card'
import { SessionHistory } from '@/components/fisio/session-history'
import { SetupSheet } from '@/components/fisio/setup-sheet'
import { TodayCard } from '@/components/fisio/today-card'
import { WarningSigns } from '@/components/fisio/warning-signs'
import { TreinosTabs } from '@/components/workouts/treinos-tabs'
import { useFisio } from '@/hooks/use-fisio'
import { useHoje } from '@/hooks/use-hoje'
import { avaliarFase, diaDoPlano } from '@/lib/fisio'
import type { Onde } from '@/lib/fisio-types'

const CHAVE_ONDE = 'treino-fisio-onde'

export default function FisioPage() {
  const { planos, sessoes, checkins, carregado, error, isLoading, mutate } = useFisio()
  const hoje = useHoje()
  const [setup, setSetup] = useState(false)
  const [onde, setOnde] = useState<Onde>('casa')

  useEffect(() => {
    try {
      if (localStorage.getItem(CHAVE_ONDE) === 'academia') setOnde('academia')
    } catch {
      // Fica em casa
    }
  }, [])

  const mudarOnde = (valor: Onde) => {
    setOnde(valor)
    try {
      localStorage.setItem(CHAVE_ONDE, valor)
    } catch {
      // Só não lembra da próxima vez
    }
  }

  const dados = { sessoes, checkins, hoje }

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Fisioterapia"
        subtitle="Exercícios para os tendões, guiados pela dor"
        action={
          planos.length > 0 && (
            <Button variant="secondary" className="h-10 rounded-full px-4" onClick={() => setSetup(true)}>
              <Settings2 className="size-4" aria-hidden="true" />
              Tendões
            </Button>
          )
        }
      />
      <TreinosTabs />

      <main className="flex-1 px-4 py-6">
        <div className="mx-auto max-w-lg">
          <Reveal loading={isLoading} skeleton={<FisioSkeleton />}>
            {!carregado ? (
              <div
                className="flex flex-col items-center gap-3 rounded-2xl border border-border px-6 py-10 text-center"
                role="alert"
              >
                <p className="font-medium text-foreground">Não foi possível carregar a fisioterapia</p>
                {error?.name === 'MissingMigration' && <p className="text-sm text-muted-foreground">{error.message}</p>}
                <Button variant="outline" onClick={() => void mutate()}>
                  Tentar de novo
                </Button>
              </div>
            ) : planos.length === 0 ? (
              <div className="flex flex-col gap-6">
                <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-balance text-card-foreground">
                      Monte seu plano para o joelho e o Aquiles
                    </h2>
                    <p className="mt-2 text-sm text-pretty text-muted-foreground">
                      O tendão melhora com carga que aumenta aos poucos. Você anota a dor, e o app sugere quando avançar,
                      manter ou recuar.
                    </p>
                  </div>
                  <Button size="lg" className="h-12 rounded-xl text-base" onClick={() => setSetup(true)}>
                    Escolher os tendões
                  </Button>
                </div>
                <WarningSigns />
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                <CheckinCard hoje={hoje} />
                <AfterCard sessoes={sessoes} hoje={hoje} />
                <TodayCard dias={planos.map((p) => diaDoPlano(p, onde, dados))} onde={onde} onOnde={mudarOnde} />
                <section aria-labelledby="fases-title" className="flex flex-col gap-2.5">
                  <h2 id="fases-title" className="font-semibold text-foreground">
                    Sua evolução
                  </h2>
                  {planos.map((p) => (
                    <PhaseCard key={p.id} plano={p} avaliacao={avaliarFase(p, dados)} />
                  ))}
                </section>
                <IceTimer />
                <WarningSigns />
                <SessionHistory sessoes={sessoes} hoje={hoje} />
              </div>
            )}
          </Reveal>
        </div>
      </main>

      <SetupSheet open={setup} onOpenChange={setSetup} />
    </div>
  )
}

function FisioSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-[76px] rounded-2xl" />
      <Skeleton className="h-80 rounded-3xl" />
      <Skeleton className="h-52 rounded-2xl" />
    </div>
  )
}
