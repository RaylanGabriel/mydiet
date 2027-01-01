'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { formatFullDate, toLocalDateString } from '@/lib/date'
import { cn } from '@/lib/utils'
import { useCardapio } from '@/hooks/use-cardapio'
import { fetchMeal, saveMeal, useMeals } from '@/hooks/use-meals'
import { useProfile } from '@/hooks/use-profile'
import { calculateNutritionPlan, getBodyData } from '@/lib/fitness-plan'
import { selectedPortion, type MealId, type PlannedMeal } from '@/lib/meal-plan'
import { medidoDoPlano, medidoSalvo, textoQuantidade, valoresDe, type Medido } from '@/lib/medido'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { FoodAutocomplete, foodFromSavedItem } from '@/components/food-autocomplete'
import { FoodPhotoScanner, type DetectedFood } from '@/components/food-photo-scanner'
import { DrinkPicker } from '@/components/drink-picker'
import { MeasuredItemCard } from '@/components/measured-item-card'
import { PlanSuggestionCard } from '@/components/plan-suggestion-card'
import { ArrowLeft, BookOpen, ChevronDown, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import type { CommonFood, MealType } from '@/lib/types'

const mealTypes: { value: MealType; label: string; defaultTime: string }[] = [
  { value: 'cafe_manha', label: 'Café da manhã', defaultTime: '09:00' },
  { value: 'almoco', label: 'Almoço', defaultTime: '12:00' },
  { value: 'lanche_tarde', label: 'Lanche da tarde', defaultTime: '15:00' },
  { value: 'cafe_tarde', label: 'Café da tarde', defaultTime: '18:00' },
  { value: 'janta', label: 'Janta', defaultTime: '21:00' },
]

/** Refeições do cardápio que cabem em cada tipo; a primeira é a principal */
const PLANO_POR_TIPO: Record<MealType, MealId[]> = {
  cafe_manha: ['cafe', 'lanche_manha'],
  almoco: ['almoco'],
  lanche_tarde: ['lanche_tarde'],
  cafe_tarde: ['lanche_tarde'],
  janta: ['jantar', 'ceia'],
}

interface MealItemInput {
  /** Chave local do formulário */
  id: string
  /** id em `meal_items`, quando o item já estava salvo */
  dbId?: string
  /** Base para recalcular os macros de um item salvo ao mudar a quantidade */
  initialFood?: CommonFood | null
  /** Alimento do cardápio ou bebida da lista: só a quantidade é ajustada */
  medido?: { ref: Medido; quantidade: number }
  /** Refeição do cardápio de onde o item veio */
  planoId?: MealId
  nome: string
  quantidade: string
  calorias: number
  proteina: number
  carboidratos: number
  gordura: number
}

const novoItemId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

const emptyItem = (): MealItemInput => ({
  id: novoItemId(),
  nome: '',
  quantidade: '100g',
  calorias: 0,
  proteina: 0,
  carboidratos: 0,
  gordura: 0,
})

const camposMedidos = (ref: Medido, quantidade: number) => ({
  medido: { ref, quantidade },
  nome: ref.nome,
  quantidade: textoQuantidade(ref, quantidade),
  ...valoresDe(ref, quantidade),
})

const preenchido = (item: MealItemInput) => item.nome.trim() !== ''

/** Refeição mais provável para a hora atual */
function tipoPelaHora(hora: number): MealType {
  if (hora < 11) return 'cafe_manha'
  if (hora < 15) return 'almoco'
  if (hora < 17) return 'lanche_tarde'
  if (hora < 19) return 'cafe_tarde'
  return 'janta'
}

const isDate = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v)

export default function AdicionarPage() {
  // useSearchParams precisa de Suspense no App Router
  return (
    <Suspense
      fallback={<FormSkeleton />}
    >
      <MealForm />
    </Suspense>
  )
}

function MealForm() {
  const router = useRouter()
  const params = useSearchParams()
  const editId = params.get('editar')
  const today = toLocalDateString()
  const dataParam = params.get('data')
  const [data, setData] = useState(isDate(dataParam) && dataParam <= today ? dataParam : today)

  const [loading, setLoading] = useState(false)
  const [loadingMeal, setLoadingMeal] = useState(!!editId)
  // Trava síncrona: impede envios duplicados por cliques rápidos antes do re-render
  const submittingRef = useRef(false)
  // Fixo enquanto o formulário está aberto: tentar de novo não duplica a refeição
  const [novoId] = useState(() => crypto.randomUUID())
  const [selectedType, setSelectedType] = useState<MealType>(mealTypes[0].value)
  const [horario, setHorario] = useState(mealTypes[0].defaultTime)
  /** A pessoa mudou o horário: a sugestão do plano não pode trocá-lo */
  const [horarioEditado, setHorarioEditado] = useState(false)
  // id fixo no primeiro: um id sorteado seria diferente no servidor e no navegador
  const [items, setItems] = useState<MealItemInput[]>([{ ...emptyItem(), id: 'primeiro' }])

  /** Itens com os campos de calorias e macros abertos para digitar */
  const [abertos, setAbertos] = useState<Record<string, boolean>>({})
  const abrirValores = (id: string, aberto: boolean) => setAbertos((prev) => ({ ...prev, [id]: aberto }))

  /** Nome diferente do tipo ("Lanche da manhã", "Ceia"); deixa de valer se o tipo mudar */
  const [nomeProprio, setNomeProprio] = useState<{ tipo: MealType; nome: string } | null>(null)
  const nomeRefeicao =
    nomeProprio?.tipo === selectedType ? nomeProprio.nome : mealTypes.find((t) => t.value === selectedType)!.label

  // ---- Sugestão do plano (só em refeição nova) ----
  const { profile, isLoading: profileLoading } = useProfile()
  const plano = useMemo(() => {
    const corpo = getBodyData(profile)
    return corpo ? calculateNutritionPlan(corpo) : null
  }, [profile])
  const cardapio = useCardapio(plano)
  const { meals: doDia, isLoading: diaLoading } = useMeals(data)
  const [planoEscolhido, setPlanoEscolhido] = useState<MealId | null>(null)

  const opcoesPlano = cardapio.meals.filter((meal) => PLANO_POR_TIPO[selectedType].includes(meal.id))
  const nomeNoDia = (meal: PlannedMeal) =>
    meal.id === PLANO_POR_TIPO[selectedType][0] ? mealTypes.find((t) => t.value === selectedType)!.label : meal.nome
  const registrada = (meal: PlannedMeal) =>
    doDia.some((m) => m.tipo === selectedType && m.nome.toLowerCase() === nomeNoDia(meal).toLowerCase())
  // Com o café já registrado, sugere o lanche da manhã
  const sugestao =
    opcoesPlano.find((meal) => meal.id === planoEscolhido) ?? opcoesPlano.find((meal) => !registrada(meal)) ?? opcoesPlano[0]
  const mostrarSugestao = !editId && !!sugestao && !items.some((item) => item.planoId === sugestao.id)

  // Refeição nova: já vem no tipo da hora. Em efeito porque o servidor está em outro fuso.
  useEffect(() => {
    if (editId) return
    const tipo = tipoPelaHora(new Date().getHours())
    setSelectedType(tipo)
    setHorario(mealTypes.find((t) => t.value === tipo)!.defaultTime)
  }, [editId])

  // Edição: carrega a refeição salva no formulário
  useEffect(() => {
    if (!editId) return
    let cancelled = false
    fetchMeal(editId)
      .then((meal) => {
        if (cancelled) return
        if (!meal) {
          toast.error('Refeição não encontrada')
          router.replace('/dashboard')
          return
        }
        setData(meal.data)
        setSelectedType(meal.tipo)
        setHorario(meal.horario.slice(0, 5))
        setNomeProprio({ tipo: meal.tipo, nome: meal.nome })
        setItems(
          meal.items.length > 0
            ? meal.items.map((item) => {
                const values = {
                  nome: item.nome,
                  quantidade: item.quantidade,
                  calorias: item.calorias,
                  proteina: Number(item.proteina ?? 0),
                  carboidratos: Number(item.carboidratos ?? 0),
                  gordura: Number(item.gordura ?? 0),
                }
                return {
                  id: item.id,
                  dbId: item.id,
                  initialFood: foodFromSavedItem(values),
                  medido: medidoSalvo(values, PLANO_POR_TIPO[meal.tipo]) ?? undefined,
                  ...values,
                }
              })
            : [emptyItem()],
        )
        setLoadingMeal(false)
      })
      .catch(() => {
        if (cancelled) return
        toast.error('Não foi possível abrir a refeição')
        router.replace('/dashboard')
      })
    return () => {
      cancelled = true
    }
  }, [editId, router])

  const handleTypeChange = (type: MealType) => {
    setSelectedType(type)
    const mealType = mealTypes.find((t) => t.value === type)
    if (mealType && !editId) {
      setHorario(mealType.defaultTime)
      setHorarioEditado(false)
    }
  }

  const addItem = () => setItems((prev) => [...prev, emptyItem()])

  const addItens = (novos: MealItemInput[]) => setItems((prev) => [...prev.filter(preenchido), ...novos])

  const addManual = (nome: string) => {
    const item = { ...emptyItem(), nome, quantidade: '200 ml' }
    addItens([item])
    abrirValores(item.id, true)
  }

  const itensDoPlano = (meal: PlannedMeal): MealItemInput[] =>
    meal.itens.flatMap((item) => {
      const porcao = selectedPortion(item, cardapio.sel)
      if (!porcao) return []
      return [{ id: novoItemId(), planoId: meal.id, ...camposMedidos(medidoDoPlano(porcao.foodId, [meal.id]), porcao.gramas) }]
    })

  /** Lanche da manhã e ceia não têm tipo próprio: guardam o nome e o horário do plano */
  const identidadeDoPlano = (meal: PlannedMeal) => {
    const tipo = mealTypes.find((t) => t.value === selectedType)!
    const horarioPadrao = meal.id === PLANO_POR_TIPO[selectedType][0] ? tipo.defaultTime : meal.horario
    return { nome: nomeNoDia(meal), horario: horarioEditado ? horario : horarioPadrao }
  }

  /** Itens da pessoa mais os do plano. Uma sugestão substitui a outra (quem mudou de café para almoço não comeu as duas) */
  const comPlano = (meal: PlannedMeal) => [
    ...items.filter((item) => preenchido(item) && !item.planoId),
    ...itensDoPlano(meal),
  ]

  const ajustarPlano = (meal: PlannedMeal) => {
    const { nome, horario: hora } = identidadeDoPlano(meal)
    setItems(comPlano(meal))
    setNomeProprio({ tipo: selectedType, nome })
    setHorario(hora)
  }

  const addDetectedItems = (detected: DetectedFood[]) => {
    const stamp = Date.now()
    const newItems = detected.map((d, i) => ({
      id: `${stamp}-${i}`,
      nome: d.nome,
      quantidade: d.quantidade,
      calorias: Math.round(d.calorias),
      proteina: d.proteina,
      carboidratos: d.carboidratos,
      gordura: d.gordura,
    }))
    addItens(newItems)
  }

  const removeItem = (id: string) => {
    const restantes = items.filter((item) => item.id !== id)
    setItems(restantes.length > 0 ? restantes : [emptyItem()])
    // Sem mais nada do plano, o nome e o horário dele ("Ceia", 21:30) também saem
    if (!editId && items.some((item) => item.planoId) && !restantes.some((item) => item.planoId)) {
      setNomeProprio(null)
      if (!horarioEditado) setHorario(mealTypes.find((t) => t.value === selectedType)!.defaultTime)
    }
  }

  const mudarMedido = (id: string, ref: Medido, quantidade: number) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...camposMedidos(ref, quantidade) } : item)))
  }

  /** Troca por um alimento fora do cardápio: o item vira um campo de busca vazio */
  const buscarOutro = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...emptyItem(), id, dbId: item.dbId, planoId: item.planoId } : item)),
    )
    requestAnimationFrame(() => document.getElementById(`nome-${id}`)?.focus())
  }

  // Forma funcional: o autocomplete dispara várias atualizações seguidas
  const updateItem = (id: string, field: keyof MealItemInput, value: string | number) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)))
  }

  const updateItemValues = (
    id: string,
    values: { calorias: number; proteina: number; carboidratos: number; gordura: number },
  ) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...values } : item)))
  }

  const totals = items.reduce(
    (acc, item) => ({
      calorias: acc.calorias + (item.calorias || 0),
      proteina: acc.proteina + (item.proteina || 0),
      carboidratos: acc.carboidratos + (item.carboidratos || 0),
      gordura: acc.gordura + (item.gordura || 0),
    }),
    { calorias: 0, proteina: 0, carboidratos: 0, gordura: 0 },
  )

  const salvar = async (
    lista: MealItemInput[],
    { nome, horario: hora, concluida }: { nome: string; horario: string; concluida?: boolean },
  ) => {
    if (submittingRef.current) return

    const preenchidos = lista.filter(preenchido)
    if (preenchidos.length === 0) {
      toast.error('Adicione pelo menos um alimento', { description: 'Busque pelo nome ou tire uma foto do prato.' })
      return
    }
    // Zero pode estar certo (água, chá), então só pergunta uma vez
    const semCalorias = preenchidos.filter((item) => !item.medido && !item.calorias && !abertos[item.id])
    if (semCalorias.length > 0) {
      setAbertos((prev) => ({ ...prev, ...Object.fromEntries(semCalorias.map((item) => [item.id, true])) }))
      toast(`${semCalorias[0].nome} está sem calorias`, {
        description: 'Informe o valor, ou salve de novo para registrar com 0 kcal.',
      })
      return
    }

    submittingRef.current = true
    setLoading(true)

    let success = false
    try {
      await saveMeal({
        id: editId ?? undefined,
        novoId,
        data,
        tipo: selectedType,
        nome,
        horario: hora,
        concluida,
        ordem: mealTypes.findIndex((t) => t.value === selectedType),
        items: preenchidos,
      })

      success = true
      toast.success(editId ? 'Refeição atualizada' : 'Refeição salva', {
        description: `${nome}, ${Math.round(preenchidos.reduce((soma, item) => soma + (item.calorias || 0), 0))} kcal.`,
      })
      router.push(data === today ? '/dashboard' : `/dashboard?data=${data}`)
    } catch (error) {
      console.error('Error saving meal:', error)
      if (error instanceof Error && error.message === 'Sessão expirada') {
        router.push('/auth/login')
        return
      }
      toast.error('Não foi possível salvar a refeição', {
        description: 'Tente novamente em instantes.',
      })
    } finally {
      // Em caso de sucesso, mantém o botão travado até a navegação concluir
      if (!success) {
        submittingRef.current = false
        setLoading(false)
      }
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void salvar(items, { nome: nomeRefeicao, horario })
  }

  const backHref = data === today ? '/dashboard' : `/dashboard?data=${data}`

  if (loadingMeal) {
    return (
      <FormSkeleton />
    )
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="px-4 pt-4">
        <div className="mx-auto flex max-w-lg items-center gap-1">
          <Link
            href={backHref}
            className="toque -ml-3 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted"
            aria-label="Voltar"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-bold tracking-tight">{editId ? 'Editar refeição' : 'Nova refeição'}</h1>
            {data !== today && <p className="text-xs text-muted-foreground">{formatFullDate(data)}</p>}
          </div>
          <Link
            href="/tabela"
            className="toque -mr-2 flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-primary hover:bg-muted"
          >
            <BookOpen className="size-4" aria-hidden="true" />
            Tabela
          </Link>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col">
        <main className="flex-1 px-4 pt-4 pb-6">
          <div className="mx-auto max-w-lg space-y-6">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de refeição">
              {mealTypes.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => handleTypeChange(type.value)}
                  aria-pressed={selectedType === type.value}
                  className={cn(
                    'toque h-10 rounded-full px-3.5 text-sm font-medium',
                    selectedType === type.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                  )}
                >
                  {type.label}
                </button>
              ))}
              <Input
                type="time"
                aria-label="Horário"
                value={horario}
                onChange={(e) => {
                  setHorario(e.target.value)
                  setHorarioEditado(true)
                }}
                className="h-10 w-28 rounded-full px-3.5"
                required
              />
            </div>

            {!editId && (profileLoading || diaLoading || !cardapio.loaded) ? (
              <Skeleton className="h-56 rounded-2xl" />
            ) : mostrarSugestao ? (
              <PlanSuggestionCard
                meal={sugestao}
                sel={cardapio.sel}
                opcoes={opcoesPlano}
                onEscolher={setPlanoEscolhido}
                jaRegistrada={registrada(sugestao) ? nomeNoDia(sugestao) : null}
                salvando={loading}
                onComi={() =>
                  void salvar(comPlano(sugestao), { ...identidadeDoPlano(sugestao), concluida: true })
                }
                onAjustar={() => ajustarPlano(sugestao)}
              />
            ) : !editId && profile && !plano ? (
              <p className="text-sm text-muted-foreground">
                <Link href="/plano" className="font-medium text-primary underline-offset-4 hover:underline">
                  Monte seu plano
                </Link>{' '}
                para registrar as refeições sugeridas com um toque.
              </p>
            ) : null}

            <section aria-labelledby="alimentos-title" className="space-y-2.5">
              <h2 id="alimentos-title" className="font-semibold">
                Alimentos
              </h2>
              {items.map((item, index) =>
                item.medido ? (
                  <MeasuredItemCard
                    key={item.id}
                    medido={item.medido.ref}
                    quantidade={item.medido.quantidade}
                    onChange={(ref, quantidade) => mudarMedido(item.id, ref, quantidade)}
                    onRemove={() => removeItem(item.id)}
                    onBuscarOutro={() => buscarOutro(item.id)}
                  />
                ) : (
                  <ItemCard
                    key={item.id}
                    item={item}
                    index={index}
                    aberto={!!abertos[item.id]}
                    onAbrir={(aberto) => abrirValores(item.id, aberto)}
                    onRemove={items.length > 1 ? () => removeItem(item.id) : undefined}
                    onField={(field, value) => updateItem(item.id, field, value)}
                    onValues={(values) => updateItemValues(item.id, values)}
                  />
                ),
              )}
              <Button type="button" variant="secondary" onClick={addItem} className="h-11 w-full rounded-xl">
                <Plus className="size-4" aria-hidden="true" />
                Mais um alimento
              </Button>
              <DrinkPicker
                onAdd={(bebida, ml) => addItens([{ id: novoItemId(), ...camposMedidos(bebida, ml) }])}
                onAddManual={addManual}
              />
            </section>

            <FoodPhotoScanner onAddItems={addDetectedItems} />
          </div>
        </main>

        {/* Total e salvar sempre à mão, acima da barra de navegação */}
        <div
          className="sticky z-30 border-t border-border bg-background px-4 py-3"
          style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="mx-auto flex max-w-lg items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-lg leading-tight font-bold tabular-nums">{Math.round(totals.calorias)} kcal</p>
              <p className="truncate text-xs tabular-nums text-muted-foreground">{macrosTexto(totals)}</p>
            </div>
            <Button type="submit" size="lg" className="h-12 rounded-xl px-6 text-base" disabled={loading}>
              {loading && <Spinner />}
              {loading ? 'Salvando...' : editId ? 'Salvar alterações' : 'Salvar refeição'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}

const macrosTexto = (m: { proteina: number; carboidratos: number; gordura: number }) =>
  `P ${Math.round(m.proteina)} g · C ${Math.round(m.carboidratos)} g · G ${Math.round(m.gordura)} g`

const CAMPOS = [
  { campo: 'calorias', label: 'Calorias' },
  { campo: 'proteina', label: 'Proteína (g)' },
  { campo: 'carboidratos', label: 'Carboidratos (g)' },
  { campo: 'gordura', label: 'Gordura (g)' },
] as const

interface ItemCardProps {
  item: MealItemInput
  index: number
  aberto: boolean
  onAbrir: (aberto: boolean) => void
  /** Ausente quando é o único item */
  onRemove?: () => void
  onField: (field: keyof MealItemInput, value: string | number) => void
  onValues: (values: { calorias: number; proteina: number; carboidratos: number; gordura: number }) => void
}

function ItemCard({ item, index, aberto, onAbrir, onRemove, onField, onValues }: ItemCardProps) {
  const campoId = (nome: string) => `${nome}-${item.id}`

  return (
    <div className="rounded-2xl border border-border bg-card p-3.5">
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <label htmlFor={campoId('nome')} className="sr-only">
            Nome do alimento {index + 1}
          </label>
          <FoodAutocomplete
            id={campoId('nome')}
            value={item.nome}
            quantidade={item.quantidade}
            initialFood={item.initialFood}
            onChange={(value) => onField('nome', value)}
            onQuantidadeChange={(value) => onField('quantidade', value)}
            onValuesChange={onValues}
            placeholder="Digite para buscar..."
          />
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="toque -mr-1.5 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label={`Remover item ${index + 1}`}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-3 flex items-end gap-4">
        <div className="w-36 shrink-0">
          <label htmlFor={campoId('quantidade')} className="mb-1 block text-xs text-muted-foreground">
            Quantidade
          </label>
          <Input
            id={campoId('quantidade')}
            placeholder="Ex: 100g ou 1,5 kg"
            value={item.quantidade}
            onChange={(e) => onField('quantidade', e.target.value)}
            className="h-11"
            required
          />
        </div>
        <button
          type="button"
          onClick={() => onAbrir(!aberto)}
          aria-expanded={aberto}
          aria-controls={campoId('valores')}
          className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-left"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold tabular-nums">{Math.round(item.calorias)} kcal</span>
            <span className="block truncate text-xs tabular-nums text-muted-foreground">{macrosTexto(item)}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn('size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out', aberto && 'rotate-180')}
          />
          <span className="sr-only">Ajustar valores</span>
        </button>
      </div>

      <div id={campoId('valores')} className="sanfona" data-aberta={aberto} inert={!aberto}>
        <div className="min-h-0 overflow-hidden">
          {/* -mx/px: o anel de foco não é cortado pelo overflow */}
          <div className="-mx-1 grid grid-cols-2 gap-3 px-1 pt-3 pb-1">
            {CAMPOS.map(({ campo, label }) => (
              <div key={campo}>
                <label htmlFor={campoId(campo)} className="mb-1 block text-xs text-muted-foreground">
                  {label}
                </label>
                <Input
                  id={campoId(campo)}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder="0"
                  value={item[campo] || ''}
                  onChange={(e) => onField(campo, parseFloat(e.target.value) || 0)}
                  className="h-11"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function FormSkeleton() {
  return (
    <div role="status" className="mx-auto w-full max-w-lg flex-1 space-y-6 px-4 pt-4">
      <span className="sr-only">Carregando...</span>
      <Skeleton className="h-11 w-48" />
      <Skeleton className="h-[88px]" />
      <Skeleton className="h-36 rounded-2xl" />
      <Skeleton className="h-11 rounded-xl" />
    </div>
  )
}
