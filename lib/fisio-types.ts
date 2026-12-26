export type Tendao = 'patelar' | 'aquiles'
export type LocalDor = 'meio' | 'insercao'
export type Perna = 'esquerdo' | 'direito'
export type Lado = Perna | 'ambos'
export type Onde = 'casa' | 'academia'
export type TipoDia = 'isometria' | 'forca' | 'impulsao' | 'esporte'

/** Linha de `fisio_planos` */
export interface FisioPlano {
  id: string
  tendao: Tendao
  local_dor: LocalDor | null
  lado: Lado
  fase: number
  fase_iniciada_em: string
  forca_iniciada_em: string | null
}

export interface ItemFeito {
  exercicio: string
  nome: string
  tendao: Tendao
  tipo: TipoDia
  series: number
  carga_kg: number | null
}

export interface DorSessao {
  tendao: Tendao
  lado: Perna
  durante: number
  /** 1 hora depois */
  depois?: number | null
}

/** Linha de `fisio_sessoes` */
export interface FisioSessao {
  id: string
  data: string
  onde: Onde
  iniciado_em: string
  finalizado_em: string
  itens: ItemFeito[]
  dores: DorSessao[]
  observacao: string | null
}

/** Linha de `fisio_checkins` */
export interface FisioCheckin {
  data: string
  tendao: Tendao
  lado: Perna
  dor: number | null
  rigidez_min: number | null
  /** Dor em um agachamento com uma perna só (patelar) */
  teste: number | null
}

export const NOME_TENDAO: Record<Tendao, string> = { patelar: 'Tendão patelar', aquiles: 'Tendão de Aquiles' }

export const pernasDe = (lado: Lado): Perna[] => (lado === 'ambos' ? ['direito', 'esquerdo'] : [lado])

/** "Aquiles esquerdo", "Joelho direito" */
export const nomeCurto = (tendao: Tendao, lado: Perna) => `${tendao === 'patelar' ? 'Joelho' : 'Aquiles'} ${lado}`
