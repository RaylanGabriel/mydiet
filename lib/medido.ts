/**
 * Alimento ou bebida com valores por 100 g/ml conhecidos: a pessoa só ajusta a
 * quantidade e as calorias e os macros acompanham.
 */
import { BEBIDAS } from './bebidas'
import { planFood, planFoodByName, type FoodId, type Macros, type MealId } from './meal-plan'
import { parseQuantity } from './quantity'

export interface Medido {
  nome: string
  /** Valores por 100 g ou 100 ml */
  por100: Macros
  medida: 'g' | 'ml'
  /** Contado por unidade (ovo, fatia): os botões de + e - andam de uma em uma */
  unidade?: { g: number; singular: string; plural: string }
  /** Porções prontas, ex.: 1 lata = 350 ml */
  porcoes?: { label: string; ml: number }[]
  /** Alimento do cardápio: permite oferecer trocas equivalentes */
  foodId?: FoodId
  /** Onde procurar as trocas primeiro */
  refeicoes?: MealId[]
}

const umaCasa = (n: number) => Math.round(n * 10) / 10

export function valoresDe({ por100 }: Medido, quantidade: number) {
  const f = quantidade / 100
  return {
    calorias: Math.round(por100.kcal * f),
    proteina: umaCasa(por100.p * f),
    carboidratos: umaCasa(por100.c * f),
    gordura: umaCasa(por100.g * f),
  }
}

/** "2 unidades", "1 lata"; null quando a quantidade não bate com uma medida caseira */
export function medidaCaseira({ unidade, porcoes }: Medido, quantidade: number): string | null {
  if (unidade) {
    const n = quantidade / unidade.g
    return Number.isInteger(n) && n > 0 ? `${n} ${n === 1 ? unidade.singular : unidade.plural}` : null
  }
  return porcoes?.find((p) => p.ml === quantidade)?.label ?? null
}

/** Texto gravado em `meal_items.quantidade`: "130 g", "2 unidades (100 g)", "1 lata (350 ml)" */
export function textoQuantidade(ref: Medido, quantidade: number): string {
  const medida = `${String(quantidade).replace('.', ',')} ${ref.medida}`
  const caseira = medidaCaseira(ref, quantidade)
  return caseira ? `${caseira} (${medida})` : medida
}

/** Quanto os botões de + e - mudam */
export function passoDe({ unidade, medida }: Medido): number {
  return unidade?.g ?? (medida === 'ml' ? 50 : 10)
}

export const medidoDoPlano = (foodId: FoodId, refeicoes: MealId[]): Medido => ({ ...planFood(foodId), foodId, refeicoes })

/**
 * Reconhece um item já salvo que veio do cardápio ou da lista de bebidas. Null
 * se os valores foram mudados à mão: recalcular pela tabela apagaria o ajuste.
 */
export function medidoSalvo(
  item: { nome: string; quantidade: string; calorias: number; proteina: number; carboidratos: number; gordura: number },
  refeicoes: MealId[],
): { ref: Medido; quantidade: number } | null {
  const quantidade = parseQuantity(item.quantidade).medida
  if (quantidade == null) return null
  const foodId = planFoodByName(item.nome)
  const bebida = BEBIDAS.find((b) => b.nome === item.nome)
  // O leite desnatado está nos dois: fica com as trocas do cardápio e as porções da bebida
  const ref: Medido | undefined = foodId ? { ...medidoDoPlano(foodId, refeicoes), porcoes: bebida?.porcoes } : bebida
  if (!ref) return null
  const esperado = valoresDe(ref, quantidade)
  const igual = (['calorias', 'proteina', 'carboidratos', 'gordura'] as const).every(
    (campo) => Math.abs(esperado[campo] - item[campo]) <= (campo === 'calorias' ? 1 : 0.15),
  )
  return igual ? { ref, quantidade } : null
}
