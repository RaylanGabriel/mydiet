/**
 * Como o boneco faz cada exercício. Só números: quem mexe os ossos é `esqueleto.ts`.
 * Medidas em metros e graus. O boneco olha para +z, o chão é y = 0 e +x é a esquerda dele.
 *
 * `nivel` vai de 0 (embaixo, ou descansando) a 1 (no alto, ou segurando a posição).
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

export interface Pose {
  /** Perna que sustenta o corpo. Sem `livre`, as duas fazem o mesmo. */
  apoio: Pe
  livre?: ({ modo: 'pe' } & Pe) | { modo: 'solta'; coxa: number; joelho: number }
  /** Quanto o joelho de apoio dobra. É o que define a altura do corpo. */
  joelho: number
  /** Quanto o quadril fica atrás do tornozelo de apoio */
  recuo: number
  /** Quanto o tronco inclina para a frente */
  tronco: number
  maos:
    | { modo: 'parede'; z: number; altura: number }
    | { modo: 'coxas' }
    /** Braços esticados: 0 = ao lado do corpo, 90 = para a frente */
    | { modo: 'frente'; angulo: number }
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
const EM_PE = { joelho: 6.7, recuo: -0.044 }
const ALTURA_DEGRAU = 0.15

/** Mãos na parede, subindo os calcanhares */
function calcanhares({ de = 0, ate, joelho, umaPerna, degrau }: { de?: number; ate: number; joelho?: number; umaPerna?: boolean; degrau?: boolean }): Movimento {
  const h = degrau ? ALTURA_DEGRAU : 0
  // De joelho dobrado o corpo fica mais para trás
  const parede = joelho ? 0.43 : PAREDE_FRENTE
  return {
    pose: (nivel) => ({
      apoio: { ponta: [0, h, 0], calcanhar: entre(de, ate, nivel), abertura: 4 },
      livre: umaPerna ? { modo: 'solta', coxa: joelho ? 24 : 14, joelho: joelho ? 86 : 78 } : undefined,
      ...(joelho ? { joelho, recuo: 0 } : EM_PE),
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

const MOVIMENTOS: Record<string, Movimento> = {
  'aquiles-elevacao-duas': calcanhares({ ate: 38 }),
  // De 2 a 5 cm do chão
  'aquiles-segurar': calcanhares({ ate: 14 }),
  'aquiles-reto-casa': calcanhares({ de: -14, ate: 36, umaPerna: true, degrau: true }),
  'aquiles-reto-casa-chao': calcanhares({ ate: 36, umaPerna: true }),
  'aquiles-dobrado-casa': calcanhares({ de: -14, ate: 34, joelho: 32, umaPerna: true, degrau: true }),
  'aquiles-dobrado-casa-chao': calcanhares({ ate: 34, joelho: 32, umaPerna: true }),

  'patelar-parede': {
    pose: (nivel) => ({
      apoio: { calcanhar: 0, abertura: 6 },
      joelho: entre(14, 70, nivel),
      recuo: 0.4,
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
        apoio: { ponta: [0.05, 0, 0], calcanhar: 0, abertura: 12 },
        joelho: entre(EM_PE.joelho, 85, desce),
        recuo: entre(EM_PE.recuo, 0.2, desce),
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
        apoio: { ponta: [0, ALTURA_DEGRAU, 0], calcanhar: 0, abertura: 3 },
        // Primeiro sai de cima do degrau, depois desce até a ponta encostar no chão
        livre: {
          modo: 'pe',
          ponta: [0, entre(ALTURA_DEGRAU + 0.03, 0, trecho(desce, 0.4, 1)), entre(-0.06, -0.36, trecho(desce, 0, 0.6))],
          calcanhar: entre(12, 42, desce),
          abertura: 3,
        },
        joelho: entre(9, 62, desce),
        recuo: entre(EM_PE.recuo, 0.07, desce),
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
