'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CheckinCard } from '@/components/fisio/checkin-card'
import { DaySummary } from '@/components/day-summary'
import { MealTimeline } from '@/components/meal-timeline'
import { WaterTracker } from '@/components/water-tracker'
import { WeekStrip } from '@/components/week-strip'
import { Reveal } from '@/components/reveal'
import { useMeals } from '@/hooks/use-meals'
import { useProfile } from '@/hooks/use-profile'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { Plus, Utensils } from 'lucide-react'
import { formatShortDate, toLocalDateString } from '@/lib/date'
import { calculateNutritionPlan, getBodyData } from '@/lib/fitness-plan'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  // useSearchParams precisa de Suspense no App Router
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  )
}

function Dashboard() {
  // Abre no dia atual (fuso local), a não ser que venha ?data= (ex.: depois de
  // editar uma refeição de outro dia). A escolha não é persistida de propósito.
  const params = useSearchParams()
  const [today, setToday] = useState(() => toLocalDateString())
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = params.get('data')
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today ? d : today
  })

  // Se o app ficar aberto e virar o dia, acompanha a nova data
  // (só move a seleção se o usuário estava olhando o "hoje" antigo).
  const todayRef = useRef(today)
  useEffect(() => {
    const syncToday = () => {
      const now = toLocalDateString()
      if (now === todayRef.current) return
      const previous = todayRef.current
      todayRef.current = now
      setToday(now)
      setSelectedDate((current) => (current === previous ? now : current))
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncToday()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', syncToday)
    const interval = setInterval(syncToday, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', syncToday)
      clearInterval(interval)
    }
  }, [])

  const {
    meals,
    totals,
    isLoading: mealsLoading,
    error: mealsError,
    mutate: reloadMeals,
    toggleMealComplete,
    selectFoodOption,
    deleteMeal,
  } = useMeals(selectedDate)
  const { profile, isLoading: profileLoading, error: profileError, mutate: reloadProfile } = useProfile()

  const avisaFalha = (titulo: string) => (error: unknown) => {
    console.error(titulo, error)
    toast.error(titulo, { description: 'Verifique sua conexão e tente novamente.' })
  }

  const isToday = selectedDate === today
  const shortDate = formatShortDate(selectedDate, today)

  // O conteúdo entra do lado do dia escolhido: anterior vem da esquerda, seguinte da direita
  const [direcao, setDirecao] = useState<'proximo' | 'anterior' | null>(null)
  const selecionarDia = (data: string) => {
    if (data === selectedDate) return
    setDirecao(data > selectedDate ? 'proximo' : 'anterior')
    setSelectedDate(data)
  }

  const metaCalorias = profile?.meta_calorias_diarias || 2000
  const macroGoals = useMemo(() => {
    const corpo = getBodyData(profile)
    if (!corpo) return null
    // A proteína segue o peso corporal; carboidrato e gordura dividem o que sobra da meta de calorias
    const plano = calculateNutritionPlan(corpo)
    const kcalProteina = plano.proteina_g * 4
    const fator = Math.max(0, metaCalorias - kcalProteina) / Math.max(1, plano.calorias - kcalProteina)
    return { proteina: plano.proteina_g, carboidratos: plano.carboidratos_g * fator, gordura: plano.gordura_g * fator }
  }, [profile, metaCalorias])

  if (profileLoading) return <DashboardSkeleton />

  // Sem os dados, zeros e a meta padrão pareceriam reais
  const semDados = (mealsError && meals.length === 0) || (profileError && !profile)

  return (
    <div className="flex flex-1 flex-col">
      <WeekStrip selected={selectedDate} today={today} onSelect={selecionarDia} />

      {semDados ? (
        <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
          <div>
            <p className="font-medium text-foreground">Não foi possível carregar {isToday ? 'seu dia' : shortDate}</p>
            <p className="text-sm text-muted-foreground">O que você registrou continua salvo. Verifique sua conexão.</p>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              void reloadMeals()
              void reloadProfile()
            }}
          >
            Tentar de novo
          </Button>
        </main>
      ) : (
        <main className="flex-1 overflow-x-clip px-4 pt-6 pb-8">
          <div
            key={selectedDate}
            className={cn('mx-auto max-w-lg space-y-6', direcao && `anim-dia-${direcao}`)}
          >
            <DaySummary
              consumed={totals.calorias}
              goal={metaCalorias}
              proteina={totals.proteina}
              carboidratos={totals.carboidratos}
              gordura={totals.gordura}
              macroGoals={macroGoals}
            />

            {isToday && <CheckinCard hoje={today} sumirQuandoFeito />}

            <WaterTracker
              date={selectedDate}
              metaAgua={profile?.meta_agua_ml || 2500}
              mlPorCopo={profile?.agua_por_copo_ml || 250}
            />

            <section aria-labelledby="refeicoes-title">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="refeicoes-title" className="text-lg font-semibold">
                  Refeições
                </h2>
                <Button asChild size="sm" variant="secondary" className="h-10 rounded-full px-4">
                  <Link href={isToday ? '/adicionar' : `/adicionar?data=${selectedDate}`}>
                    <Plus className="size-4" aria-hidden="true" />
                    Adicionar
                  </Link>
                </Button>
              </div>

              <Reveal loading={mealsLoading} skeleton={<MealsSkeleton />}>
                {meals.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
                    <Utensils className="size-8 text-muted-foreground" aria-hidden="true" />
                    <div>
                      <p className="font-medium text-foreground">
                        {isToday ? 'Nenhuma refeição ainda' : 'Nenhuma refeição neste dia'}
                      </p>
                      <p className="text-sm text-pretty text-muted-foreground">
                        {isToday
                          ? 'Registre o que comeu para ver quanto falta para a meta.'
                          : `Você não registrou refeições em ${shortDate}.`}
                      </p>
                    </div>
                  </div>
                ) : (
                  <MealTimeline
                    meals={meals}
                    onToggleComplete={(id, concluida) =>
                      toggleMealComplete(id, concluida).catch(avisaFalha('Não foi possível atualizar a refeição'))
                    }
                    onSelectOption={(itemId, optionId) =>
                      selectFoodOption(itemId, optionId).catch(avisaFalha('Não foi possível trocar o alimento'))
                    }
                    onDelete={deleteMeal}
                  />
                )}
              </Reveal>
            </section>
          </div>
        </main>
      )}
    </div>
  )
}

function MealsSkeleton() {
  return (
    <div className="space-y-2.5">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-[70px] rounded-2xl" />
      ))}
    </div>
  )
}

/** Mesmas medidas da tela pronta, para nada pular quando os dados chegam */
function DashboardSkeleton() {
  return (
    <div role="status" className="mx-auto w-full max-w-lg flex-1 px-4 pt-5">
      <span className="sr-only">Carregando...</span>
      <Skeleton className="h-8 w-24" />
      <Skeleton className="mt-2 h-4 w-44" />
      <Skeleton className="mt-3 h-15 rounded-2xl" />
      <div className="mt-6 flex items-center gap-5">
        <Skeleton className="size-[clamp(7.5rem,38vw,9.5rem)] shrink-0 rounded-full" />
        <div className="flex-1 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-5" />
          ))}
        </div>
      </div>
      <Skeleton className="mt-6 mb-6 h-[104px] rounded-2xl" />
      <MealsSkeleton />
    </div>
  )
}
