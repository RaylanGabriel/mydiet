'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Dumbbell, Play, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/reveal'
import { TreinosTabs } from '@/components/workouts/treinos-tabs'
import { WorkoutCover } from '@/components/workouts/workout-cover'
import { useWorkouts, useWorkoutSessions } from '@/hooks/use-workouts'
import { CreateWorkoutDialog } from '@/components/workouts/create-workout-dialog'
import { WorkoutHistory } from '@/components/workouts/workout-history'
import { WorkoutCalendar } from '@/components/workouts/workout-calendar'
import {
  DIAS_SEMANA,
  estimateWorkoutMinutes,
  muscleGroupsOf,
  workoutLetter,
  type Workout,
} from '@/lib/workout-types'
import { useActiveWorkout } from '@/lib/active-workout'

export default function TreinosPage() {
  const router = useRouter()
  const { workouts, isLoading, error, mutate, createWorkout } = useWorkouts()
  const { sessions, isLoading: sessionsLoading } = useWorkoutSessions()
  const [createOpen, setCreateOpen] = useState(false)
  const active = useActiveWorkout()

  const today = new Date().getDay()
  const todayWorkout = workouts.find((w) => w.dias_semana?.includes(today))

  const outros = workouts.filter((w) => w.id !== todayWorkout?.id)

  const weekStart = new Date()
  weekStart.setHours(0, 0, 0, 0)
  weekStart.setDate(weekStart.getDate() - weekStart.getDay())
  const sessionsThisWeek = sessions.filter((s) => new Date(s.iniciado_em) >= weekStart).length

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Treinos"
        subtitle={
          sessionsLoading
            ? 'Suas fichas e seu histórico'
            : sessionsThisWeek === 0
            ? 'Nenhum treino feito nesta semana'
            : `${sessionsThisWeek} ${sessionsThisWeek === 1 ? 'treino feito' : 'treinos feitos'} nesta semana`
        }
        action={
          <Button variant="secondary" className="h-10 rounded-full px-4" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Novo
          </Button>
        }
      />
      <TreinosTabs />

      <main className="flex-1 px-4 py-6">
        <div className="mx-auto flex max-w-lg flex-col gap-6">
          <Reveal loading={isLoading} skeleton={<TreinosSkeleton />}>
            {error && workouts.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-border px-6 py-10 text-center" role="alert">
                <p className="font-medium text-foreground">Não foi possível carregar seus treinos</p>
                <Button variant="outline" onClick={() => void mutate()}>
                  Tentar de novo
                </Button>
              </div>
            ) : workouts.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
                <Dumbbell className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
                <div>
                  <p className="font-medium text-foreground">Nenhum treino criado</p>
                  <p className="text-sm text-muted-foreground">Crie seu Treino A, B, C para começar.</p>
                </div>
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Criar primeiro treino
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                {todayWorkout && (
                  <TodayWorkout workout={todayWorkout} emAndamento={active?.workoutId === todayWorkout.id} />
                )}
                {outros.length > 0 && (
                  <section aria-labelledby="fichas-title">
                    <h2 id="fichas-title" className="mb-3 font-semibold text-foreground">
                      {todayWorkout ? 'Outras fichas' : 'Fichas de treino'}
                    </h2>
                    <ul className="flex flex-col gap-2.5">
                      {outros.map((workout) => (
                        <li key={workout.id}>
                          <WorkoutRow workout={workout} emAndamento={active?.workoutId === workout.id} />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </Reveal>

          <WorkoutCalendar />

          <WorkoutHistory />
        </div>
      </main>

      <CreateWorkoutDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        suggestedName={`Treino ${String.fromCharCode(65 + workouts.length)}`}
        onCreate={async (input) => {
          const id = await createWorkout(input)
          setCreateOpen(false)
          router.push(`/treinos/${id}`)
        }}
      />
    </div>
  )
}

function resumo(workout: Workout) {
  const total = workout.workout_exercises.length
  const minutos = estimateWorkoutMinutes(workout.workout_exercises)
  return `${total} ${total === 1 ? 'exercício' : 'exercícios'}${minutos > 0 ? ` · ~${minutos} min` : ''}`
}

/** O treino do dia ganha destaque: é o que a pessoa veio fazer */
function TodayWorkout({ workout, emAndamento }: { workout: Workout; emAndamento: boolean }) {
  const vazio = workout.workout_exercises.length === 0
  const grupos = muscleGroupsOf(workout.workout_exercises)

  return (
    <section aria-label="Treino de hoje" className="overflow-hidden rounded-3xl border border-border bg-card">
      <Link href={`/treinos/${workout.id}`} className="block" aria-label={`Abrir ${workout.nome}`}>
        {workout.capa_url && (
          <div className="aspect-[16/8] overflow-hidden bg-muted">
            <WorkoutCover workoutId={workout.id} url={workout.capa_url} />
          </div>
        )}
        <div className="px-4 pt-4">
          <p className="text-sm font-medium text-primary">Hoje</p>
          <h2 className="text-xl font-bold tracking-tight text-balance text-card-foreground">{workout.nome}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{resumo(workout)}</p>
          {grupos.length > 0 && <p className="mt-0.5 truncate text-sm text-muted-foreground">{grupos.join(', ')}</p>}
        </div>
      </Link>
      <div className="p-4">
        {vazio ? (
          <Button asChild size="lg" variant="outline" className="h-12 w-full rounded-xl text-base">
            <Link href={`/treinos/${workout.id}`}>Adicionar exercícios</Link>
          </Button>
        ) : (
          <Button asChild size="lg" className="h-12 w-full rounded-xl text-base">
            <Link href={`/treinos/${workout.id}/executar`}>
              <Play className="size-5" aria-hidden="true" />
              {emAndamento ? 'Continuar treino' : 'Iniciar treino'}
            </Link>
          </Button>
        )}
      </div>
    </section>
  )
}

function WorkoutRow({ workout, emAndamento }: { workout: Workout; emAndamento: boolean }) {
  const dias = [...(workout.dias_semana ?? [])].sort().map((d) => DIAS_SEMANA[d])

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-2.5">
      <Link href={`/treinos/${workout.id}`} className="toque flex min-w-0 flex-1 items-center gap-3">
        <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary text-xl font-bold text-secondary-foreground">
          {workout.capa_url ? (
            <WorkoutCover workoutId={workout.id} url={workout.capa_url} />
          ) : (
            workoutLetter(workout.nome)
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-card-foreground">{workout.nome}</span>
          <span className="block truncate text-sm text-muted-foreground">{resumo(workout)}</span>
          {dias.length > 0 && <span className="block truncate text-sm text-muted-foreground">{dias.join(', ')}</span>}
        </span>
      </Link>
      {workout.workout_exercises.length > 0 && (
        <Button asChild variant="secondary" size="icon" className="size-11 rounded-full">
          <Link
            href={`/treinos/${workout.id}/executar`}
            aria-label={`${emAndamento ? 'Continuar' : 'Iniciar'} ${workout.nome}`}
          >
            <Play className="size-5" aria-hidden="true" />
          </Link>
        </Button>
      )}
    </div>
  )
}

function TreinosSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-80 rounded-3xl" />
      <div className="space-y-2.5">
        <Skeleton className="h-[86px] rounded-2xl" />
        <Skeleton className="h-[86px] rounded-2xl" />
      </div>
    </div>
  )
}
