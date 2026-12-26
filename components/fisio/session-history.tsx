'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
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
import { useFisio } from '@/hooks/use-fisio'
import { formatDayLabel, formatShortDate } from '@/lib/date'
import { nomeCurto, type DorSessao, type FisioSessao, type ItemFeito } from '@/lib/fisio-types'

const VISIVEIS = 4

function descreverItem(i: ItemFeito) {
  const series = `${i.series} ${i.series === 1 ? 'série' : 'séries'}`
  return `${i.nome} (${series}${i.carga_kg ? `, ${String(i.carga_kg).replace('.', ',')} kg` : ''})`
}

const descreverDor = (d: DorSessao) =>
  `${nomeCurto(d.tendao, d.lado)} ${d.durante}${d.depois != null ? ` (${d.depois} após 1 h)` : ''}`

export function SessionHistory({ sessoes, hoje }: { sessoes: FisioSessao[]; hoje: string }) {
  const { excluirSessao } = useFisio()
  const [todas, setTodas] = useState(false)
  const [excluir, setExcluir] = useState<FisioSessao | null>(null)
  if (sessoes.length === 0) return null

  return (
    <section aria-labelledby="historico-title">
      <h2 id="historico-title" className="mb-3 font-semibold text-foreground">
        Últimas sessões
      </h2>
      <ul className="flex flex-col gap-2.5">
        {(todas ? sessoes : sessoes.slice(0, VISIVEIS)).map((s) => (
          <li key={s.id} className="flex items-start gap-2 rounded-2xl border border-border bg-card p-4">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-card-foreground">
                {formatDayLabel(s.data, hoje)}, {formatShortDate(s.data, hoje)}
              </p>
              <p className="text-muted-foreground">
                {s.itens.length > 0 ? s.itens.map(descreverItem).join(', ') : 'Interrompida pela dor'}
              </p>
              <p className="mt-1 text-card-foreground">Dor: {s.dores.map(descreverDor).join(', ')}</p>
              {s.observacao && <p className="mt-1 text-muted-foreground">{s.observacao}</p>}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="-mt-2 -mr-2 size-11 text-muted-foreground"
              onClick={() => setExcluir(s)}
              aria-label={`Excluir sessão de ${formatShortDate(s.data, hoje)}`}
            >
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
      {sessoes.length > VISIVEIS && (
        <Button variant="ghost" className="mt-2 h-11 w-full" onClick={() => setTodas(!todas)}>
          {todas ? 'Mostrar menos' : `Ver todas (${sessoes.length})`}
        </Button>
      )}

      <AlertDialog open={!!excluir} onOpenChange={(open) => !open && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir esta sessão?</AlertDialogTitle>
            <AlertDialogDescription>
              As notas de dor dela também saem e deixam de contar para mudar de fase.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (!excluir) return
                excluirSessao(excluir.id).catch((error) => {
                  console.error('Falha ao excluir a sessão de fisioterapia', error)
                  toast.error('Não foi possível excluir', { description: 'Verifique sua conexão e tente novamente.' })
                })
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
