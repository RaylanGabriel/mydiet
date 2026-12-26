import { toLocalDateString } from '@/lib/date'
import { descansoAntes, duracaoPasso, TROCA_SEG, type ItemCheckin, type Passo } from '@/lib/fisio'
import type { ItemFeito, Onde } from '@/lib/fisio-types'

/** Etapas da execução: "pronto" espera o toque em Começar; "preparo" é a contagem curta para se posicionar */
export type Etapa = 'pronto' | 'preparo' | 'fazendo' | 'descanso' | 'fim'

/**
 * Sessão em andamento. Tudo gira em torno do horário em que a etapa termina
 * (`fimEm`), e não de um contador: assim o tempo segue certo se o navegador
 * atrasar os temporizadores.
 */
export interface Andamento {
  id: string
  data: string
  onde: Onde
  iniciado_em: string
  passos: Passo[]
  itens: ItemCheckin[]
  indice: number
  etapa: Etapa
  /** Horário em que a etapa acaba; null quando não tem tempo ou está pausada */
  fimEm: number | null
  /** Milissegundos que faltavam ao pausar */
  restante: number | null
  /** Duração total da etapa, em ms */
  total: number
  feitos: { indice: number; fim: number }[]
  pulados: string[]
  cargas: Record<string, string>
  salvoEm: number
}

// O prefixo "treino-" faz o progresso sair junto com a conta (lib/session.ts)
const CHAVE = 'treino-fisio-andamento'
const PREPARO_MS = 5000
const PARADO_MS = 3 * 60 * 60 * 1000

export function novoAndamento(
  passos: Passo[],
  itens: ItemCheckin[],
  onde: Onde,
  cargas: Record<string, number>,
  agora = Date.now(),
): Andamento {
  return {
    id: crypto.randomUUID(),
    data: toLocalDateString(new Date(agora)),
    onde,
    iniciado_em: new Date(agora).toISOString(),
    passos,
    itens,
    indice: 0,
    etapa: 'pronto',
    fimEm: null,
    restante: null,
    total: 0,
    feitos: [],
    pulados: [],
    cargas: Object.fromEntries(Object.entries(cargas).map(([id, kg]) => [id, String(kg).replace('.', ',')])),
    salvoEm: agora,
  }
}

const temporizar = (a: Andamento, etapa: Etapa, ms: number, agora: number): Andamento => ({
  ...a,
  etapa,
  fimEm: agora + ms,
  restante: null,
  total: ms,
})
const semTempo = (a: Andamento, etapa: Etapa): Andamento => ({ ...a, etapa, fimEm: null, restante: null, total: 0 })

/** Segurar e ritmo guiado têm hora para acabar; os outros terminam no toque */
export const passoTemTempo = ({ ex }: Passo) => !!ex.segundos || (!!ex.repeticoes && !!ex.ritmo)

export const pausado = (a: Andamento) => a.restante != null

export function comecar(a: Andamento, agora: number): Andamento {
  return passoTemTempo(a.passos[a.indice]) ? temporizar(a, 'preparo', PREPARO_MS, agora) : semTempo(a, 'fazendo')
}

export const encerrar = (a: Andamento): Andamento => semTempo(a, 'fim')

function proximo(a: Andamento, agora: number): Andamento {
  const indice = a.passos.findIndex((p, i) => i > a.indice && !a.pulados.includes(p.ex.id))
  if (indice < 0) return encerrar(a)
  const feitos = a.feitos.map((f) => ({ passo: a.passos[f.indice], fim: f.fim }))
  const descanso = feitos.length ? descansoAntes(a.passos[indice], feitos, agora) : TROCA_SEG
  return temporizar({ ...a, indice }, 'descanso', descanso * 1000, agora)
}

export function terminarSerie(a: Andamento, agora: number): Andamento {
  if (a.etapa !== 'fazendo') return a
  const fim = Math.min(agora, a.fimEm ?? agora)
  return proximo({ ...a, feitos: [...a.feitos, { indice: a.indice, fim }] }, agora)
}

export function pularExercicio(a: Andamento, agora: number): Andamento {
  if (a.etapa === 'fim') return a
  return proximo({ ...a, pulados: [...a.pulados, a.passos[a.indice].ex.id] }, agora)
}

/** Passa de etapa quando o tempo acaba. Sem mudança, devolve o mesmo objeto. */
export function passarTempo(a: Andamento, agora: number): Andamento {
  if (a.fimEm == null || agora < a.fimEm) return a
  const passo = a.passos[a.indice]
  if (a.etapa === 'preparo') return temporizar(a, 'fazendo', duracaoPasso(passo) * 1000, agora)
  if (a.etapa === 'fazendo') return terminarSerie(a, agora)
  if (a.etapa === 'descanso') {
    // Segurar começa sozinho, sem tocar no celular. Com repetição, a pessoa pode estar ajustando o peso.
    return passo.ex.segundos ? temporizar(a, 'fazendo', passo.ex.segundos * 1000, agora) : semTempo(a, 'pronto')
  }
  return a
}

export const pausar = (a: Andamento, agora: number): Andamento =>
  a.fimEm == null ? a : { ...a, restante: Math.max(0, a.fimEm - agora), fimEm: null }

export const retomar = (a: Andamento, agora: number): Andamento =>
  a.restante == null ? a : { ...a, fimEm: agora + a.restante, restante: null }

export const restanteMs = (a: Andamento, agora: number) =>
  Math.max(0, a.restante ?? (a.fimEm != null ? a.fimEm - agora : 0))

export type Parte = 'sobe' | 'segura' | 'desce'

/** Em que ponto da repetição guiada a pessoa está */
export function posicaoRitmo(a: Andamento, agora: number): { repeticao: number; parte: Parte; segundo: number } | null {
  const { ex } = a.passos[a.indice]
  if (a.etapa !== 'fazendo' || !ex.ritmo || !ex.repeticoes) return null
  const { sobe, segura, desce } = ex.ritmo
  const ida: [Parte, number] = ex.comecaPor === 'desce' ? ['desce', desce] : ['sobe', sobe]
  const volta: [Parte, number] = ex.comecaPor === 'desce' ? ['sobe', sobe] : ['desce', desce]
  const ciclo = sobe + segura + desce
  // Para um instante antes do fim, para não mostrar uma repetição a mais
  const passados = Math.min((a.total - restanteMs(a, agora)) / 1000, ex.repeticoes * ciclo - 0.001)
  const repeticao = Math.floor(passados / ciclo) + 1
  let noCiclo = passados % ciclo
  for (const [parte, duracao] of [ida, ['segura', segura] as [Parte, number], volta]) {
    if (noCiclo < duracao) return { repeticao, parte, segundo: Math.floor(noCiclo) + 1 }
    noCiclo -= duracao
  }
  return { repeticao, parte: volta[0], segundo: volta[1] }
}

const paraNumero = (texto: string | undefined) => {
  if (!texto?.trim()) return null
  const n = Number(texto.trim().replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** O que foi feito de fato, por exercício */
export function itensFeitos(a: Andamento): ItemFeito[] {
  const series = new Map<string, Set<number>>()
  for (const { indice } of a.feitos) {
    const { ex, serie } = a.passos[indice]
    series.set(ex.id, (series.get(ex.id) ?? new Set()).add(serie))
  }
  return [...series].map(([id, feitas]) => {
    const { ex } = a.passos.find((p) => p.ex.id === id)!
    return {
      exercicio: id,
      nome: ex.nome,
      tendao: ex.tendao,
      tipo: ex.tipo,
      series: feitas.size,
      carga_kg: ex.comCarga ? paraNumero(a.cargas[id]) : null,
    }
  })
}

export function salvarAndamento(a: Andamento) {
  // Abrir e sair sem começar não conta: a pessoa ainda pode trocar entre casa e academia
  if (a.etapa === 'pronto' && a.feitos.length === 0 && a.pulados.length === 0) return
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...a, salvoEm: Date.now() }))
  } catch {
    // Sem armazenamento: a sessão segue, só não sobrevive a recarregar
  }
}

export function apagarAndamento() {
  try {
    localStorage.removeItem(CHAVE)
  } catch {
    // Nada a apagar
  }
}

/** Sessão deixada no meio, sempre pausada. Se ficou parada demais, vai direto para o registro da dor. */
export function lerAndamento(agora = Date.now()): Andamento | null {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Andamento | null
    if (!salvo?.passos?.length || !salvo.passos[salvo.indice]) return null
    if (agora - salvo.salvoEm > PARADO_MS) return salvo.feitos.length ? encerrar(salvo) : null
    return pausar(salvo, Math.min(salvo.salvoEm, salvo.fimEm ?? agora))
  } catch {
    return null
  }
}
