'use client'

import { useState } from 'react'
import { ChevronDown, Sunrise } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Escolha, PainLegend, PainScale } from '@/components/fisio/pain-scale'
import { useFisio } from '@/hooks/use-fisio'
import { checkinFeito, itensDoCheckin } from '@/lib/fisio'
import { nomeCurto } from '@/lib/fisio-types'
import { cn } from '@/lib/utils'

const RIGIDEZ = [
  { valor: 0, texto: 'Não ficou' },
  { valor: 5, texto: 'Até 5 min' },
  { valor: 15, texto: '5 a 15 min' },
  { valor: 30, texto: '15 a 30 min' },
  { valor: 60, texto: 'Mais de 30 min' },
]

/** Pergunta da manhã. Some da tela inicial depois de respondida; na fisioterapia vira um resumo. */
export function CheckinCard({ hoje, sumirQuandoFeito = false }: { hoje: string; sumirQuandoFeito?: boolean }) {
  const { planos, checkins, salvarCheckin } = useFisio()
  const [aberto, setAberto] = useState(false)
  const [dores, setDores] = useState<Record<string, number>>({})
  const [rigidez, setRigidez] = useState<number | null>(null)
  const [salvando, setSalvando] = useState(false)

  if (planos.length === 0) return null
  const feito = checkinFeito(planos, checkins, hoje)
  if (feito && sumirQuandoFeito) return null

  const itens = itensDoCheckin(planos)
  const chave = (i: (typeof itens)[number]) => `${i.tendao}-${i.lado}`
  const deHoje = (i: (typeof itens)[number]) => checkins.find((c) => c.data === hoje && c.tendao === i.tendao && c.lado === i.lado)
  const temAquiles = planos.some((p) => p.tendao === 'aquiles')
  const completo = itens.every((i) => dores[chave(i)] != null) && (!temAquiles || rigidez != null)

  const alternar = () => {
    if (!aberto) {
      // Ao corrigir, parte do que já foi respondido
      setDores(Object.fromEntries(itens.flatMap((i) => (deHoje(i)?.dor != null ? [[chave(i), deHoje(i)!.dor!]] : []))))
      setRigidez(itens.map(deHoje).find((c) => c?.rigidez_min != null)?.rigidez_min ?? null)
    }
    setAberto(!aberto)
  }

  const salvar = async () => {
    setSalvando(true)
    try {
      await salvarCheckin(
        itens.map((i) => ({ tendao: i.tendao, lado: i.lado, dor: dores[chave(i)], rigidez_min: i.tendao === 'aquiles' ? rigidez : null })),
      )
      setAberto(false)
      toast.success('Anotado.')
    } catch (error) {
      console.error('Falha ao salvar o check-in', error)
      toast.error('Não foi possível salvar', { description: 'Verifique sua conexão e tente novamente.' })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card" aria-label="Como os tendões acordaram">
      <button type="button" onClick={alternar} aria-expanded={aberto} className="flex w-full items-center gap-3 p-4 text-left">
        <Sunrise className="size-6 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-card-foreground">{feito ? 'Manhã anotada' : 'Como os tendões acordaram hoje?'}</span>
          <span className="block text-sm text-muted-foreground first-letter:uppercase">
            {feito ? itens.map((i) => `${nomeCurto(i.tendao, i.lado)} ${deHoje(i)?.dor}`).join(' · ') : 'A dor da manhã define o treino do dia.'}
          </span>
        </span>
        <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', aberto && 'rotate-180')} aria-hidden="true" />
      </button>
      {aberto && (
        <div className="flex flex-col gap-5 border-t border-border p-4">
          <PainLegend />
          {itens.map((i) => (
            <PainScale key={chave(i)} label={nomeCurto(i.tendao, i.lado)} value={dores[chave(i)] ?? null} onChange={(v) => setDores((d) => ({ ...d, [chave(i)]: v }))} />
          ))}
          {temAquiles && (
            <>
              <Escolha label="Quanto tempo o Aquiles ficou duro ao levantar?" opcoes={RIGIDEZ} value={rigidez} onChange={setRigidez} />
              {rigidez === 60 && (
                <p className="text-sm text-muted-foreground">
                  Se passar de 30 minutos na maioria das manhãs, conte a um médico. Pode ter outra causa além do esforço.
                </p>
              )}
            </>
          )}
          <Button size="lg" className="h-12 rounded-xl text-base" disabled={!completo || salvando} onClick={salvar}>
            {salvando && <Spinner className="size-4" />}
            Salvar
          </Button>
        </div>
      )}
    </section>
  )
}
