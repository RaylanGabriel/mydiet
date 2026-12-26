import { addDays, parseLocalDate } from '@/lib/date'
import { exerciciosDe, faseAtual, fasesDe, type FisioExercicio } from '@/lib/fisio-catalogo'
import {
  nomeCurto,
  pernasDe,
  type FisioCheckin,
  type FisioPlano,
  type FisioSessao,
  type Onde,
  type Perna,
  type Tendao,
  type TipoDia,
} from '@/lib/fisio-types'

/** Dor máxima para seguir com a carga: 3 no patelar (Breda, 2021), 5 no Aquiles (Silbernagel) */
export const LIMITE_DOR: Record<Tendao, number> = { patelar: 3, aquiles: 5 }
/** Acima disso, nos dois casos: para o exercício e volta um nível */
const DOR_ALTA = 5
/** Dor ao acordar em que é melhor não treinar. Margem de segurança nossa, não vem dos estudos. */
const DOR_DESCANSO = 8
/** Aumento de um dia para o outro que já pede uma sessão mais leve (também nosso) */
const PIORA = 2
const SESSOES_POR_SEMANA = 3
const MANHAS_POR_SEMANA = 3

export interface Dados {
  sessoes: FisioSessao[]
  checkins: FisioCheckin[]
  hoje: string
}

const diasEntre = (de: string, ate: string) => Math.round((parseLocalDate(ate).getTime() - parseLocalDate(de).getTime()) / 86_400_000)
const semanaDesde = (inicio: string, hoje: string) => Math.max(1, Math.floor(diasEntre(inicio, hoje) / 7) + 1)
const media = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length
const maior = (n: number[]) => (n.length ? Math.max(...n) : null)
const num = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')

// ---------------------------------------------------------------------------
// Leituras de dor
// ---------------------------------------------------------------------------

interface Leitura {
  data: string
  momento: 'manha' | 'durante' | 'depois'
  lado: Perna
  dor: number
}

/** Todas as notas de dor de um tendão, só das pernas que estão no plano */
function leiturasDe(plano: FisioPlano, { sessoes, checkins }: Dados): Leitura[] {
  const pernas = pernasDe(plano.lado)
  const lista: Leitura[] = []
  for (const c of checkins) {
    if (c.tendao === plano.tendao && pernas.includes(c.lado) && c.dor != null) lista.push({ data: c.data, momento: 'manha', lado: c.lado, dor: c.dor })
  }
  for (const s of sessoes) {
    for (const d of s.dores) {
      if (d.tendao !== plano.tendao || !pernas.includes(d.lado)) continue
      lista.push({ data: s.data, momento: 'durante', lado: d.lado, dor: d.durante })
      if (d.depois != null) lista.push({ data: s.data, momento: 'depois', lado: d.lado, dor: d.depois })
    }
  }
  return lista
}

const treinouTendao = (sessao: FisioSessao, tendao: Tendao) => sessao.itens.some((i) => i.tendao === tendao)

// ---------------------------------------------------------------------------
// Sessão do dia
// ---------------------------------------------------------------------------

export interface DiaDoPlano {
  plano: FisioPlano
  /** null = dia livre ou descanso */
  tipo: TipoDia | null
  /** Por que o dia mudou em relação ao planejado */
  motivo: string | null
  leve: boolean
  feitoHoje: boolean
  exercicios: FisioExercicio[]
}

/** Primeiro tipo do rodízio com intervalo vencido, sem olhar a dor */
function tipoPlanejado(plano: FisioPlano, { sessoes, hoje }: Dados): TipoDia | null {
  for (const { tipo, intervalo } of faseAtual(plano).rodizio) {
    const recente = sessoes.some(
      (s) => s.data < hoje && s.data > addDays(hoje, -intervalo) && s.itens.some((i) => i.tendao === plano.tendao && i.tipo === tipo),
    )
    if (!recente) return tipo
  }
  return null
}

function ajustePelaDor(plano: FisioPlano, tipo: TipoDia | null, dados: Dados): Pick<DiaDoPlano, 'tipo' | 'motivo' | 'leve'> {
  const { hoje } = dados
  const ontem = addDays(hoje, -1)
  const leituras = leiturasDe(plano, dados)
  const manha = leituras.filter((l) => l.momento === 'manha')
  const doDia = manha.filter((l) => l.data === hoje)
  const dorHoje = maior(doDia.map((l) => l.dor))

  if (dorHoje != null && dorHoje >= DOR_DESCANSO) {
    return { tipo: null, leve: false, motivo: `Dor ${dorHoje} ao acordar. Descanse hoje. Se não baixar em dois dias, procure atendimento.` }
  }
  if (tipo == null) return { tipo, motivo: null, leve: false }

  // Vale o que aconteceu desde o último treino: ontem ou hoje durante o exercício, e a manhã de hoje
  const pior = maior(leituras.filter((l) => l.data === hoje || (l.data === ontem && l.momento !== 'manha')).map((l) => l.dor))
  if (pior != null && pior > DOR_ALTA) {
    return { tipo: 'isometria', leve: true, motivo: `A dor chegou a ${pior}. Hoje só isometria leve.` }
  }
  if (tipo === 'isometria') return { tipo, motivo: null, leve: false }

  if (pior != null && pior > LIMITE_DOR[plano.tendao]) {
    return { tipo: 'isometria', leve: false, motivo: `Dor ${pior}, acima do limite de ${LIMITE_DOR[plano.tendao]}. Isometria no lugar da carga.` }
  }
  const piorou = doDia.some((l) => {
    const anterior = manha.filter((m) => m.lado === l.lado && m.data < hoje && m.data >= addDays(hoje, -3)).sort((a, b) => b.data.localeCompare(a.data))[0]
    return anterior != null && l.dor - anterior.dor >= PIORA
  })
  if (piorou) return { tipo: 'isometria', leve: false, motivo: 'O tendão acordou pior que da última vez. Isometria no lugar da carga.' }

  return { tipo, motivo: null, leve: false }
}

export function diaDoPlano(plano: FisioPlano, onde: Onde, dados: Dados): DiaDoPlano {
  const { hoje, sessoes } = dados
  const ajuste = ajustePelaDor(plano, tipoPlanejado(plano, dados), dados)
  const contexto = {
    fase: plano.fase,
    semanaFase: semanaDesde(plano.fase_iniciada_em, hoje),
    semanaForca: semanaDesde(plano.forca_iniciada_em ?? hoje, hoje),
  }
  let exercicios = ajuste.tipo ? exerciciosDe(plano, ajuste.tipo, onde, contexto) : []
  // Manutenção do patelar soma isometria e força (Breda, 2021)
  if (plano.tendao === 'patelar' && plano.fase === 5 && ajuste.tipo === 'forca') {
    exercicios = [...exerciciosDe(plano, 'isometria', onde, contexto), ...exercicios]
  }
  if (ajuste.leve) {
    exercicios = exercicios.map((ex) => ({ ...ex, series: 3, segundos: 30, carga: ex.carga && 'Use cerca de metade da carga de costume.' }))
  }
  return { plano, ...ajuste, exercicios, feitoHoje: sessoes.some((s) => s.data === hoje && treinouTendao(s, plano.tendao)) }
}

// ---------------------------------------------------------------------------
// Ordem da sessão: um tendão trabalha enquanto o outro descansa
// ---------------------------------------------------------------------------

export interface Passo {
  ex: FisioExercicio
  serie: number
  /** Só quando é uma perna por vez */
  perna: Perna | null
}

export function montarPassos(dias: DiaDoPlano[]): Passo[] {
  const passos: Passo[] = []
  const blocos = Math.max(0, ...dias.map((d) => d.exercicios.length))
  for (let b = 0; b < blocos; b++) {
    const juntos = dias.flatMap((d) => (d.exercicios[b] ? [{ ex: d.exercicios[b], lado: d.plano.lado }] : []))
    const series = Math.max(...juntos.map(({ ex }) => ex.series))
    for (let serie = 1; serie <= series; serie++) {
      for (const { ex, lado } of juntos) {
        if (serie > ex.series) continue
        if (ex.umaPerna) for (const perna of pernasDe(lado)) passos.push({ ex, serie, perna })
        else passos.push({ ex, serie, perna: null })
      }
    }
  }
  return passos
}

/** Tempo mínimo para trocar de posição, em segundos */
export const TROCA_SEG = 15

/** Quanto falta descansar antes do próximo passo, contando desde a última série do mesmo tendão e perna */
export function descansoAntes(proximo: Passo, feitos: { passo: Passo; fim: number }[], agora: number): number {
  const ultimo = [...feitos]
    .reverse()
    .find(({ passo }) => passo.ex.tendao === proximo.ex.tendao && (!passo.perna || !proximo.perna || passo.perna === proximo.perna))
  if (!ultimo) return TROCA_SEG
  return Math.max(TROCA_SEG, Math.ceil(ultimo.passo.ex.descanso - (agora - ultimo.fim) / 1000))
}

export function duracaoPasso({ ex }: Passo): number {
  if (ex.segundos) return ex.segundos
  if (ex.repeticoes) return ex.repeticoes * (ex.ritmo ? ex.ritmo.sobe + ex.ritmo.segura + ex.ritmo.desce : 3)
  return 20 * 60
}

export function estimarMinutos(passos: Passo[]): number {
  let relogio = 0
  const feitos: { passo: Passo; fim: number }[] = []
  for (const passo of passos) {
    if (feitos.length) relogio += descansoAntes(passo, feitos, relogio * 1000)
    relogio += duracaoPasso(passo)
    feitos.push({ passo, fim: relogio * 1000 })
  }
  return Math.max(1, Math.round(relogio / 60))
}

// ---------------------------------------------------------------------------
// Avançar, manter ou recuar
// ---------------------------------------------------------------------------

export interface Criterio {
  texto: string
  ok: boolean
  detalhe: string
}

export interface Avaliacao {
  acao: 'avancar' | 'manter' | 'recuar'
  motivo: string
  criterios: Criterio[]
  /** Já cumpriu o tempo e falta medir a dor no agachamento com uma perna só */
  pedirTeste: boolean
}

export const faseAoRecuar = (fase: number) => (fase === 5 ? 2 : Math.max(1, fase - 1))

export function avaliarFase(plano: FisioPlano, dados: Dados): Avaliacao {
  const { hoje, sessoes, checkins } = dados
  const fase = faseAtual(plano)
  const inicio = plano.fase_iniciada_em
  const leituras = leiturasDe(plano, dados)

  // Só conta dor registrada depois de entrar na fase, para não recuar duas vezes pela mesma nota
  const alta = leituras.filter((l) => l.data > inicio && l.data >= addDays(hoje, -1) && l.dor > DOR_ALTA)
  if (plano.fase > 1 && alta.length > 0) {
    const pior = alta.reduce((a, b) => (b.dor > a.dor ? b : a))
    const destino = fasesDe(plano)[faseAoRecuar(plano.fase) - 1]
    return {
      acao: 'recuar',
      motivo: `${nomeCurto(plano.tendao, pior.lado)} chegou a dor ${pior.dor}. Acima de ${DOR_ALTA}, o indicado é voltar para ${destino.nome.toLowerCase()}.`,
      criterios: [],
      pedirTeste: false,
    }
  }
  if (plano.fase >= fasesDe(plano).length) {
    return { acao: 'manter', motivo: 'Última fase. Faça duas vezes por semana para manter o tendão forte.', criterios: [], pedirTeste: false }
  }

  const semana = addDays(hoje, -6)
  const naFase = sessoes.filter((s) => s.data >= inicio && treinouTendao(s, plano.tendao))
  const dias = diasEntre(inicio, hoje)
  const tempo: Criterio = {
    texto: `Pelo menos ${fase.diasMinimos} dias na fase`,
    ok: dias >= fase.diasMinimos,
    detalhe: `${dias} de ${fase.diasMinimos}`,
  }
  const naSemana = naFase.filter((s) => s.data >= semana).length
  const ritmo: Criterio = {
    texto: `${SESSOES_POR_SEMANA} sessões nos últimos 7 dias`,
    ok: naSemana >= SESSOES_POR_SEMANA,
    detalhe: `${naSemana} de ${SESSOES_POR_SEMANA}`,
  }

  let criterios: Criterio[]
  let pedirTeste = false
  if (plano.tendao === 'patelar') {
    const limite = LIMITE_DOR.patelar
    const ultimas = [...naFase].sort((a, b) => b.iniciado_em.localeCompare(a.iniciado_em)).slice(0, 3)
    const pernas = pernasDe(plano.lado)
    const dorTreino = maior(ultimas.flatMap((s) => s.dores.filter((d) => d.tendao === 'patelar' && pernas.includes(d.lado)).map((d) => d.durante)))
    // O teste vale por 3 dias e precisa existir em todas as pernas do plano
    const testes = pernas.map(
      (lado) =>
        checkins
          .filter((c) => c.tendao === 'patelar' && c.lado === lado && c.teste != null && c.data >= inicio && c.data >= addDays(hoje, -2))
          .sort((a, b) => b.data.localeCompare(a.data))[0]?.teste ?? null,
    )
    const completo = testes.every((t) => t != null)
    const dorTeste = completo ? maior(testes as number[]) : null
    criterios = [
      tempo,
      ritmo,
      { texto: `Dor até ${limite} nos exercícios`, ok: dorTreino != null && dorTreino <= limite, detalhe: dorTreino == null ? 'sem registro' : `dor ${dorTreino}` },
      {
        texto: `Dor até ${limite} em um agachamento com uma perna só`,
        ok: dorTeste != null && dorTeste <= limite,
        detalhe: dorTeste == null ? 'falta testar' : `dor ${dorTeste}`,
      },
    ]
    pedirTeste = tempo.ok && ritmo.ok && criterios[2].ok && !completo
  } else {
    const daSemana = leituras.filter((l) => l.data >= semana && l.data >= inicio)
    const manhas = new Set(daSemana.filter((l) => l.momento === 'manha').map((l) => l.data)).size
    const pior = maior(daSemana.map((l) => l.dor))
    const suficientes = manhas >= MANHAS_POR_SEMANA && daSemana.some((l) => l.momento === 'durante')
    criterios = [
      tempo,
      ritmo,
      {
        texto: 'Dor abaixo de 5 no treino, 1 hora depois e de manhã',
        ok: suficientes && pior != null && pior < 5,
        detalhe: !suficientes ? `${manhas} de ${MANHAS_POR_SEMANA} manhãs registradas` : `pior: ${pior}`,
      },
      tendenciaSemanal(plano, dados),
    ]
  }

  const faltam = criterios.filter((c) => !c.ok)
  const proxima = fasesDe(plano)[plano.fase]
  return {
    acao: faltam.length === 0 ? 'avancar' : 'manter',
    motivo: faltam.length === 0 ? `Você cumpriu tudo o que esta fase pede. Já pode ir para ${proxima.nome.toLowerCase()}.` : `Para ir para ${proxima.nome.toLowerCase()}:`,
    criterios,
    pedirTeste,
  }
}

/** Dor e rigidez médias não podem subir de uma semana para a outra (Pringels, 2025) */
function tendenciaSemanal(plano: FisioPlano, { checkins, hoje }: Dados): Criterio {
  const texto = 'Dor e rigidez não aumentaram de uma semana para a outra'
  const pernas = pernasDe(plano.lado)
  const meus = checkins.filter((c) => c.tendao === plano.tendao && pernas.includes(c.lado))
  const entre = (de: number, ate: number) => meus.filter((c) => c.data >= addDays(hoje, de) && c.data <= addDays(hoje, ate))
  const valores = (lista: FisioCheckin[], campo: 'dor' | 'rigidez_min') => lista.map((c) => c[campo]).filter((v): v is number => v != null)
  const dor = [valores(entre(-13, -7), 'dor'), valores(entre(-6, 0), 'dor')]
  if (dor.some((v) => v.length === 0)) return { texto, ok: false, detalhe: 'faltam registros da manhã' }
  const rigidez = [valores(entre(-13, -7), 'rigidez_min'), valores(entre(-6, 0), 'rigidez_min')]
  const dorOk = media(dor[1]) <= media(dor[0])
  const rigidezOk = rigidez.some((v) => v.length === 0) || media(rigidez[1]) <= media(rigidez[0])
  return {
    texto,
    ok: dorOk && rigidezOk,
    detalhe: !dorOk || rigidezOk ? `dor média de ${num(media(dor[0]))} para ${num(media(dor[1]))}` : `rigidez de ${num(media(rigidez[0]))} para ${num(media(rigidez[1]))} min`,
  }
}

/** Última carga usada em cada exercício, para já vir preenchida */
export function ultimasCargas(sessoes: FisioSessao[]): Record<string, number> {
  const cargas: Record<string, number> = {}
  for (const s of [...sessoes].sort((a, b) => a.iniciado_em.localeCompare(b.iniciado_em))) {
    for (const i of s.itens) if (i.carga_kg != null) cargas[i.exercicio] = i.carga_kg
  }
  return cargas
}

export interface ItemCheckin {
  tendao: Tendao
  lado: Perna
}

export const itensDoCheckin = (planos: FisioPlano[]): ItemCheckin[] =>
  planos.flatMap((p) => pernasDe(p.lado).map((lado) => ({ tendao: p.tendao, lado })))

export const checkinFeito = (planos: FisioPlano[], checkins: FisioCheckin[], hoje: string) =>
  itensDoCheckin(planos).every((i) => checkins.some((c) => c.data === hoje && c.tendao === i.tendao && c.lado === i.lado && c.dor != null))
