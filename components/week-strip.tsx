'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, formatDayLabel, formatFullDate, parseLocalDate } from '@/lib/date'
import { cn } from '@/lib/utils'

const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

interface WeekStripProps {
  selected: string
  today: string
  onSelect: (date: string) => void
}

/** Título do dia e a semana dele (domingo a sábado). Dias futuros ficam desativados. */
export function WeekStrip({ selected, today, onSelect }: WeekStripProps) {
  const indice = parseLocalDate(selected).getDay()
  const domingo = addDays(selected, -indice)
  const dias = Array.from({ length: 7 }, (_, i) => addDays(domingo, i))
  const isToday = selected === today
  const semanaAtual = addDays(domingo, 7) > today

  const mudarSemana = (dias: number) => {
    const alvo = addDays(selected, dias)
    onSelect(alvo > today ? today : alvo)
  }

  const seta = 'toque flex size-11 items-center justify-center rounded-full text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-30'

  return (
    <header className="px-4 pt-5">
      <div className="mx-auto max-w-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{formatDayLabel(selected, today)}</h1>
            <p className="text-sm text-muted-foreground">{formatFullDate(selected)}</p>
          </div>
          <div className="-mr-2 flex items-center">
            {!isToday && (
              <button
                type="button"
                onClick={() => onSelect(today)}
                aria-label="Ir para hoje"
                className="toque mr-1 h-10 rounded-full bg-secondary px-3.5 text-sm font-medium text-secondary-foreground"
              >
                Hoje
              </button>
            )}
            <button type="button" className={seta} onClick={() => mudarSemana(-7)} aria-label="Semana anterior">
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" className={seta} onClick={() => mudarSemana(7)} disabled={semanaAtual} aria-label="Próxima semana">
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative mt-3 grid grid-cols-7" role="group" aria-label="Dias da semana">
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/7 px-0.5 transition-transform duration-200 ease-out"
            style={{ transform: `translateX(${indice * 100}%)` }}
          >
            <span className="block h-full rounded-2xl bg-primary" />
          </span>
          {dias.map((dia, i) => {
            const ativo = dia === selected
            return (
              <button
                key={dia}
                type="button"
                disabled={dia > today}
                onClick={() => onSelect(dia)}
                aria-label={formatFullDate(dia)}
                aria-current={ativo ? 'date' : undefined}
                className={cn(
                  'relative flex h-15 flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors duration-200 disabled:opacity-35',
                  ativo ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                <span className={cn('text-xs', !ativo && 'text-muted-foreground')}>{LETRAS[i]}</span>
                <span className="text-base font-semibold tabular-nums">{parseLocalDate(dia).getDate()}</span>
                {dia === today && (
                  <span className={cn('absolute bottom-1 size-1 rounded-full', ativo ? 'bg-primary-foreground' : 'bg-primary')} />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </header>
  )
}
