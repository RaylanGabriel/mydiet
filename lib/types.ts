export type MealType = 'cafe_manha' | 'almoco' | 'lanche_tarde' | 'cafe_tarde' | 'janta'

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  cafe_manha: 'Café da manhã',
  almoco: 'Almoço',
  lanche_tarde: 'Lanche da tarde',
  cafe_tarde: 'Café da tarde',
  janta: 'Janta',
}

export const MEAL_TYPE_ORDER: MealType[] = [
  'cafe_manha',
  'almoco',
  'lanche_tarde',
  'cafe_tarde',
  'janta',
]

export interface Profile {
  id: string
  nome: string | null
  foto_perfil_url: string | null
  meta_calorias_diarias: number
  meta_agua_ml: number
  /** ml adicionados a cada toque no contador de agua (padrao 250) */
  agua_por_copo_ml: number
  sexo: 'masculino' | 'feminino' | null
  idade: number | null
  altura_cm: number | null
  peso_kg: number | null
  nivel_atividade: 'sedentario' | 'leve' | 'moderado' | 'intenso' | 'muito_intenso' | null
  /** Objetivo principal (coluna legada; mantida em sincronia com `objetivos`) */
  objetivo: 'emagrecer' | 'manter' | 'ganhar_massa' | 'condicionamento' | null
  /** Todos os objetivos escolhidos. Pode não existir antes do script 006. */
  objetivos?: ('emagrecer' | 'manter' | 'ganhar_massa' | 'condicionamento')[] | null
  experiencia_treino: 'iniciante' | 'intermediario' | 'avancado' | null
  dias_treino_semana: number | null
  /** Quer que todos os treinos do plano sejam de corpo inteiro. Pode não existir antes do script 010. */
  prefere_fullbody?: boolean | null
  /** Minutos disponíveis por treino. Pode não existir antes do script 011. */
  tempo_treino_min?: number | null
  created_at: string
  updated_at: string
}

export interface CommonFood {
  id: string
  nome: string
  quantidade_padrao: string
  /** Quantidade a que os valores se referem. Ausente = 100 g ou 100 ml */
  base_quantidade?: string
  calorias: number
  proteina: number
  carboidratos: number
  gordura: number
  categoria: string
  source?: 'supabase' | 'openfoodfacts' | 'taco-tbca' | 'fatsecret' | 'ia'
  serving_size?: string | null
  /** Marca do produto (fontes externas) */
  marca?: string | null
  /** Porção caseira sugerida, ex.: "1 unidade média (50g)" */
  porcao?: string | null
}

export interface Meal {
  id: string
  user_id: string
  nome: string
  horario: string
  data: string
  tipo: MealType
  concluida: boolean
  ordem: number
  created_at: string
  updated_at: string
  meal_items?: MealItem[]
}

export interface MealItem {
  id: string
  meal_id: string
  user_id: string
  nome: string
  quantidade: string
  calorias: number
  proteina: number | null
  carboidratos: number | null
  gordura: number | null
  ordem: number
  created_at: string
  updated_at: string
  food_options?: FoodOption[]
}

export interface FoodOption {
  id: string
  meal_item_id: string
  user_id: string
  nome: string
  quantidade: string
  calorias: number
  proteina: number | null
  carboidratos: number | null
  gordura: number | null
  is_active: boolean
  created_at: string
}
