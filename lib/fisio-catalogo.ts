import type { FisioPlano, Onde, Tendao, TipoDia } from '@/lib/fisio-types'

/**
 * Exercícios e fases da fisioterapia. As doses vêm dos protocolos em FONTES;
 * onde houve adaptação, o comentário diz. Não mude números sem uma fonte.
 */
export const FONTES = {
  breda: { nome: 'Ensaio de Breda, 2021', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8070614/' },
  bath: { nome: 'NHS Bath', url: 'https://www.ruh.nhs.uk/patients/services/physiotherapy/documents/Patellar_Tendinopathy.pdf' },
  leeds: {
    nome: 'NHS Leeds',
    url: 'https://leedscommunityhealthcare.nhs.uk/our-services-a-z/musculoskeletal-msk/knee-problems/known-diagnosed-knee-problems/patella-tendonopathy',
  },
  newcastle: {
    nome: 'NHS Newcastle',
    url: 'https://www.newcastle-hospitals.nhs.uk/services/newcastle-occupational-health-service/information-for-staff/physiotherapy/self-help-leaflets/achilles-tendinopathy/',
  },
  beyer: { nome: 'Ensaio de Beyer, 2015', url: 'https://pubmed.ncbi.nlm.nih.gov/26018970/' },
  silbernagel: { nome: 'Protocolo Silbernagel', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5504829/' },
  pringels: { nome: 'Ensaio de Pringels, 2025', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12171478/' },
} as const

export type Fonte = keyof typeof FONTES

/** Segundos de cada parte do movimento */
export interface Ritmo {
  sobe: number
  segura: number
  desce: number
}

export interface FisioExercicio {
  id: string
  nome: string
  tendao: Tendao
  tipo: TipoDia
  passos: string[]
  /** Uma perna por vez, só do lado do plano. Falso = as duas juntas. */
  umaPerna: boolean
  series: number
  /** Exatamente um destes três: segurar, repetir ou (nenhum) atividade livre */
  segundos?: number
  repeticoes?: number
  ritmo?: Ritmo
  /** O movimento começa descendo (agachar, leg press) ou subindo (elevação de calcanhar) */
  comecaPor?: 'sobe' | 'desce'
  descanso: number
  /** Pergunta a carga usada */
  comCarga: boolean
  carga?: string
  busca: string
  fonte: Fonte
}

export interface Fase {
  numero: number
  nome: string
  objetivo: string
  /** Dias mínimos antes de sugerir a próxima */
  diasMinimos: number
  /** Primeiro tipo com intervalo vencido é o do dia (1 = todo dia) */
  rodizio: { tipo: TipoDia; intervalo: number }[]
}

const LENTO: Ritmo = { sobe: 3, segura: 0, desce: 3 }
const LENTO_COM_PAUSA: Ritmo = { sobe: 3, segura: 2, desce: 3 }

// ---------------------------------------------------------------------------
// Fases
// ---------------------------------------------------------------------------

/** Manutenção: duas vezes por semana (Breda, 2021) */
const MANUTENCAO: Fase = {
  numero: 5,
  nome: 'Manutenção',
  objetivo: 'Manter a força para a dor não voltar.',
  diasMinimos: 0,
  rodizio: [{ tipo: 'forca', intervalo: 3 }],
}

const FASES_PATELAR: Fase[] = [
  {
    numero: 1,
    nome: 'Isometria',
    objetivo: 'Acalmar o tendão segurando a posição, sem mexer o joelho.',
    diasMinimos: 7,
    rodizio: [{ tipo: 'isometria', intervalo: 1 }],
  },
  {
    numero: 2,
    nome: 'Força lenta',
    objetivo: 'Fortalecer com movimento lento, subindo a carga aos poucos.',
    diasMinimos: 7,
    rodizio: [
      { tipo: 'forca', intervalo: 2 },
      { tipo: 'isometria', intervalo: 1 },
    ],
  },
  {
    numero: 3,
    nome: 'Saltos',
    objetivo: 'Devolver ao tendão a capacidade de absorver impacto.',
    diasMinimos: 7,
    rodizio: [
      { tipo: 'impulsao', intervalo: 3 },
      { tipo: 'forca', intervalo: 2 },
      { tipo: 'isometria', intervalo: 1 },
    ],
  },
  {
    numero: 4,
    nome: 'Volta ao esporte',
    objetivo: 'Retomar os movimentos do seu esporte aos poucos.',
    diasMinimos: 14,
    rodizio: [
      { tipo: 'esporte', intervalo: 2 },
      { tipo: 'isometria', intervalo: 1 },
    ],
  },
  MANUTENCAO,
]

/** Os dois tipos de Aquiles usam o mínimo de 2 semanas por fase do ensaio de Pringels, 2025 */
const FASES_AQUILES: Fase[] = [
  { ...FASES_PATELAR[0], objetivo: 'Acalmar o tendão com elevações lentas e segurando os calcanhares no alto.', diasMinimos: 14 },
  { ...FASES_PATELAR[1], objetivo: 'Fortalecer a panturrilha com movimento lento e carga crescente.', diasMinimos: 14 },
  { ...FASES_PATELAR[2], diasMinimos: 14 },
  FASES_PATELAR[3],
  MANUTENCAO,
]

/**
 * Meio do tendão: já começa com elevações leves em dias alternados (NHS Newcastle).
 * A fase de força dura mais porque o Silbernagel só libera saltos depois de algumas semanas.
 */
const FASES_AQUILES_MEIO: Fase[] = FASES_AQUILES.map((fase) =>
  fase.numero === 1
    ? {
        ...fase,
        nome: 'Começo leve',
        rodizio: [
          { tipo: 'forca', intervalo: 2 },
          { tipo: 'isometria', intervalo: 1 },
        ],
      }
    : fase.numero === 2
      ? { ...fase, diasMinimos: 21 }
      : fase,
)

type DadosPlano = Pick<FisioPlano, 'tendao' | 'local_dor'>

export function fasesDe(plano: DadosPlano): Fase[] {
  if (plano.tendao === 'patelar') return FASES_PATELAR
  return plano.local_dor === 'insercao' ? FASES_AQUILES : FASES_AQUILES_MEIO
}

export function faseAtual(plano: DadosPlano & { fase: number }): Fase {
  const fases = fasesDe(plano)
  return fases[Math.min(Math.max(plano.fase, 1), fases.length) - 1]
}

// ---------------------------------------------------------------------------
// Progressão da força: menos repetições e mais carga a cada semana
// ---------------------------------------------------------------------------

/** Beyer, 2015: semanas 1, 2–3, 4–5, 6–8 e 9–12 */
function doseCargaLenta(semana: number) {
  if (semana <= 1) return { series: 3, repeticoes: 15 }
  if (semana <= 3) return { series: 3, repeticoes: 12 }
  if (semana <= 5) return { series: 4, repeticoes: 10 }
  if (semana <= 8) return { series: 4, repeticoes: 8 }
  return { series: 4, repeticoes: 6 }
}

/** Breda e Pringels dão o início (4×15) e o fim (4×6). Os degraus do meio são adaptação. */
function doseQuatroSeries(semana: number) {
  const repeticoes = [15, 12, 10, 8, 6][Math.min(Math.max(semana, 1), 5) - 1]
  return { series: 4, repeticoes }
}

// ---------------------------------------------------------------------------
// Exercícios
// ---------------------------------------------------------------------------

interface Contexto {
  fase: number
  /** Semana dentro da fase atual (1 = primeira) */
  semanaFase: number
  /** Semana desde o início da fase de força */
  semanaForca: number
}

function patelar(tipo: TipoDia, onde: Onde, c: Contexto): FisioExercicio[] {
  const base = { tendao: 'patelar' as const, tipo }

  if (tipo === 'isometria') {
    return onde === 'academia'
      ? [
          {
            ...base,
            id: 'patelar-extensora-iso',
            nome: 'Extensora parada',
            passos: [
              'Sente na cadeira extensora e use só a perna do tendão dolorido.',
              'Suba até o joelho ficar dobrado a cerca de 60°, mais ou menos no meio do caminho.',
              'Segure sem mexer e respire normalmente.',
            ],
            umaPerna: true,
            series: 5,
            segundos: 45,
            descanso: 60,
            comCarga: true,
            carga: 'Cerca de 70% do máximo que essa perna aguenta. Os últimos segundos devem ser difíceis.',
            busca: 'cadeira extensora isometria tendão patelar',
            fonte: 'breda',
          },
        ]
      : [
          {
            ...base,
            id: 'patelar-parede',
            nome: 'Sentar na parede',
            passos: [
              'Encoste as costas na parede e leve os pés à frente.',
              'Desça até dobrar os joelhos a cerca de 70°, um pouco acima da posição de cadeira.',
              'Segure com o peso dividido entre os dois pés. Se doer acima de 3, desça menos.',
            ],
            umaPerna: false,
            series: 5,
            segundos: 45,
            descanso: 60,
            comCarga: false,
            busca: 'agachamento isométrico na parede wall sit',
            fonte: 'leeds',
          },
        ]
  }

  if (tipo === 'forca') {
    const dose = doseQuatroSeries(c.semanaForca)
    return onde === 'academia'
      ? [
          {
            ...base,
            ...dose,
            id: 'patelar-leg-press',
            nome: 'Leg press com uma perna',
            passos: [
              'Use só a perna do tendão dolorido, com o pé no meio da plataforma.',
              c.semanaForca <= 2
                ? 'Desça devagar só até dobrar o joelho a cerca de 60°.'
                : 'Desça devagar até no máximo 90°, se não doer acima de 3.',
              'Empurre de volta sem travar o joelho.',
            ],
            umaPerna: true,
            ritmo: LENTO,
            comecaPor: 'desce',
            descanso: 120,
            comCarga: true,
            carga: 'A última repetição deve ser difícil, mas com o movimento ainda controlado.',
            busca: 'leg press unilateral',
            fonte: 'breda',
          },
        ]
      : [
          {
            ...base,
            id: 'patelar-degrau',
            nome: 'Descer do degrau devagar',
            passos: [
              'Fique em cima de um degrau, apoiando a mão em uma parede ou corrimão.',
              'Com o peso na perna do tendão dolorido, leve o outro pé para trás e desça até encostar no chão.',
              'Volte empurrando com a perna de cima. O joelho acompanha a ponta do pé.',
            ],
            umaPerna: true,
            series: 4,
            repeticoes: 6,
            ritmo: LENTO,
            comecaPor: 'desce',
            descanso: 120,
            comCarga: true,
            carga: 'Comece sem peso. Quando ficar fácil, use uma mochila ou halteres.',
            busca: 'step down exercício joelho',
            fonte: 'bath',
          },
          {
            ...base,
            id: 'patelar-agachamento',
            nome: 'Agachamento sem peso',
            passos: [
              'Pés na largura dos ombros.',
              'Desça devagar, levando o quadril para trás, sem passar de 90°.',
              'Suba com o peso dividido entre as duas pernas.',
            ],
            umaPerna: false,
            series: 3,
            repeticoes: c.semanaForca <= 1 ? 10 : 15,
            ritmo: LENTO,
            comecaPor: 'desce',
            descanso: 60,
            comCarga: false,
            busca: 'agachamento livre sem peso',
            fonte: 'leeds',
          },
        ]
  }

  if (tipo === 'impulsao') {
    const umaPerna = c.semanaFase >= 3
    return [
      {
        ...base,
        id: umaPerna ? 'patelar-salto-uma' : 'patelar-salto-duas',
        nome: umaPerna ? 'Salto com uma perna' : 'Agachamento com salto',
        passos: umaPerna
          ? ['Salte e caia na mesma perna, sem buscar altura.', 'Amorteça dobrando o joelho, sem deixar cair para dentro.', 'Pare se a dor passar de 3.']
          : ['Agache pouco e salte com as duas pernas.', 'Caia macio, dobrando os joelhos.', 'Comece baixo e aumente a altura aos poucos.'],
        umaPerna,
        // De 3×10 com duas pernas até 6×10 com uma
        series: umaPerna ? Math.min(3 + (c.semanaFase - 3), 6) : 3,
        repeticoes: 10,
        descanso: 120,
        comCarga: false,
        busca: umaPerna ? 'salto unilateral aterrissagem' : 'agachamento com salto',
        fonte: 'breda',
      },
    ]
  }

  return [esporte('patelar', 'breda', 3)]
}

function aquiles(insercao: boolean, tipo: TipoDia, onde: Onde, c: Contexto): FisioExercicio[] {
  const base = { tendao: 'aquiles' as const, tipo }
  const semDescer =
    onde === 'academia' && tipo === 'forca' && c.fase > 1
      ? 'Pare a descida na altura da ponta do pé: o calcanhar não pode passar abaixo dela.'
      : 'Fique no chão plano: o calcanhar não pode descer abaixo da ponta do pé.'

  if (tipo === 'isometria') {
    // Inserção: 5×30 s até 5×60 s. Meio: a mesma sustentação de 45 s, dentro dos 30 a 60 s do NHS Newcastle.
    const segundos = !insercao ? 45 : c.fase > 1 ? 60 : c.semanaFase <= 1 ? 30 : 45
    return [
      {
        ...base,
        id: 'aquiles-segurar',
        nome: 'Segurar na ponta dos pés',
        passos: [
          'Em pé no chão, com as mãos apoiadas na parede.',
          'Suba os dois calcanhares de 2 a 5 cm e segure sem mexer.',
          insercao ? semDescer : 'Divida o peso entre os dois pés.',
        ],
        umaPerna: false,
        series: 5,
        segundos,
        descanso: 60,
        comCarga: onde === 'academia',
        carga: 'Se estiver fácil, segure halteres.',
        busca: 'elevação de calcanhar isométrica tendão de aquiles',
        fonte: insercao ? 'pringels' : 'newcastle',
      },
    ]
  }

  if (tipo === 'forca') {
    if (c.fase === 1) {
      return [
        {
          ...base,
          id: 'aquiles-elevacao-duas',
          nome: 'Elevação de calcanhar lenta',
          passos: ['Em pé no chão, com as mãos apoiadas na parede.', 'Suba nos dois pés, segure no alto e desça devagar.', 'O peso fica dividido entre os dois pés.'],
          umaPerna: false,
          series: 3,
          repeticoes: 12,
          ritmo: LENTO_COM_PAUSA,
          comecaPor: 'sobe',
          descanso: 60,
          comCarga: false,
          busca: 'elevação de calcanhar em pé',
          fonte: 'newcastle',
        },
      ]
    }
    const dose = insercao ? doseQuatroSeries(c.semanaForca) : onde === 'academia' ? doseCargaLenta(c.semanaForca) : { series: 3, repeticoes: 15 }
    const fonte: Fonte = insercao ? 'pringels' : onde === 'academia' ? 'beyer' : 'silbernagel'
    const amplitude = insercao ? semDescer : 'Na descida, deixe o calcanhar passar um pouco abaixo do degrau, se não doer acima de 5.'
    return [
      {
        ...base,
        ...dose,
        id: `aquiles-reto-${onde}${insercao ? '-chao' : ''}`,
        nome: onde === 'academia' ? 'Panturrilha em pé com carga' : 'Elevação com uma perna, joelho reto',
        passos: [
          onde === 'academia'
            ? 'No aparelho de panturrilha em pé ou no Smith, com os joelhos retos.'
            : `${insercao ? 'No chão' : 'Na borda de um degrau'}, apoiando a mão, com o peso em uma perna só.`,
          'Suba e desça devagar, sem embalo.',
          amplitude,
        ],
        umaPerna: onde === 'casa',
        ritmo: LENTO,
        comecaPor: 'sobe',
        descanso: 120,
        comCarga: true,
        carga: onde === 'academia' ? 'Aumente a carga quando as repetições diminuírem.' : 'Comece sem peso. Quando não doer, use uma mochila com cerca de 5 kg.',
        busca: onde === 'academia' ? 'panturrilha em pé máquina' : 'elevação de panturrilha unilateral',
        fonte,
      },
      {
        ...base,
        ...dose,
        id: `aquiles-dobrado-${onde}${insercao ? '-chao' : ''}`,
        nome: onde === 'academia' ? 'Panturrilha sentado' : 'Elevação com uma perna, joelho dobrado',
        passos: [
          onde === 'academia' ? 'No aparelho de panturrilha sentado, com os joelhos dobrados.' : 'Igual ao anterior, mas com o joelho um pouco dobrado o tempo todo.',
          'Suba e desça devagar, sem embalo.',
          amplitude,
        ],
        umaPerna: onde === 'casa',
        ritmo: LENTO,
        comecaPor: 'sobe',
        descanso: 120,
        comCarga: true,
        carga: 'A última repetição deve ser difícil, mas controlada.',
        busca: onde === 'academia' ? 'panturrilha sentado máquina' : 'elevação de panturrilha joelho flexionado sóleo',
        fonte,
      },
    ]
  }

  if (tipo === 'impulsao') {
    const umaPerna = c.semanaFase >= 3
    return [
      {
        ...base,
        id: umaPerna ? 'aquiles-saltito-uma' : 'aquiles-saltito-duas',
        nome: umaPerna ? 'Saltinhos com uma perna' : 'Saltinhos com as duas pernas',
        passos: [
          'Salte baixo, como se pulasse corda, na ponta dos pés.',
          insercao ? 'Use tênis com calcanheira e não deixe o calcanhar afundar.' : 'Fique pouco tempo no chão entre um salto e outro.',
          'Pare se a dor passar de 5.',
        ],
        umaPerna,
        // Dose do ensaio de inserção; no meio do tendão é adaptação
        series: 3,
        repeticoes: 10,
        descanso: 120,
        comCarga: false,
        busca: umaPerna ? 'saltito unilateral tornozelo' : 'saltitos bilaterais tornozelo',
        fonte: 'pringels',
      },
    ]
  }

  return [esporte('aquiles', insercao ? 'pringels' : 'silbernagel', 5)]
}

function esporte(tendao: Tendao, fonte: Fonte, limite: number): FisioExercicio {
  return {
    id: `${tendao}-esporte`,
    nome: 'Treino leve do seu esporte',
    tendao,
    tipo: 'esporte',
    passos: [
      'Faça uma versão curta e leve do seu esporte ou corrida.',
      'A cada vez, aumente só uma coisa: tempo, velocidade ou saltos.',
      `Pare se a dor passar de ${limite}.`,
    ],
    umaPerna: false,
    series: 1,
    descanso: 0,
    comCarga: false,
    busca: 'retorno gradual à corrida',
    fonte,
  }
}

export function exerciciosDe(plano: DadosPlano, tipo: TipoDia, onde: Onde, contexto: Contexto): FisioExercicio[] {
  return plano.tendao === 'patelar' ? patelar(tipo, onde, contexto) : aquiles(plano.local_dor === 'insercao', tipo, onde, contexto)
}

export const NOME_TIPO: Record<TipoDia, string> = {
  isometria: 'Isometria',
  forca: 'Força',
  impulsao: 'Saltos',
  esporte: 'Esporte',
}

/** "5 × 45 s", "3 × 12" */
export function doseTexto(ex: Pick<FisioExercicio, 'series' | 'segundos' | 'repeticoes'>) {
  if (ex.segundos) return `${ex.series} × ${ex.segundos} s`
  if (ex.repeticoes) return `${ex.series} × ${ex.repeticoes}`
  return 'Livre'
}
