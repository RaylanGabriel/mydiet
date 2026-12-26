'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { FisioRunner } from '@/components/fisio/fisio-runner'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useFisio } from '@/hooks/use-fisio'
import { toLocalDateString } from '@/lib/date'
import { diaDoPlano, itensDoCheckin, montarPassos, ultimasCargas } from '@/lib/fisio'
import { lerAndamento, novoAndamento, type Andamento } from '@/lib/fisio-andamento'
import type { Onde } from '@/lib/fisio-types'

export default function ExecutarFisioPage() {
  return (
    <Suspense fallback={<Carregando />}>
      <ExecutarFisio />
    </Suspense>
  )
}

function ExecutarFisio() {
  const onde: Onde = useSearchParams().get('onde') === 'academia' ? 'academia' : 'casa'
  const { planos, sessoes, checkins, carregado, error } = useFisio()
  // Montada uma vez só: salvar a sessão recarrega os dados e não pode trocar os exercícios no meio.
  // undefined = ainda não montou; null = hoje não há nada a fazer
  const [andamento, setAndamento] = useState<Andamento | null | undefined>(undefined)

  useEffect(() => {
    if (andamento !== undefined) return
    const salvo = lerAndamento()
    if (salvo) {
      setAndamento(salvo)
      return
    }
    if (!carregado) return
    const dados = { sessoes, checkins, hoje: toLocalDateString() }
    const passos = montarPassos(planos.map((p) => diaDoPlano(p, onde, dados)))
    setAndamento(passos.length > 0 ? novoAndamento(passos, itensDoCheckin(planos), onde, ultimasCargas(sessoes)) : null)
  }, [andamento, carregado, planos, sessoes, checkins, onde])

  if (andamento) return <FisioRunner inicial={andamento} />
  if (andamento === undefined && !error) return <Carregando />
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-muted-foreground">
        {andamento === null ? 'Hoje não há exercícios de fisioterapia.' : 'Não foi possível carregar a sessão.'}
      </p>
      <Button asChild variant="outline">
        <Link href="/treinos/fisio">Voltar</Link>
      </Button>
    </div>
  )
}

function Carregando() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Spinner className="size-8" />
    </div>
  )
}
