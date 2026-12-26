'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { PainScale } from '@/components/fisio/pain-scale'
import { useFisio } from '@/hooks/use-fisio'
import { nomeCurto, type FisioSessao } from '@/lib/fisio-types'

const UMA_HORA = 60 * 60 * 1000

/** Dor 1 hora depois: aparece quando o tempo passa e some depois de respondida */
export function AfterCard({ sessoes, hoje }: { sessoes: FisioSessao[]; hoje: string }) {
  const { salvarDores } = useFisio()
  const [agora, setAgora] = useState(() => Date.now())
  const [notas, setNotas] = useState<Record<number, number>>({})
  const [salvando, setSalvando] = useState(false)
  useEffect(() => {
    const interval = setInterval(() => setAgora(Date.now()), 60_000)
    return () => clearInterval(interval)
  }, [])

  // A lista vem da mais nova para a mais antiga
  const ultima = sessoes[0]
  const pendente =
    ultima?.data === hoje &&
    ultima.dores.some((d) => d.depois == null) &&
    agora - new Date(ultima.finalizado_em).getTime() >= UMA_HORA
  if (!pendente) return null

  const salvar = async () => {
    setSalvando(true)
    try {
      await salvarDores(
        ultima.id,
        ultima.dores.map((d, i) => ({ ...d, depois: notas[i] })),
      )
      setNotas({})
      toast.success('Anotado.')
    } catch (error) {
      console.error('Falha ao salvar a dor de 1 hora depois', error)
      toast.error('Não foi possível salvar', { description: 'Verifique sua conexão e tente novamente.' })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4" aria-labelledby="depois-title">
      <h2 id="depois-title" className="font-semibold text-pretty text-card-foreground">
        Já passou 1 hora do exercício. Quanto dói agora?
      </h2>
      {ultima.dores.map((d, i) => (
        <PainScale
          key={`${d.tendao}-${d.lado}`}
          label={nomeCurto(d.tendao, d.lado)}
          value={notas[i] ?? null}
          onChange={(v) => setNotas((n) => ({ ...n, [i]: v }))}
        />
      ))}
      <Button className="h-11 rounded-xl" disabled={salvando || ultima.dores.some((_, i) => notas[i] == null)} onClick={salvar}>
        Salvar
      </Button>
    </section>
  )
}
