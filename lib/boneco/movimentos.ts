/**
 * Como o boneco faz cada exercício. Só números: quem mexe os ossos é `esqueleto.ts`.
 * Medidas em metros e graus. O boneco olha para +z, o chão é y = 0 e +x é a esquerda dele.
 *
 * `nivel` vai de 0 (embaixo, ou descansando) a 1 (no alto, ou segurando a posição).
 *
 * Nos saltos, 0 é agachado, 0,4 é em pé, 0,5 é saindo do chão e 1 é o ponto mais alto.
 *
 * Exercícios com uma perna são descritos com o apoio na direita, a mais perto da câmera.
 * Para a esquerda, o palco espelha tudo.
 */
export type V3 = [number, number, number]

/** Pé preso pela ponta */
export interface Pe {
  /** Onde a ponta fica, a partir do lugar dela com o boneco em pé: para fora, para cima e para a frente */
  ponta?: V3
  /** Quanto o calcanhar sobe, girando na ponta do pé. Negativo = abaixo dela. */
  calcanhar: number
  /** Quanto a ponta abre para fora */
  abertura: number
}

export type PernaPose =
  | ({ modo: 'pe' } & Pe)
  /** No ar: quanto a coxa sobe para a frente, quanto o joelho dobra e quanto a ponta do pé cai (20 = relaxada) */
  | { modo: 'solta'; coxa: number; joelho: number; pe?: number }
  /** Empurrando uma plataforma que desliza a `eixo` graus do chão */
  | { modo: 'prensa'; eixo: number; joelho: number }

export interface Pose {
  /** Perna que trabalha. Sem `livre`, as duas fazem o mesmo. */
  apoio: PernaPose
  livre?: PernaPose
  quadril:
    /** Em pé: a altura do corpo sai do joelho de apoio; `recuo` é quanto o quadril fica atrás do tornozelo */
    | { modo: 'em-pe'; joelho: number; recuo: number }
    /** Sentado: o quadril fica parado neste ponto */
    | { modo: 'sentado'; y: number; z: number }
  /** Quanto o tronco inclina para a frente */
  tronco: number
  maos:
    | { modo: 'parede'; z: number; altura: number }
    | { modo: 'coxas' }
    /** Braços esticados: 0 = ao lado do corpo, 90 = para a frente */
    | { modo: 'frente'; angulo: number }
    /** Segurando as alças ao lado do banco */
    | { modo: 'banco' }
    /** Segurando as alças na frente dos ombros */
    | { modo: 'ombros' }
}

/** Parte de um aparelho */
export interface Peca {
  forma: 'caixa' | 'rolo'
  /** Largura, altura e fundo. No rolo: comprimento, diâmetro e diâmetro. */
  tamanho: V3
  /** Com `preso`, conta a partir do osso, com o boneco em pé */
  posicao: V3
  /** Inclinação para a frente, em graus */
  giro?: number
  /** Acompanha esta parte do corpo, do lado de apoio */
  preso?: 'joelho' | 'pe' | 'tronco'
  /** Presa, mas sem girar junto */
  nivelada?: boolean
  /** Parte macia, mais escura */
  almofada?: boolean
}

export interface Degrau {
  altura: number
  de: number
  ate: number
}

interface Vista {
  de: V3
  para: V3
}

export interface Movimento {
  pose: (nivel: number) => Pose
  /** Posição da parede em z */
  parede?: number
  degrau?: Degrau
  pecas?: Peca[]
  camera: Vista
  /** Segunda câmera, de perto, para movimentos pequenos demais no corpo inteiro */
  lupa?: Vista
}

const entre = (a: number, b: number, t: number) => a + (b - a) * t
/** Vai de 0 a 1 entre `de` e `ate`, com começo e fim suaves */
const trecho = (t: number, de: number, ate: number) => {
  const x = Math.min(1, Math.max(0, (t - de) / (ate - de)))
  return x * x * (3 - 2 * x)
}

const PAREDE_FRENTE = 0.47
const PAREDE_DO_DEGRAU = 0.4
const PAREDE_COSTAS = -0.61
/** Em pé e relaxado, como o modelo vem */
const EM_PE = { modo: 'em-pe', joelho: 6.7, recuo: -0.044 } as const
const ALTURA_DEGRAU = 0.15

/** Mãos na parede, subindo os calcanhares */
function calcanhares({ de = 0, ate, joelho, umaPerna, degrau }: { de?: number; ate: number; joelho?: number; umaPerna?: boolean; degrau?: boolean }): Movimento {
  const h = degrau ? ALTURA_DEGRAU : 0
  // De joelho dobrado o corpo fica mais para trás
  const parede = joelho ? 0.43 : PAREDE_FRENTE
  return {
    pose: (nivel) => ({
      apoio: { modo: 'pe', ponta: [0, h, 0], calcanhar: entre(de, ate, nivel), abertura: 4 },
      livre: umaPerna ? { modo: 'solta', coxa: joelho ? 24 : 14, joelho: joelho ? 86 : 78 } : undefined,
      quadril: joelho ? { modo: 'em-pe', joelho, recuo: 0 } : EM_PE,
      tronco: joelho ? 6 : 3,
      maos: { modo: 'parede', z: parede, altura: 1.24 + h - (joelho ? 0.03 : 0) },
    }),
    parede,
    // A ponta do pé fica na borda e o calcanhar sobra para fora
    degrau: degrau ? { altura: h, de: 0, ate: parede } : undefined,
    camera: degrau ? { de: [-5, 1.35, -1.6], para: [0, 1, 0.1] } : { de: [-4.6, 1.25, -1.5], para: [0, 0.93, umaPerna ? 0.08 : 0.14] },
    lupa: { de: [-1.1, 0.26 + h, -0.62], para: [umaPerna ? -0.11 : -0.02, 0.125 + h, 0] },
  }
}

/** Panturrilha em pé com carga nos ombros */
function panturrilhaEmPe(de: number): Movimento {
  const h = ALTURA_DEGRAU
  return {
    pose: (nivel) => ({
      apoio: { modo: 'pe', ponta: [0, h, 0], calcanhar: entre(de, 36, nivel), abertura: 4 },
      quadril: EM_PE,
      tronco: 2,
      maos: { modo: 'ombros' },
    }),
    degrau: { altura: h, de: 0, ate: 0.62 },
    pecas: [
      { forma: 'caixa', tamanho: [0.12, 2, 0.1], posicao: [0, 1, 0.57] },
      ...[-1, 1].flatMap((s): Peca[] => [
        { forma: 'caixa', tamanho: [0.11, 0.07, 0.24], posicao: [s * 0.17, 0.11, -0.02], preso: 'tronco', almofada: true },
        { forma: 'caixa', tamanho: [0.04, 0.04, 0.6], posicao: [s * 0.17, 0.16, 0.3], preso: 'tronco' },
      ]),
      { forma: 'caixa', tamanho: [0.38, 0.06, 0.06], posicao: [0, 0.16, 0.6], preso: 'tronco' },
    ],
    camera: { de: [-5, 1.35, -1.6], para: [0, 1, 0.14] },
    lupa: { de: [-1.1, 0.26 + h, -0.62], para: [-0.02, 0.125 + h, 0] },
  }
}

/** Panturrilha sentado, com a carga em cima dos joelhos */
function panturrilhaSentado(de: number): Movimento {
  const h = 0.12
  const banco = { y: 0.66, z: -0.52 }
  return {
    pose: (nivel) => ({
      apoio: { modo: 'pe', ponta: [0, h, 0], calcanhar: entre(de, 32, nivel), abertura: 2 },
      quadril: { modo: 'sentado', ...banco },
      tronco: 4,
      maos: { modo: 'coxas' },
    }),
    degrau: { altura: h, de: 0, ate: 0.32 },
    pecas: [
      { forma: 'caixa', tamanho: [0.42, 0.08, 0.36], posicao: [0, banco.y - 0.15, banco.z - 0.03], almofada: true },
      { forma: 'caixa', tamanho: [0.1, banco.y - 0.19, 0.1], posicao: [0, (banco.y - 0.19) / 2, banco.z - 0.03] },
      { forma: 'caixa', tamanho: [0.44, 0.08, 0.15], posicao: [0.12, 0.115, -0.03], preso: 'joelho', nivelada: true, almofada: true },
      { forma: 'caixa', tamanho: [0.06, 0.05, 0.55], posicao: [0.12, 0.17, 0.2], preso: 'joelho', nivelada: true },
      { forma: 'caixa', tamanho: [0.09, 0.84, 0.09], posicao: [0, 0.42, 0.36] },
    ],
    camera: { de: [-5.4, 1.35, 1.5], para: [0, 0.74, -0.24] },
    lupa: { de: [-1.15, 0.24 + h, -0.5], para: [-0.02, 0.12 + h, 0] },
  }
}

/** Salto: agacha, estica até a ponta dos pés e sai do chão */
function salto({ agacha, altura, recuo, tronco, braco, pontaDoPe, umaPerna }: { agacha: number; altura: number; recuo: number; tronco: number; braco: [number, number]; pontaDoPe: number; umaPerna?: boolean }): Movimento {
  return {
    pose: (nivel) => {
      const agachado = 1 - trecho(nivel, 0, 0.4)
      const voo = Math.max(0, (nivel - 0.5) * 2)
      // O calcanhar sai do chão logo antes do pé
      const estica = trecho(nivel, 0.4, 0.56)
      return {
        apoio: { modo: 'pe', ponta: [umaPerna ? 0 : 0.02, altura * voo, 0], calcanhar: entre(pontaDoPe, 42, estica), abertura: 5 },
        livre: umaPerna ? { modo: 'solta', coxa: entre(14, 18, agachado), joelho: 86 } : undefined,
        quadril: { modo: 'em-pe', joelho: entre(9, agacha, agachado), recuo: entre(EM_PE.recuo, recuo, agachado) },
        tronco: entre(3, tronco, agachado),
        maos: { modo: 'frente', angulo: entre(braco[1], braco[0], agachado) },
      }
    },
    camera: { de: [-5.2, 1.2, 1.9], para: [0, 1, 0.1] },
    lupa: pontaDoPe > 0 ? { de: [-1.35, 0.3, -0.6], para: [umaPerna ? -0.11 : -0.02, 0.13, 0] } : undefined,
  }
}

const MOVIMENTOS: Record<string, Movimento> = {
  'aquiles-elevacao-duas': calcanhares({ ate: 38 }),
  // De 2 a 5 cm do chão
  'aquiles-segurar': calcanhares({ ate: 14 }),
  'aquiles-reto-casa': calcanhares({ de: -14, ate: 36, umaPerna: true, degrau: true }),
  'aquiles-reto-casa-chao': calcanhares({ ate: 36, umaPerna: true }),
  'aquiles-dobrado-casa': calcanhares({ de: -14, ate: 34, joelho: 32, umaPerna: true, degrau: true }),
  'aquiles-dobrado-casa-chao': calcanhares({ ate: 34, joelho: 32, umaPerna: true }),

  'aquiles-reto-academia': panturrilhaEmPe(-14),
  'aquiles-reto-academia-chao': panturrilhaEmPe(0),
  'aquiles-dobrado-academia': panturrilhaSentado(-14),
  'aquiles-dobrado-academia-chao': panturrilhaSentado(0),
  'aquiles-saltito-duas': salto({ agacha: 24, altura: 0.09, recuo: 0, tronco: 5, braco: [14, 22], pontaDoPe: 20 }),
  'aquiles-saltito-uma': salto({ agacha: 24, altura: 0.07, recuo: 0, tronco: 6, braco: [14, 22], pontaDoPe: 20, umaPerna: true }),

  'patelar-salto-duas': salto({ agacha: 62, altura: 0.2, recuo: 0.13, tronco: 28, braco: [-35, 48], pontaDoPe: 0 }),
  'patelar-salto-uma': salto({ agacha: 48, altura: 0.11, recuo: 0.08, tronco: 18, braco: [-25, 45], pontaDoPe: 0, umaPerna: true }),

  'patelar-extensora-iso': {
    // De 90° até segurar a 60°
    pose: (nivel) => ({
      apoio: { modo: 'solta', coxa: 88, joelho: entre(90, 60, nivel) - 6, pe: 0 },
      livre: { modo: 'solta', coxa: 88, joelho: 84, pe: 8 },
      quadril: { modo: 'sentado', y: 0.72, z: -0.3 },
      tronco: -10,
      maos: { modo: 'banco' },
    }),
    pecas: [
      { forma: 'caixa', tamanho: [0.46, 0.09, 0.44], posicao: [0, 0.57, -0.16], almofada: true },
      { forma: 'caixa', tamanho: [0.4, 0.72, 0.08], posicao: [0, 0.98, -0.55], giro: -10, almofada: true },
      { forma: 'caixa', tamanho: [0.12, 0.54, 0.12], posicao: [0, 0.27, -0.2] },
      { forma: 'caixa', tamanho: [0.5, 0.05, 0.75], posicao: [0, 0.025, -0.2] },
      { forma: 'rolo', tamanho: [0.24, 0.1, 0.1], posicao: [0, -0.34, 0.06], preso: 'joelho', almofada: true },
      { forma: 'caixa', tamanho: [0.035, 0.26, 0.04], posicao: [-0.12, -0.23, 0.035], preso: 'joelho' },
    ],
    camera: { de: [-5, 1.3, 2.2], para: [0, 0.74, -0.13] },
  },

  'patelar-leg-press': {
    // Até 60°, o limite das primeiras semanas
    pose: (nivel) => ({
      apoio: { modo: 'prensa', eixo: 42, joelho: entre(60, 12, nivel) },
      livre: { modo: 'pe', ponta: [0.03, 0, 0.02], calcanhar: 0, abertura: 8 },
      quadril: { modo: 'sentado', y: 0.42, z: -0.62 },
      tronco: -38,
      maos: { modo: 'banco' },
    }),
    pecas: [
      { forma: 'caixa', tamanho: [0.44, 0.08, 0.36], posicao: [0, 0.27, -0.6], giro: -8, almofada: true },
      { forma: 'caixa', tamanho: [0.44, 0.86, 0.09], posicao: [0, 0.69, -1.02], giro: -38, almofada: true },
      { forma: 'caixa', tamanho: [0.3, 0.22, 0.6], posicao: [0, 0.11, -0.72] },
      { forma: 'caixa', tamanho: [0.46, 0.04, 0.42], posicao: [0, -0.108, 0.07], preso: 'pe' },
      { forma: 'caixa', tamanho: [0.07, 0.8, 0.07], posicao: [0, -0.52, 0.07], preso: 'pe' },
    ],
    camera: { de: [-5.3, 1.5, 2.9], para: [0, 0.76, -0.4] },
  },

  'patelar-parede': {
    pose: (nivel) => ({
      apoio: { modo: 'pe', calcanhar: 0, abertura: 6 },
      quadril: { modo: 'em-pe', joelho: entre(14, 70, nivel), recuo: 0.4 },
      tronco: 0,
      maos: { modo: 'coxas' },
    }),
    parede: PAREDE_COSTAS,
    camera: { de: [-4.4, 1.2, 1.9], para: [0, 0.86, -0.27] },
  },

  'patelar-agachamento': {
    pose: (nivel) => {
      const desce = 1 - nivel
      return {
        apoio: { modo: 'pe', ponta: [0.05, 0, 0], calcanhar: 0, abertura: 12 },
        quadril: { modo: 'em-pe', joelho: entre(EM_PE.joelho, 85, desce), recuo: entre(EM_PE.recuo, 0.2, desce) },
        tronco: entre(2, 36, desce),
        maos: { modo: 'frente', angulo: entre(6, 85, desce) },
      }
    },
    camera: { de: [-4.9, 1.2, 1.9], para: [0, 0.9, 0.14] },
  },

  'patelar-degrau': {
    pose: (nivel) => {
      const desce = 1 - nivel
      return {
        apoio: { modo: 'pe', ponta: [0, ALTURA_DEGRAU, 0], calcanhar: 0, abertura: 3 },
        // Primeiro sai de cima do degrau, depois desce até a ponta encostar no chão
        livre: {
          modo: 'pe',
          ponta: [0, entre(ALTURA_DEGRAU + 0.03, 0, trecho(desce, 0.4, 1)), entre(-0.06, -0.36, trecho(desce, 0, 0.6))],
          calcanhar: entre(12, 42, desce),
          abertura: 3,
        },
        quadril: { modo: 'em-pe', joelho: entre(9, 62, desce), recuo: entre(EM_PE.recuo, 0.07, desce) },
        tronco: entre(3, 20, desce),
        maos: { modo: 'parede', z: PAREDE_DO_DEGRAU, altura: 1.26 },
      }
    },
    parede: PAREDE_DO_DEGRAU,
    degrau: { altura: ALTURA_DEGRAU, de: -0.17, ate: PAREDE_DO_DEGRAU },
    camera: { de: [-5.2, 1.4, 0.7], para: [0, 0.96, -0.06] },
  },
}

/** undefined = exercício ainda sem boneco */
export const movimentoDe = (exercicio: string): Movimento | undefined => MOVIMENTOS[exercicio]
export const EXERCICIOS_COM_BONECO = Object.keys(MOVIMENTOS)
