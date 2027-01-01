'use client'

import { useId, useRef, useState } from 'react'
import { ArrowLeftRight, Minus, Plus, Search, Trash2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { trocasEquivalentes } from '@/lib/meal-plan'
import { medidaCaseira, medidoDoPlano, passoDe, textoQuantidade, valoresDe, type Medido } from '@/lib/medido'
import { cn } from '@/lib/utils'

const MAXIMO = 5000

interface MeasuredItemCardProps {
  medido: Medido
  quantidade: number
  onChange: (medido: Medido, quantidade: number) => void
  onRemove: () => void
  /** Trocar por um alimento que não está entre as trocas sugeridas */
  onBuscarOutro: () => void
}

/** Item com valores conhecidos: ajusta as gramas com um toque e, se for do cardápio, troca por um equivalente. */
export function MeasuredItemCard({ medido, quantidade, onChange, onRemove, onBuscarOutro }: MeasuredItemCardProps) {
  const id = useId()
  const [trocando, setTrocando] = useState(false)
  const trocarRef = useRef<HTMLButtonElement>(null)
  // Texto enquanto a pessoa digita; null = mostra a quantidade atual
  const [texto, setTexto] = useState<string | null>(null)

  const valores = valoresDe(medido, quantidade)
  const caseira = medidaCaseira(medido, quantidade)
  const passo = passoDe(medido)
  const { foodId, refeicoes = [] } = medido
  const trocas = trocando && foodId ? trocasEquivalentes(foodId, quantidade, refeicoes) : []

  const mudar = (valor: number, ref = medido) => onChange(ref, Math.min(MAXIMO, valor))
  // Vai para o múltiplo seguinte: de 75 g, o + leva a 80 e o - a 70
  const andar = (valor: number) => {
    // No iPhone, tocar no botão não tira o foco do campo: o texto digitado ficaria por cima
    setTexto(null)
    mudar(valor)
  }
  const somar = () => andar((Math.floor(quantidade / passo) + 1) * passo)
  const subtrair = () => andar(Math.max(passo, (Math.ceil(quantidade / passo) - 1) * passo))

  return (
    <div className="rounded-2xl border border-border bg-card p-3.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="leading-snug font-medium">{medido.nome}</p>
          <p className="text-xs tabular-nums text-muted-foreground">
            {valores.calorias} kcal · {Math.round(valores.proteina)} g prot.
            {caseira && ` · ${caseira}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remover ${medido.nome}`}
          className="toque -mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center rounded-full bg-muted">
          <button
            type="button"
            onClick={subtrair}
            disabled={quantidade <= passo}
            aria-label={`Diminuir ${medido.nome}`}
            className="toque flex size-11 items-center justify-center rounded-full disabled:opacity-40"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <label className="flex items-center gap-1 text-sm font-semibold">
            <span className="sr-only">Quantidade de {medido.nome}</span>
            <Input
              inputMode="decimal"
              value={texto ?? String(quantidade).replace('.', ',')}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                setTexto(e.target.value)
                const n = Number(e.target.value.replace(',', '.'))
                if (n > 0) mudar(n)
              }}
              onBlur={() => setTexto(null)}
              onKeyDown={(e) => {
                // Enter só confirma a quantidade; sem isto, enviaria a refeição
                if (e.key !== 'Enter') return
                e.preventDefault()
                e.currentTarget.blur()
              }}
              className="h-9 w-16 rounded-lg bg-background px-1 text-center tabular-nums"
            />
            {medido.medida}
          </label>
          <button
            type="button"
            onClick={somar}
            disabled={quantidade >= MAXIMO}
            aria-label={`Aumentar ${medido.nome}`}
            className="toque flex size-11 items-center justify-center rounded-full disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>

        {foodId && (
          <button
            ref={trocarRef}
            type="button"
            onClick={() => setTrocando(!trocando)}
            aria-expanded={trocando}
            aria-controls={`${id}-trocas`}
            className={cn(
              'toque flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium',
              trocando ? 'bg-primary text-primary-foreground' : 'text-primary hover:bg-muted',
            )}
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            Trocar
          </button>
        )}
      </div>

      {foodId && (
        <div id={`${id}-trocas`} className="sanfona" data-aberta={trocando} inert={!trocando}>
          <div className="min-h-0 overflow-hidden">
            <ul className="mt-3 divide-y divide-border border-t border-border">
              {trocas.map((troca) => {
                const novo = medidoDoPlano(troca.foodId, refeicoes)
                return (
                  <li key={troca.foodId}>
                    <button
                      type="button"
                      onClick={() => {
                        setTexto(null)
                        mudar(troca.gramas, novo)
                        setTrocando(false)
                        trocarRef.current?.focus({ preventScroll: true })
                      }}
                      className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm"
                    >
                      <span className="min-w-0">{novo.nome}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{textoQuantidade(novo, troca.gramas)}</span>
                    </button>
                  </li>
                )
              })}
              <li>
                <button
                  type="button"
                  onClick={onBuscarOutro}
                  className="flex min-h-11 w-full items-center gap-2 py-2 text-left text-sm font-medium text-primary"
                >
                  <Search className="size-4" aria-hidden="true" />
                  Buscar outro alimento
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
