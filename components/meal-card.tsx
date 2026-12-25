'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import type { Meal, MealItem } from '@/lib/types'
import { MealItemRow } from '@/components/meal-item-row'

interface MealCardProps {
  meal: Meal & { items: (MealItem & { options?: { id: string; nome: string; quantidade: string; calorias: number; is_active: boolean }[] })[] }
  onToggleComplete: (mealId: string, completed: boolean) => void
  onSelectOption: (itemId: string, optionId: string) => void
  onDelete: (mealId: string) => Promise<void>
}

export function MealCard({ meal, onToggleComplete, onSelectOption, onDelete }: MealCardProps) {
  const [expanded, setExpanded] = useState(false)
  const conteudoId = useId()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const totalCalories = Math.round(meal.items.reduce((acc, item) => acc + item.calorias, 0))
  const totalProteina = Math.round(meal.items.reduce((acc, item) => acc + Number(item.proteina ?? 0), 0))

  const mealTypeLabels: Record<string, string> = {
    cafe_manha: 'Café da Manhã',
    almoco: 'Almoço',
    lanche_tarde: 'Lanche da Tarde',
    cafe_tarde: 'Café da Tarde',
    janta: 'Janta',
  }

  const formatTime = (time: string) => {
    return time.slice(0, 5)
  }

  const mealName = meal.nome || mealTypeLabels[meal.tipo] || 'Refeição'

  const handleDelete = async () => {
    if (deleting) return
    setDeleting(true)
    try {
      await onDelete(meal.id)
      setConfirmOpen(false)
      toast.success(`${mealName} excluída`, {
        description: `${meal.items.length} ${meal.items.length === 1 ? 'item removido' : 'itens removidos'} do dia.`,
      })
    } catch (error) {
      console.error('Error deleting meal:', error)
      toast.error('Não foi possível excluir a refeição', {
        description: 'Tente novamente em instantes.',
      })
      setDeleting(false)
    }
  }

  const alimentos = meal.items.map((item) => item.nome).join(', ')

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => onToggleComplete(meal.id, !meal.concluida)}
          aria-pressed={!!meal.concluida}
          aria-label={`${mealName}: concluída`}
          className="toque group flex w-14 shrink-0 items-center justify-center self-stretch pl-1"
        >
          <span
            className={cn(
              'flex size-7 items-center justify-center rounded-full border-2 transition-colors duration-200',
              meal.concluida ? 'border-primary bg-primary' : 'border-muted-foreground/40',
            )}
          >
            <Check
              strokeWidth={3}
              aria-hidden="true"
              className={cn(
                'size-4 text-primary-foreground transition-[opacity,scale] duration-200 ease-out',
                meal.concluida ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
              )}
            />
          </span>
        </button>

        <h3 className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-controls={conteudoId}
            className="flex w-full items-center gap-3 py-3.5 pr-4 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className={cn('truncate font-semibold', meal.concluida ? 'text-muted-foreground' : 'text-foreground')}>
                  {mealName}
                </span>
                <span className="shrink-0 text-xs font-normal tabular-nums text-muted-foreground">{formatTime(meal.horario)}</span>
              </span>
              <span className="block truncate text-sm font-normal text-muted-foreground">{alimentos || 'Sem alimentos'}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-sm font-semibold tabular-nums text-foreground">{totalCalories} kcal</span>
              <span className="block text-xs font-normal tabular-nums text-muted-foreground">{totalProteina} g prot.</span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className={cn('size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out', expanded && 'rotate-180')}
            />
          </button>
        </h3>
      </div>

      <div id={conteudoId} className="sanfona" data-aberta={expanded} inert={!expanded}>
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-border px-4 pt-2 pb-4">
            {meal.items.map((item) => (
              <MealItemRow key={item.id} item={item} onSelectOption={onSelectOption} />
            ))}

            <div className="mt-3 flex gap-2">
            <Button asChild variant="outline" className="flex-1">
              <Link href={`/adicionar?editar=${meal.id}`}>
                <Pencil className="w-4 h-4 mr-2" />
                Editar
              </Link>
            </Button>
            
            <AlertDialog
              open={confirmOpen}
              onOpenChange={(open) => {
                if (!deleting) setConfirmOpen(open)
              }}
            >
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Excluir refeição">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir {mealName}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    A refeição e {meal.items.length === 1 ? 'seu item' : `seus ${meal.items.length} itens`} ({totalCalories} kcal) serão removidos. Essa ação não pode ser desfeita.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
                  <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
                    {deleting ? <Spinner className="mr-2" /> : <Trash2 className="w-4 h-4 mr-2" />}
                    {deleting ? 'Excluindo...' : 'Excluir'}
                  </Button>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
