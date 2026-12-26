'use client'

import { useState } from 'react'
import { Check, Circle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Escolha, PainScale } from '@/components/fisio/pain-scale'
import { useFisio } from '@/hooks/use-fisio'
import { faseAoRecuar, type Avaliacao } from '@/lib/fisio'
import { faseAtual, fasesDe } from '@/lib/fisio-catalogo'
import { NOME_TENDAO, pernasDe, type FisioPlano, type Perna } from '@/lib/fisio-types'
import { cn } from '@/lib/utils'

const falhou = (error: unknown) => {
  console.error('Falha ao salvar na fisioterapia', error)
  toast.error('Não foi possível salvar', { description: 'Verifique sua conexão e tente novamente.' })
}

export function PhaseCard({ plano, avaliacao }: { plano: FisioPlano; avaliacao: Avaliacao }) {
  const { mudarFase } = useFisio()
  const [escolhendo, setEscolhendo] = useState(false)
  const [destino, setDestino] = useState(plano.fase)
  const [salvando, setSalvando] = useState(false)
  const fases = fasesDe(plano)
  const fase = faseAtual(plano)
  const nomeDa = (numero: number) => fases[numero - 1].nome.toLowerCase()

  const ir = async (numero: number) => {
    setSalvando(true)
    try {
      await mudarFase(plano, numero)
      toast.success(`Agora: ${nomeDa(numero)}`)
    } catch (error) {
      falhou(error)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4" aria-label={`Fase: ${NOME_TENDAO[plano.tendao]}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-card-foreground">{NOME_TENDAO[plano.tendao]}</h3>
        <p className="shrink-0 text-sm text-muted-foreground">
          Fase {fase.numero} de {fases.length}
        </p>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {fases.map((f) => (
          <span key={f.numero} className={cn('h-1.5 flex-1 rounded-full', f.numero <= fase.numero ? 'bg-primary' : 'bg-muted')} />
        ))}
      </div>
      <p className="mt-3 font-medium text-card-foreground">{fase.nome}</p>
      <p className="text-sm text-pretty text-muted-foreground">{fase.objetivo}</p>

      <p className="mt-3 text-sm text-pretty text-foreground">{avaliacao.motivo}</p>
      {avaliacao.criterios.length > 0 && (
        <ul className="mt-2 space-y-2">
          {avaliacao.criterios.map((c) => (
            <li key={c.texto} className="flex gap-2 text-sm">
              {c.ok ? (
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-label="Cumprido" />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Falta" />
              )}
              <span className="text-foreground">
                {c.texto} <span className="text-muted-foreground">({c.detalhe})</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {avaliacao.pedirTeste && <Teste plano={plano} />}

      <div className="mt-4 flex flex-col gap-2">
        {avaliacao.acao === 'avancar' && (
          <Button className="h-11 rounded-xl" disabled={salvando} onClick={() => ir(plano.fase + 1)}>
            Ir para {nomeDa(plano.fase + 1)}
          </Button>
        )}
        {avaliacao.acao === 'recuar' && (
          <Button className="h-11 rounded-xl" disabled={salvando} onClick={() => ir(faseAoRecuar(plano.fase))}>
            Voltar para {nomeDa(faseAoRecuar(plano.fase))}
          </Button>
        )}
        <button
          type="button"
          className="min-h-9 self-start text-sm font-medium text-muted-foreground underline underline-offset-2"
          onClick={() => {
            setDestino(plano.fase)
            setEscolhendo(true)
          }}
        >
          Escolher outra fase
        </button>
      </div>

      <AlertDialog open={escolhendo} onOpenChange={setEscolhendo}>
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Escolher outra fase</AlertDialogTitle>
            <AlertDialogDescription>
              Use se um profissional indicou ou para voltar por causa da dor. O tempo na fase recomeça.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Escolha
            label={NOME_TENDAO[plano.tendao]}
            opcoes={fases.map((f) => ({ valor: f.numero, texto: `${f.numero}. ${f.nome}`, detalhe: f.objetivo }))}
            value={destino}
            onChange={setDestino}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={destino === plano.fase} onClick={() => ir(destino)}>
              Mudar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

/** Um agachamento com uma perna só: o critério do estudo para sair da fase */
function Teste({ plano }: { plano: FisioPlano }) {
  const { salvarCheckin } = useFisio()
  const [notas, setNotas] = useState<Partial<Record<Perna, number>>>({})
  const [salvando, setSalvando] = useState(false)
  const pernas = pernasDe(plano.lado)

  const salvar = async () => {
    setSalvando(true)
    try {
      await salvarCheckin(pernas.map((lado) => ({ tendao: plano.tendao, lado, teste: notas[lado] })))
    } catch (error) {
      falhou(error)
      setSalvando(false)
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-4 rounded-xl bg-muted p-3">
      <p className="text-sm text-foreground">
        <span className="font-semibold">Falta o teste.</span> Apoie a mão na parede, faça um agachamento lento com uma perna
        só e marque a dor.
      </p>
      {pernas.map((lado) => (
        <PainScale
          key={lado}
          label={`Perna ${lado === 'direito' ? 'direita' : 'esquerda'}`}
          value={notas[lado] ?? null}
          onChange={(v) => setNotas((n) => ({ ...n, [lado]: v }))}
        />
      ))}
      <Button className="h-11 rounded-xl" disabled={salvando || pernas.some((l) => notas[l] == null)} onClick={salvar}>
        Salvar teste
      </Button>
    </div>
  )
}
