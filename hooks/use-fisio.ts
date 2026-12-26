'use client'

import useSWR from 'swr'
import { createClient } from '@/lib/supabase/client'
import { getUserId } from '@/lib/supabase/get-user-id'
import { addDays, toLocalDateString } from '@/lib/date'
import type { DorSessao, FisioCheckin, FisioPlano, FisioSessao, Lado, LocalDor, Perna, Tendao } from '@/lib/fisio-types'

/** As regras olham no máximo 14 dias; o resto é histórico e última carga usada */
const DIAS_CARREGADOS = 90

interface FisioData {
  planos: FisioPlano[]
  sessoes: FisioSessao[]
  checkins: FisioCheckin[]
}

export interface EscolhaPlano {
  tendao: Tendao
  local_dor: LocalDor | null
  lado: Lado
}

async function requireUserId() {
  const userId = await getUserId()
  if (!userId) throw new Error('Usuário não autenticado')
  return userId
}

/** Erro amigável quando as tabelas do script 012 ainda não existem. */
function friendly(error: { message?: string; code?: string }) {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    const e = new Error('Execute o script scripts/012_fisioterapia.sql no SQL Editor do Supabase para ativar a fisioterapia.')
    e.name = 'MissingMigration'
    return e
  }
  return error instanceof Error ? error : new Error(error.message || 'Erro inesperado')
}

async function fetchFisio(): Promise<FisioData> {
  const userId = await requireUserId()
  const supabase = createClient()
  const desde = addDays(toLocalDateString(), -DIAS_CARREGADOS)
  const [planos, sessoes, checkins] = await Promise.all([
    supabase.from('fisio_planos').select('id, tendao, local_dor, lado, fase, fase_iniciada_em, forca_iniciada_em').eq('user_id', userId),
    supabase
      .from('fisio_sessoes')
      .select('id, data, onde, iniciado_em, finalizado_em, itens, dores, observacao')
      .eq('user_id', userId)
      .gte('data', desde)
      .order('iniciado_em', { ascending: false }),
    supabase.from('fisio_checkins').select('data, tendao, lado, dor, rigidez_min, teste').eq('user_id', userId).gte('data', desde),
  ])
  const erro = planos.error ?? sessoes.error ?? checkins.error
  if (erro) throw friendly(erro)
  return {
    // Patelar primeiro, para a ordem não mudar entre as telas
    planos: ((planos.data ?? []) as FisioPlano[]).sort((a, b) => b.tendao.localeCompare(a.tendao)),
    sessoes: (sessoes.data ?? []) as FisioSessao[],
    checkins: (checkins.data ?? []) as FisioCheckin[],
  }
}

export function useFisio() {
  const { data, error, isLoading, mutate } = useSWR('fisio', fetchFisio, { shouldRetryOnError: false })

  /** Grava os tendões escolhidos. Mudar só a perna mantém a fase; mudar o local da dor recomeça. */
  const salvarPlanos = async (escolhas: EscolhaPlano[]) => {
    const userId = await requireUserId()
    const supabase = createClient()
    const atuais = data?.planos ?? []
    const hoje = toLocalDateString()

    const linhas = escolhas.map((e) => {
      const atual = atuais.find((p) => p.tendao === e.tendao && p.local_dor === e.local_dor)
      return {
        user_id: userId,
        ...e,
        fase: atual?.fase ?? 1,
        fase_iniciada_em: atual?.fase_iniciada_em ?? hoje,
        forca_iniciada_em: atual?.forca_iniciada_em ?? null,
      }
    })
    const { error: upsertError } = await supabase.from('fisio_planos').upsert(linhas, { onConflict: 'user_id,tendao' })
    if (upsertError) throw friendly(upsertError)

    const removidos = atuais.filter((p) => !escolhas.some((e) => e.tendao === p.tendao)).map((p) => p.id)
    if (removidos.length > 0) {
      const { error: deleteError } = await supabase.from('fisio_planos').delete().in('id', removidos)
      if (deleteError) throw friendly(deleteError)
    }
    await mutate()
  }

  const mudarFase = async (plano: FisioPlano, fase: number) => {
    const hoje = toLocalDateString()
    // Entrar na força (subindo ou voltando) recomeça das repetições altas, com carga leve
    const forca_iniciada_em = fase === 1 ? null : fase === 2 ? hoje : (plano.forca_iniciada_em ?? hoje)
    const { error: updateError } = await createClient()
      .from('fisio_planos')
      .update({ fase, fase_iniciada_em: hoje, forca_iniciada_em })
      .eq('id', plano.id)
    if (updateError) throw friendly(updateError)
    await mutate()
  }

  /** Só as colunas enviadas mudam: o teste não apaga a dor da manhã, e vice-versa */
  const salvarCheckin = async (linhas: ({ tendao: Tendao; lado: Perna } & Partial<Pick<FisioCheckin, 'dor' | 'rigidez_min' | 'teste'>>)[]) => {
    const userId = await requireUserId()
    const hoje = toLocalDateString()
    const { error: upsertError } = await createClient()
      .from('fisio_checkins')
      .upsert(
        linhas.map((l) => ({ user_id: userId, data: hoje, ...l })),
        { onConflict: 'user_id,data,tendao,lado', defaultToNull: false },
      )
    if (upsertError) throw friendly(upsertError)
    await mutate()
  }

  const salvarSessao = async (sessao: Omit<FisioSessao, 'id'> & { id: string }) => {
    const userId = await requireUserId()
    // O id vem do aparelho: tentar de novo depois de uma falha de rede não cria uma cópia
    const { error: insertError } = await createClient()
      .from('fisio_sessoes')
      .upsert({ ...sessao, user_id: userId }, { onConflict: 'id' })
    if (insertError) throw friendly(insertError)
    await mutate()
  }

  const salvarDores = async (sessaoId: string, dores: DorSessao[]) => {
    const { error: updateError } = await createClient().from('fisio_sessoes').update({ dores }).eq('id', sessaoId)
    if (updateError) throw friendly(updateError)
    await mutate()
  }

  const excluirSessao = async (sessaoId: string) => {
    const { error: deleteError } = await createClient().from('fisio_sessoes').delete().eq('id', sessaoId)
    if (deleteError) throw friendly(deleteError)
    await mutate()
  }

  return {
    planos: data?.planos ?? [],
    sessoes: data?.sessoes ?? [],
    checkins: data?.checkins ?? [],
    carregado: !!data,
    error: error as Error | undefined,
    isLoading,
    mutate,
    salvarPlanos,
    mudarFase,
    salvarCheckin,
    salvarSessao,
    salvarDores,
    excluirSessao,
  }
}
