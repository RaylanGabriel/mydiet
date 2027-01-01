'use client'

import { useState } from 'react'
import { mutate as globalMutate } from 'swr'
import { ArrowLeft, ChevronRight, GlassWater, PencilLine, Search, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { useCommonFoods } from '@/hooks/use-common-foods'
import { BEBIDAS, BEBIDAS_COMUNS, COPO, semAcento, type Bebida } from '@/lib/bebidas'
import { valoresDe } from '@/lib/medido'
import { createClient } from '@/lib/supabase/client'
import type { CommonFood } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Categoria com que as bebidas pesquisadas ficam guardadas na base de alimentos */
const CATEGORIA = 'Bebidas'

const deAlimento = (food: CommonFood): Bebida => ({
  nome: food.nome,
  por100: {
    kcal: Number(food.calorias),
    p: Number(food.proteina),
    c: Number(food.carboidratos),
    g: Number(food.gordura),
  },
  medida: 'ml',
  porcoes: COPO,
})

interface DrinkPickerProps {
  onAdd: (bebida: Bebida, ml: number) => void
  /** Bebida fora da lista, para preencher as calorias à mão */
  onAddManual: (nome: string) => void
}

export function DrinkPicker({ onAdd, onAddManual }: DrinkPickerProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)} className="h-11 w-full rounded-xl">
        <GlassWater className="size-4" aria-hidden="true" />
        Adicionar bebida
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="flex h-[80dvh] flex-col gap-0 rounded-t-2xl p-0 outline-none"
          onOpenAutoFocus={(e) => {
            // Foco na folha, não na busca: no celular o teclado cobriria a lista
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).focus()
          }}
        >
          {/* Montado só enquanto aberto: cada abertura começa do zero */}
          {open && (
            <DrinkForm
              onAdd={(bebida, ml) => {
                onAdd(bebida, ml)
                setOpen(false)
              }}
              onAddManual={(nome) => {
                onAddManual(nome)
                setOpen(false)
              }}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

function DrinkForm({ onAdd, onAddManual }: DrinkPickerProps) {
  const { foods } = useCommonFoods()
  const [busca, setBusca] = useState('')
  const [todas, setTodas] = useState(false)
  const [escolhida, setEscolhida] = useState<Bebida | null>(null)
  const [ia, setIa] = useState<{ termo: string; bebidas: Bebida[]; erro?: string } | null>(null)
  const [pesquisando, setPesquisando] = useState(false)

  const digitado = busca.trim()
  const termo = semAcento(busca)

  const guardadas = foods
    .filter((f) => /^bebida/i.test(f.categoria ?? '') && !BEBIDAS.some((b) => semAcento(b.nome) === semAcento(f.nome)))
    .map(deAlimento)
  const palavras = termo.split(' ')
  const lista = termo
    ? [...BEBIDAS, ...guardadas].filter((b) => palavras.every((palavra) => semAcento(b.nome).includes(palavra)))
    : todas
      ? BEBIDAS
      : BEBIDAS.slice(0, BEBIDAS_COMUNS)
  const daIa = ia?.termo === termo ? ia : null

  const pesquisar = async () => {
    setPesquisando(true)
    try {
      const res = await fetch('/api/foods/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // "bebida" evita que "maracujá" volte como a fruta
        body: JSON.stringify({ q: `${digitado.slice(0, 70)} (bebida)` }),
      })
      const data = (await res.json()) as { foods?: CommonFood[]; error?: string }
      const bebidas = (data.foods ?? []).map(deAlimento)
      setIa({
        termo,
        bebidas,
        erro: !res.ok ? (data.error ?? 'Não foi possível pesquisar agora.') : bebidas.length === 0 ? 'A IA não reconheceu essa bebida.' : undefined,
      })
    } catch {
      setIa({ termo, bebidas: [], erro: 'Sem conexão. Tente de novo.' })
    } finally {
      setPesquisando(false)
    }
  }

  /** Guarda na base de alimentos: da próxima vez, aparece na busca sem a IA */
  const escolherDaIa = async (bebida: Bebida) => {
    setEscolhida(bebida)
    const nome = semAcento(bebida.nome)
    if (foods.some((f) => semAcento(f.nome) === nome)) return
    const { error } = await createClient().from('common_foods').insert({
      nome: bebida.nome,
      quantidade_padrao: '200ml',
      calorias: bebida.por100.kcal,
      proteina: bebida.por100.p,
      carboidratos: bebida.por100.c,
      gordura: bebida.por100.g,
      categoria: CATEGORIA,
    })
    if (!error) void globalMutate('common-foods')
  }

  if (escolhida) return <Porcao bebida={escolhida} onVoltar={() => setEscolhida(null)} onAdd={onAdd} />

  return (
    <>
      <SheetHeader className="px-4 pt-4 pb-3">
        <SheetTitle>Adicionar bebida</SheetTitle>
        <SheetDescription className="sr-only">Escolha na lista ou digite o nome da bebida.</SheetDescription>
        <div className="relative mt-2">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Digite o nome da bebida"
            aria-label="Nome da bebida"
            autoComplete="off"
            maxLength={70}
            className="h-11 pl-10"
          />
        </div>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto px-4 pb-6">
        <ul className="divide-y divide-border">
          {lista.map((bebida) => (
            <Linha key={bebida.nome} bebida={bebida} onClick={() => setEscolhida(bebida)} />
          ))}
        </ul>

        {!termo && !todas && (
          <Button type="button" variant="ghost" onClick={() => setTodas(true)} className="mt-2 h-11 w-full text-primary">
            Ver todas as {BEBIDAS.length} bebidas
          </Button>
        )}

        {digitado.length >= 2 && (
          <div className={cn(lista.length > 0 && 'mt-4 border-t border-border pt-4')}>
            <p className="text-sm text-muted-foreground">
              {lista.length > 0 ? 'Não é nenhuma dessas?' : `“${digitado}” não está na lista.`}
            </p>
            {daIa && daIa.bebidas.length > 0 ? (
              <>
                <ul className="divide-y divide-border">
                  {daIa.bebidas.map((bebida) => (
                    <Linha key={bebida.nome} bebida={bebida} onClick={() => void escolherDaIa(bebida)} />
                  ))}
                </ul>
                <p className="mt-1 text-xs text-muted-foreground">Estimativa da IA, confira se possível.</p>
              </>
            ) : (
              <Button type="button" variant="secondary" onClick={pesquisar} disabled={pesquisando} className="mt-3 h-11 w-full rounded-xl">
                {pesquisando ? <Spinner /> : <Sparkles className="size-4" aria-hidden="true" />}
                {pesquisando ? 'Pesquisando...' : 'Pesquisar calorias com IA'}
              </Button>
            )}
            {daIa?.erro && (
              <p role="alert" className="mt-2 text-sm text-muted-foreground">
                {daIa.erro}
              </p>
            )}
            <Button type="button" variant="ghost" onClick={() => onAddManual(digitado)} className="mt-2 h-11 w-full rounded-xl">
              <PencilLine className="size-4" aria-hidden="true" />
              Informar as calorias
            </Button>
          </div>
        )}
      </div>
    </>
  )
}

function Linha({ bebida, onClick }: { bebida: Bebida; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
        <span className="min-w-0 flex-1 font-medium">{bebida.nome}</span>
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{Math.round(bebida.por100.kcal)} kcal / 100 ml</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  )
}

function Porcao({ bebida, onVoltar, onAdd }: { bebida: Bebida; onVoltar: () => void; onAdd: DrinkPickerProps['onAdd'] }) {
  const [texto, setTexto] = useState(String(bebida.porcoes[0].ml))
  const ml = Number(texto.replace(',', '.'))
  const valido = ml > 0 && ml <= 5000
  const valores = valoresDe(bebida, valido ? ml : 0)

  return (
    <>
      <SheetHeader className="flex-row items-center gap-1 px-4 pt-4 pb-2">
        <button
          type="button"
          onClick={onVoltar}
          aria-label="Voltar para a lista"
          className="toque -ml-3 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </button>
        <div className="min-w-0 pr-8">
          <SheetTitle>{bebida.nome}</SheetTitle>
          <SheetDescription>Quanto você bebeu?</SheetDescription>
        </div>
      </SheetHeader>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Porções">
          {bebida.porcoes.map((porcao) => (
            <button
              key={porcao.label}
              type="button"
              aria-pressed={ml === porcao.ml}
              onClick={() => setTexto(String(porcao.ml))}
              className={cn(
                'toque h-11 rounded-full px-4 text-sm font-medium',
                ml === porcao.ml ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
              )}
            >
              {porcao.label}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm">
          <Input
            inputMode="decimal"
            value={texto}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setTexto(e.target.value)}
            aria-label="Quantidade em ml"
            className="h-11 w-24 text-center tabular-nums"
          />
          ml
        </label>

        <div>
          <p className="text-2xl font-bold tabular-nums">{valores.calorias} kcal</p>
          <p className="text-sm tabular-nums text-muted-foreground">
            P {Math.round(valores.proteina)} g · C {Math.round(valores.carboidratos)} g · G {Math.round(valores.gordura)} g
          </p>
        </div>
      </div>

      <div className="border-t border-border p-4 pb-safe">
        <Button type="button" size="lg" disabled={!valido} onClick={() => onAdd(bebida, ml)} className="mb-4 h-12 w-full rounded-xl text-base">
          Adicionar
        </Button>
      </div>
    </>
  )
}
