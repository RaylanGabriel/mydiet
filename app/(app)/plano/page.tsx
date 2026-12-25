'use client'

import { useMemo, useState } from 'react'
import { BookOpen, Pencil } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { BodyDataForm } from '@/components/plan/body-data-form'
import { NutritionPlanCard } from '@/components/plan/nutrition-plan-card'
import { MealPlanCard } from '@/components/plan/meal-plan-card'
import { TrainingPlanCard } from '@/components/plan/training-plan-card'
import { useProfile } from '@/hooks/use-profile'
import { DESCRICAO_PLANO, nomeTreinoDoPlano, useWorkouts } from '@/hooks/use-workouts'
import { useWeightGoal } from '@/hooks/use-weight-goal'
import { WeightGoalCard } from '@/components/plan/weight-goal-card'
import { WeightChartCard } from '@/components/plan/weight-chart-card'
import {
  OBJETIVO_OPTIONS,
  SCIENTIFIC_SOURCES,
  TEMPO_TREINO_PADRAO,
  calculateNutritionPlan,
  calculateTrainingPlan,
  getBodyData,
  primaryObjetivo,
  type BodyData,
  type Objetivo,
} from '@/lib/fitness-plan'

export default function PlanoPage() {
  const { profile, isLoading, updateProfile } = useProfile()
  const { workouts, isLoading: workoutsLoading, createFromPlan } = useWorkouts()
  const { logWeight } = useWeightGoal()
  const [editing, setEditing] = useState(false)

  const bodyData = useMemo(() => getBodyData(profile), [profile])
  const nutrition = useMemo(() => (bodyData ? calculateNutritionPlan(bodyData) : null), [bodyData])
  const training = useMemo(() => (bodyData ? calculateTrainingPlan(bodyData) : null), [bodyData])
  const jaCriados = useMemo(() => {
    const nomes = new Set(training?.workouts.map(nomeTreinoDoPlano))
    return workouts.some((w) => w.descricao === DESCRICAO_PLANO && nomes.has(w.nome))
  }, [training, workouts])
  const showForm = editing || !bodyData

  const changeObjetivos = async (objetivos: Objetivo[]) => {
    await updateProfile({ objetivos, objetivo: primaryObjetivo(objetivos) })
  }

  const handleSubmit = async (data: BodyData) => {
    const pesoAnterior = profile?.peso_kg != null ? Number(profile.peso_kg) : null
    const { prefere_fullbody, tempo_treino_min, ...rest } = data
    const temColuna = (col: string) => !!profile && col in profile
    try {
      await updateProfile({
        ...rest,
        objetivo: primaryObjetivo(data.objetivos),
        // Só envia a coluna se ela já existe (scripts 010 e 011) ou se a pessoa mudou o padrão,
        // para não quebrar o salvamento antes de o script ser executado.
        ...(prefere_fullbody || temColuna('prefere_fullbody') ? { prefere_fullbody } : {}),
        ...(tempo_treino_min !== TEMPO_TREINO_PADRAO || temColuna('tempo_treino_min') ? { tempo_treino_min } : {}),
      })
      // Peso alterado pelo formulário também entra no histórico de pesagens
      if (pesoAnterior !== data.peso_kg) {
        logWeight(data.peso_kg, { updateProfile: false }).catch(() => {
          // Tabela de pesagens pode não existir ainda (script 007); não bloqueia o plano
        })
      }
    } catch (error) {
      const message = String((error as { message?: string })?.message ?? '')
      if (message.includes('tempo_treino_min')) {
        const friendly = new Error('Para salvar o tempo por treino, execute o script scripts/011_plan_session_time.sql no SQL Editor do Supabase.')
        friendly.name = 'PlanSaveError'
        throw friendly
      }
      if (message.includes('prefere_fullbody')) {
        const friendly = new Error('Para salvar a opção full body, execute o script scripts/010_plan_fullbody.sql no SQL Editor do Supabase.')
        friendly.name = 'PlanSaveError'
        throw friendly
      }
      if (message.includes('objetivos')) {
        const friendly = new Error('Para salvar mais de um objetivo, execute o script scripts/006_plan_multiple_goals.sql no SQL Editor do Supabase.')
        friendly.name = 'PlanSaveError'
        throw friendly
      }
      throw error
    }
    setEditing(false)
  }

  if (isLoading) {
    return (
      <div role="status" className="mx-auto w-full max-w-lg flex-1 space-y-5 px-4 pt-6">
        <span className="sr-only">Carregando...</span>
        <Skeleton className="h-14 w-2/3" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  }

  const objetivoLabels = OBJETIVO_OPTIONS.filter((o) => bodyData?.objetivos.includes(o.value)).map((o) => o.label)

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Seu plano"
        subtitle={
          bodyData && nutrition && !editing
            ? nutrition.estrategia
            : 'Dieta e treino calculados a partir dos seus dados e de estudos científicos.'
        }
        action={
          bodyData &&
          !editing && (
            <Button variant="secondary" className="h-10 rounded-full px-4" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" />
              Editar
            </Button>
          )
        }
      />

      <main className="flex-1 px-4 py-6">
        <div className="mx-auto flex max-w-lg flex-col gap-5">
          {showForm ? (
            <section className="rounded-2xl border border-border bg-card p-4" aria-labelledby="dados-title">
              <h2 id="dados-title" className="mb-1 font-semibold text-card-foreground">
                Dados corporais
              </h2>
              <p className="mb-5 text-sm text-muted-foreground">
                Usamos essas informações apenas para calcular suas metas.
              </p>
              <BodyDataForm
                key={profile?.id}
                initial={profile ?? null}
                onSubmit={handleSubmit}
                onCancel={bodyData ? () => setEditing(false) : undefined}
              />
            </section>
          ) : (
            bodyData &&
            nutrition &&
            training && (
              <>
                <dl className="grid grid-cols-3 divide-x divide-border text-center">
                  {[
                    { label: 'Peso', value: `${bodyData.peso_kg.toString().replace('.', ',')} kg` },
                    { label: 'Altura', value: `${bodyData.altura_cm} cm` },
                    { label: `IMC, ${nutrition.imcClassificacao.toLowerCase()}`, value: nutrition.imc.toString().replace('.', ',') },
                  ].map((item) => (
                    <div key={item.label} className="flex flex-col-reverse justify-end px-2">
                      <dt className="text-xs text-muted-foreground">{item.label}</dt>
                      <dd className="text-lg font-bold tabular-nums text-foreground">{item.value}</dd>
                    </div>
                  ))}
                </dl>

                <Tabs defaultValue="dieta" className="gap-5">
                  <TabsList className="grid h-12 w-full grid-cols-3 rounded-xl p-1">
                    <TabsTrigger value="dieta" className="rounded-lg">Dieta</TabsTrigger>
                    <TabsTrigger value="treino" className="rounded-lg">Treino</TabsTrigger>
                    <TabsTrigger value="peso" className="rounded-lg">Peso</TabsTrigger>
                  </TabsList>

                <TabsContent value="peso" className="flex flex-col gap-5">
                <WeightGoalCard
                  bodyData={bodyData}
                  onChangeObjetivos={changeObjetivos}
                  onEditPlan={() => {
                    setEditing(true)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                />
                <WeightChartCard />
                </TabsContent>

                <TabsContent value="dieta" className="flex flex-col gap-5">
                <NutritionPlanCard
                  plan={nutrition}
                  applied={
                    profile?.meta_calorias_diarias === nutrition.calorias && profile?.meta_agua_ml === nutrition.agua_ml
                  }
                  onApply={() =>
                    updateProfile({ meta_calorias_diarias: nutrition.calorias, meta_agua_ml: nutrition.agua_ml })
                  }
                />
                <MealPlanCard plan={nutrition} />
                </TabsContent>

                <TabsContent value="treino">
                <TrainingPlanCard
                  plan={training}
                  jaCriados={jaCriados}
                  carregando={workoutsLoading}
                  onCreate={() => createFromPlan(training.workouts)}
                />
                </TabsContent>
                </Tabs>

                <details className="group rounded-2xl border border-border bg-card p-4">
                  <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-card-foreground">
                    <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
                    Fontes científicas
                    <span className="ml-auto text-xs font-normal text-muted-foreground group-open:hidden">Ver</span>
                  </summary>
                  <ul className="mt-3 flex flex-col gap-3">
                    {SCIENTIFIC_SOURCES.map((s) => (
                      <li key={s.citacao} className="text-sm leading-relaxed">
                        <p className="font-medium text-card-foreground">{s.tema}</p>
                        <p className="text-muted-foreground">{s.citacao}</p>
                      </li>
                    ))}
                  </ul>
                </details>

                <p className="text-center text-xs leading-relaxed text-muted-foreground text-pretty">
                  Estas sugestões são estimativas gerais e não substituem a orientação de um nutricionista,
                  médico ou profissional de educação física.
                </p>
              </>
            )
          )}
        </div>
      </main>
    </div>
  )
}
