'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Escolha } from '@/components/fisio/pain-scale'
import { useFisio, type EscolhaPlano } from '@/hooks/use-fisio'
import type { FisioPlano, Lado, LocalDor } from '@/lib/fisio-types'

const LADOS: { valor: Lado; texto: string }[] = [
  { valor: 'direito', texto: 'Direita' },
  { valor: 'esquerdo', texto: 'Esquerda' },
  { valor: 'ambos', texto: 'As duas' },
]

const LOCAIS: { valor: LocalDor; texto: string; detalhe: string }[] = [
  { valor: 'meio', texto: 'No meio do tendão', detalhe: 'Na parte macia, acima do osso do calcanhar.' },
  { valor: 'insercao', texto: 'No osso do calcanhar', detalhe: 'Onde o tendão prende. Os exercícios ficam no chão plano.' },
]

export function SetupSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { planos } = useFisio()
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="flex max-h-[90dvh] flex-col gap-0 rounded-t-2xl p-0">
        <SheetHeader className="border-b border-border px-4 py-4">
          <SheetTitle>Quais tendões vamos tratar?</SheetTitle>
          <SheetDescription>O app monta a sessão, mas não faz diagnóstico.</SheetDescription>
        </SheetHeader>
        {open && <SetupForm planos={planos} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  )
}

function SetupForm({ planos, onDone }: { planos: FisioPlano[]; onDone: () => void }) {
  const { salvarPlanos } = useFisio()
  const patelar = planos.find((p) => p.tendao === 'patelar')
  const aquiles = planos.find((p) => p.tendao === 'aquiles')
  const [temPatelar, setTemPatelar] = useState(!!patelar)
  const [ladoPatelar, setLadoPatelar] = useState<Lado | null>(patelar?.lado ?? null)
  const [temAquiles, setTemAquiles] = useState(!!aquiles)
  const [ladoAquiles, setLadoAquiles] = useState<Lado | null>(aquiles?.lado ?? null)
  const [local, setLocal] = useState<LocalDor | null>(aquiles?.local_dor ?? null)
  const [salvando, setSalvando] = useState(false)

  const completo = (temPatelar || temAquiles) && (!temPatelar || ladoPatelar) && (!temAquiles || (ladoAquiles && local))
  const recomeca = temAquiles && aquiles && local !== aquiles.local_dor && aquiles.fase > 1

  const salvar = async () => {
    const escolhas: EscolhaPlano[] = []
    if (temPatelar && ladoPatelar) escolhas.push({ tendao: 'patelar', local_dor: null, lado: ladoPatelar })
    if (temAquiles && ladoAquiles && local) escolhas.push({ tendao: 'aquiles', local_dor: local, lado: ladoAquiles })
    setSalvando(true)
    try {
      await salvarPlanos(escolhas)
      onDone()
    } catch (error) {
      console.error('Falha ao salvar o plano de fisioterapia', error)
      toast.error('Não foi possível salvar', { description: error instanceof Error && error.name === 'MissingMigration' ? error.message : 'Verifique sua conexão e tente novamente.' })
      setSalvando(false)
    }
  }

  return (
    <>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
        <Tendao titulo="Tendão patelar" descricao="Dor na frente do joelho, logo abaixo da patela." ligado={temPatelar} onLigar={setTemPatelar}>
          <Escolha label="Qual perna?" opcoes={LADOS} value={ladoPatelar} onChange={setLadoPatelar} />
        </Tendao>
        <Tendao titulo="Tendão de Aquiles" descricao="Dor atrás do tornozelo." ligado={temAquiles} onLigar={setTemAquiles}>
          <Escolha label="Onde dói?" opcoes={LOCAIS} value={local} onChange={setLocal} />
          <Escolha label="Qual perna?" opcoes={LADOS} value={ladoAquiles} onChange={setLadoAquiles} />
          {recomeca && <p className="text-sm text-muted-foreground">Mudar o local da dor troca os exercícios e recomeça da primeira fase.</p>}
        </Tendao>
        {((patelar && !temPatelar) || (aquiles && !temAquiles)) && (
          <p className="text-sm text-muted-foreground">Desligar um tendão apaga a fase dele. As sessões já feitas ficam no histórico.</p>
        )}
      </div>
      <div className="border-t border-border p-4 pb-safe">
        <Button size="lg" className="mb-4 h-12 w-full rounded-xl text-base" disabled={!completo || salvando} onClick={salvar}>
          {salvando && <Spinner className="size-4" />}
          {planos.length > 0 ? 'Salvar' : 'Montar meu plano'}
        </Button>
      </div>
    </>
  )
}

function Tendao({
  titulo,
  descricao,
  ligado,
  onLigar,
  children,
}: {
  titulo: string
  descricao: string
  ligado: boolean
  onLigar: (ligado: boolean) => void
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-border bg-card">
      <label className="flex cursor-pointer items-center gap-3 p-4">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-card-foreground">{titulo}</span>
          <span className="block text-sm text-muted-foreground">{descricao}</span>
        </span>
        <Switch checked={ligado} onCheckedChange={onLigar} aria-label={titulo} />
      </label>
      {ligado && <div className="flex flex-col gap-4 border-t border-border p-4">{children}</div>}
    </section>
  )
}
