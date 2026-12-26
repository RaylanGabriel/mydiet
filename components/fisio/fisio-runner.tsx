'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Coffee, Pause, Play, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Boneco } from '@/components/fisio/boneco'
import { ExerciseInfo } from '@/components/fisio/exercise-info'
import { PainLegend, PainScale } from '@/components/fisio/pain-scale'
import { useFisio } from '@/hooks/use-fisio'
import { useTelaAcesa } from '@/hooks/use-tela-acesa'
import { movimentoDe } from '@/lib/boneco/movimentos'
import { LIMITE_DOR } from '@/lib/fisio'
import {
  apagarAndamento,
  comecar,
  encerrar,
  itensFeitos,
  passarTempo,
  passoTemTempo,
  pausado,
  pausar,
  posicaoRitmo,
  pularExercicio,
  restanteMs,
  retomar,
  salvarAndamento,
  terminarSerie,
  type Andamento,
  type Parte,
} from '@/lib/fisio-andamento'
import { nomeCurto, type DorSessao } from '@/lib/fisio-types'
import { liberarSom, tocar } from '@/lib/sinal-sonoro'
import { formatDuration } from '@/lib/workout-types'
import { cn } from '@/lib/utils'

/** Sem atualizar por mais que isso, o celular dormiu: pausa em vez de contar uma série que ninguém fez */
const CONGELOU_MS = 10_000

const NOME_PARTE: Record<Parte, string> = { sobe: 'Suba', segura: 'Segure', desce: 'Desça' }
const BOTAO = 'h-14 rounded-xl text-base'

export function FisioRunner({ inicial }: { inicial: Andamento }) {
  const router = useRouter()
  const [a, setA] = useState(inicial)
  const [agora, setAgora] = useState(() => Date.now())
  const [sair, setSair] = useState(false)
  const [resultado, setResultado] = useState<DorSessao[] | null>(null)
  /** O celular não abriu o 3D: volta ao círculo com o tempo */
  const [semBoneco, setSemBoneco] = useState(false)
  /** Depois de salvar ou descartar, nada mais pode regravar o progresso */
  const acabou = useRef(false)

  const passo = a.passos[a.indice]
  const { ex } = passo
  const correndo = a.fimEm != null
  const parada = pausado(a)
  useTelaAcesa(a.etapa !== 'fim')

  useEffect(() => {
    if (!acabou.current) salvarAndamento(a)
  }, [a])

  useEffect(() => {
    if (!correndo) return
    let ultimo = Date.now()
    const interval = setInterval(() => {
      const t = Date.now()
      const antes = ultimo
      ultimo = t
      setAgora(t)
      setA((atual) => (t - antes > CONGELOU_MS ? pausar(atual, antes) : passarTempo(atual, t)))
    }, 100)
    return () => clearInterval(interval)
  }, [correndo])

  // Sons ao trocar de etapa
  const etapaAnterior = useRef(a.etapa)
  useEffect(() => {
    const antes = etapaAnterior.current
    etapaAnterior.current = a.etapa
    if (antes === a.etapa) return
    if (antes === 'fazendo') tocar('parar')
    else if (a.etapa === 'fazendo' || antes === 'descanso') tocar('comecar')
  }, [a.etapa])

  const segundos = Math.ceil(restanteMs(a, agora) / 1000)
  const contando = correndo && (a.etapa === 'descanso' || a.etapa === 'preparo') && segundos >= 1 && segundos <= 3
  useEffect(() => {
    if (contando) tocar('contagem')
  }, [contando, segundos])

  const ritmo = posicaoRitmo(a, agora)
  const parte = correndo ? ritmo?.parte : undefined
  const parteAnterior = useRef<Parte | undefined>(undefined)
  useEffect(() => {
    // A primeira parte já começa com o som de início da série
    if (parte && parteAnterior.current) tocar(parte)
    parteAnterior.current = parte
  }, [parte])

  const agir = (acao: (a: Andamento, agora: number) => Andamento) => {
    liberarSom()
    const t = Date.now()
    setAgora(t)
    setA((atual) => acao(atual, t))
  }

  const descartar = () => {
    acabou.current = true
    apagarAndamento()
    router.push('/treinos/fisio')
  }

  if (resultado) return <Resultado dores={resultado} />

  const total = a.passos.filter((p, i) => !a.pulados.includes(p.ex.id) || a.feitos.some((f) => f.indice === i)).length
  const progresso = a.etapa === 'fim' ? 100 : Math.round((a.feitos.length / Math.max(1, total)) * 100)
  const perna = passo.perna && `perna ${passo.perna === 'direito' ? 'direita' : 'esquerda'}`
  const descansando = a.etapa === 'descanso'
  const rotulo = parada ? 'Pausado' : { pronto: 'Quando estiver pronto', preparo: 'Fique na posição', fazendo: 'Agora', descanso: '', fim: '' }[a.etapa]
  const detalhes = (
    <>
      {perna && <span className="font-semibold">{perna}, </span>}
      {ex.series > 1 ? `série ${passo.serie} de ${ex.series}` : 'uma vez'}
      {ex.repeticoes ? `, ${ex.repeticoes} repetições` : ''}
    </>
  )

  const comBoneco = !semBoneco && !!movimentoDe(ex.id)
  const moldura = descansando
    ? 'border-warning bg-warning/15'
    : a.etapa === 'fazendo' && !parada
      ? 'border-primary bg-primary/10'
      : 'border-border bg-card'
  const tempo = (
    <div className="flex flex-col items-center" role="timer">
      {ritmo ? (
        <>
          <span className="text-3xl font-bold text-foreground">{NOME_PARTE[ritmo.parte]}</span>
          <span className="font-mono text-6xl font-bold tabular-nums text-foreground">{ritmo.segundo}</span>
          <span className="text-sm tabular-nums text-muted-foreground">
            repetição {ritmo.repeticao} de {ex.repeticoes}
          </span>
        </>
      ) : correndo || parada ? (
        <>
          <span className="text-2xl font-bold text-foreground">
            {descansando ? 'Descanse' : a.etapa === 'preparo' ? 'Prepare-se' : 'Segure'}
          </span>
          <span className={cn('font-mono font-bold tabular-nums text-foreground', segundos >= 60 ? 'text-5xl' : 'text-6xl')}>
            {segundos >= 60 ? formatDuration(segundos) : segundos}
          </span>
          {descansando && <span className="text-sm text-muted-foreground">para a próxima série</span>}
        </>
      ) : (
        <span className="text-4xl font-bold tabular-nums text-foreground">
          {ex.segundos ? `${ex.segundos} s` : ex.repeticoes ? `${ex.repeticoes}×` : 'Livre'}
        </span>
      )}
    </div>
  )

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-safe z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg flex-col gap-2 px-4 py-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="-ml-2 size-11 text-muted-foreground"
              onClick={() => (a.feitos.length > 0 ? setSair(true) : descartar())}
              aria-label="Sair da sessão"
            >
              <X className="size-5" />
            </Button>
            <h1 className="min-w-0 flex-1 truncate font-semibold text-foreground">Fisioterapia</h1>
            <p className="text-sm tabular-nums text-muted-foreground">
              {a.feitos.length} de {total} séries
            </p>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={progresso}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso da sessão"
          >
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progresso}%` }} />
          </div>
        </div>
      </header>

      {a.etapa === 'fim' ? (
        <Registro
          andamento={a}
          onSalvo={(dores) => {
            acabou.current = true
            apagarAndamento()
            setResultado(dores)
            window.scrollTo({ top: 0 })
          }}
          onDescartar={() => setSair(true)}
        />
      ) : (
        <main className="flex-1 px-4 py-6">
          <div className="mx-auto flex max-w-lg flex-col gap-6">
            <div className="text-center" role="status">
              {descansando ? (
                <>
                  <h2 className="inline-flex items-center gap-2 rounded-full bg-warning px-4 py-1.5 text-xl font-bold text-warning-foreground">
                    <Coffee className="size-5" aria-hidden="true" />
                    {parada ? 'Descanso pausado' : 'Descanso'}
                  </h2>
                  <p className="mt-3 text-balance text-foreground">
                    A seguir: <span className="font-semibold">{ex.nome}</span>
                  </p>
                  <p className="text-sm text-muted-foreground first-letter:uppercase">{detalhes}</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-muted-foreground">{rotulo}</p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-balance text-foreground">{ex.nome}</h2>
                  <p className="mt-1 text-foreground first-letter:uppercase">{detalhes}</p>
                </>
              )}
            </div>

            {comBoneco ? (
              <Boneco andamento={a} className={cn('transition-colors', moldura)} onFalha={() => setSemBoneco(true)}>
                {tempo}
              </Boneco>
            ) : (
              <div className={cn('mx-auto flex size-56 items-center justify-center rounded-full border-8 text-center transition-colors', moldura)}>
                {tempo}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {parada ? (
                <Button size="lg" className={BOTAO} onClick={() => agir(retomar)}>
                  <Play className="size-5" aria-hidden="true" />
                  Continuar
                </Button>
              ) : a.etapa === 'pronto' ? (
                <Button size="lg" className={BOTAO} onClick={() => agir(comecar)}>
                  <Play className="size-5" aria-hidden="true" />
                  Começar
                </Button>
              ) : a.etapa === 'fazendo' && !passoTemTempo(passo) ? (
                <Button size="lg" className={BOTAO} onClick={() => agir(terminarSerie)}>
                  Terminei
                </Button>
              ) : (
                <div className={cn('grid gap-2', a.etapa !== 'preparo' && 'grid-cols-2')}>
                  <Button size="lg" variant="secondary" className={BOTAO} onClick={() => agir(pausar)}>
                    <Pause className="size-5" aria-hidden="true" />
                    Pausar
                  </Button>
                  {a.etapa === 'fazendo' && (
                    <Button size="lg" variant="secondary" className={BOTAO} onClick={() => agir(terminarSerie)}>
                      Parar série
                    </Button>
                  )}
                  {descansando && (
                    <Button size="lg" variant="secondary" className={BOTAO} onClick={() => agir(comecar)}>
                      Já descansei
                    </Button>
                  )}
                </div>
              )}
              <p className="text-center text-sm text-pretty text-muted-foreground">
                Dor acima de {LIMITE_DOR[ex.tendao]} neste tendão?{' '}
                <button
                  type="button"
                  className="min-h-9 font-medium text-foreground underline underline-offset-2"
                  onClick={() => agir(pularExercicio)}
                >
                  Pular este exercício
                </button>
              </p>
            </div>

            <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4" aria-label="Como fazer">
              {ex.comCarga && (
                <label className="flex items-center justify-between gap-3 text-sm font-medium text-card-foreground">
                  Carga usada (kg)
                  <Input
                    inputMode="decimal"
                    className="h-11 w-28 text-center text-base"
                    placeholder="Sem peso"
                    value={a.cargas[ex.id] ?? ''}
                    onChange={(e) => {
                      const valor = e.target.value
                      setA((atual) => ({ ...atual, cargas: { ...atual.cargas, [ex.id]: valor } }))
                    }}
                  />
                </label>
              )}
              <ExerciseInfo ex={ex} />
            </section>
          </div>
        </main>
      )}

      <AlertDialog open={sair} onOpenChange={setSair}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sair da sessão?</AlertDialogTitle>
            <AlertDialogDescription>
              Você fez {a.feitos.length} {a.feitos.length === 1 ? 'série' : 'séries'}. Descartar apaga esse registro.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            {a.etapa !== 'fim' && (
              <Button
                className="h-11"
                onClick={() => {
                  setSair(false)
                  setA(encerrar)
                }}
              >
                Encerrar e salvar o que fiz
              </Button>
            )}
            <Button
              variant="secondary"
              className="h-11"
              onClick={() => {
                salvarAndamento(pausar(a, Date.now()))
                acabou.current = true
                router.push('/treinos/fisio')
              }}
            >
              Continuar depois
            </Button>
            <Button variant="outline" className="h-11 text-destructive" onClick={descartar}>
              Descartar sessão
            </Button>
            <AlertDialogCancel className="h-11">Voltar</AlertDialogCancel>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** Dor durante a sessão, por tendão e perna. É o que decide a próxima. */
function Registro({
  andamento,
  onSalvo,
  onDescartar,
}: {
  andamento: Andamento
  onSalvo: (dores: DorSessao[]) => void
  onDescartar: () => void
}) {
  const { salvarSessao } = useFisio()
  const [notas, setNotas] = useState<Record<string, number>>({})
  const [observacao, setObservacao] = useState('')
  const [salvando, setSalvando] = useState(false)

  const feitos = itensFeitos(andamento)
  // Um exercício pulado por dor também precisa da nota
  const pulados = andamento.passos.filter((p) => andamento.pulados.includes(p.ex.id)).map((p) => p.ex.tendao)
  const tendoes = new Set([...feitos.map((i) => i.tendao), ...pulados])
  const itens = andamento.itens.filter((i) => tendoes.has(i.tendao))
  const chave = (i: (typeof itens)[number]) => `${i.tendao}-${i.lado}`
  const completo = itens.length > 0 && itens.every((i) => notas[chave(i)] != null)

  const salvar = async () => {
    const dores = itens.map((i) => ({ tendao: i.tendao, lado: i.lado, durante: notas[chave(i)] }))
    setSalvando(true)
    try {
      await salvarSessao({
        id: andamento.id,
        data: andamento.data,
        onde: andamento.onde,
        iniciado_em: andamento.iniciado_em,
        finalizado_em: new Date(andamento.feitos.at(-1)?.fim ?? andamento.salvoEm).toISOString(),
        itens: feitos,
        dores,
        observacao: observacao.trim() || null,
      })
      onSalvo(dores)
    } catch (error) {
      console.error('Falha ao salvar a sessão de fisioterapia', error)
      toast.error('Não foi possível salvar a sessão', {
        description: 'Ela continua guardada neste aparelho. Tente novamente.',
      })
      setSalvando(false)
    }
  }

  return (
    <main className="flex-1 px-4 py-6">
      <div className="mx-auto flex max-w-lg flex-col gap-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Quanto doeu durante o exercício?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Marque o pior momento. Essa nota define a próxima sessão.</p>
        </div>
        <PainLegend />
        {itens.map((i) => (
          <PainScale
            key={chave(i)}
            label={nomeCurto(i.tendao, i.lado)}
            value={notas[chave(i)] ?? null}
            onChange={(v) => setNotas((n) => ({ ...n, [chave(i)]: v }))}
          />
        ))}
        <label className="flex flex-col gap-2 text-sm font-medium text-foreground">
          Observação (opcional)
          <Textarea
            maxLength={500}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            className="text-base font-normal"
          />
        </label>
        <div className="flex flex-col gap-2">
          <Button size="lg" className="h-12 rounded-xl text-base" disabled={!completo || salvando} onClick={salvar}>
            {salvando && <Spinner className="size-4" />}
            Salvar sessão
          </Button>
          <Button variant="ghost" className="h-11" onClick={onDescartar} disabled={salvando}>
            Sair sem salvar
          </Button>
        </div>
      </div>
    </main>
  )
}

function Resultado({ dores }: { dores: DorSessao[] }) {
  const router = useRouter()
  const acima = dores.filter((d) => d.durante > LIMITE_DOR[d.tendao])
  return (
    <main className="flex flex-1 flex-col justify-center px-4 py-10">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-balance text-foreground">Sessão salva</h1>
          <p className="mt-2 text-pretty text-muted-foreground">
            {acima.length === 0
              ? 'A dor ficou dentro do limite. Se ela passar em até 24 horas, a carga está certa.'
              : `A dor passou do limite: ${acima.map((d) => nomeCurto(d.tendao, d.lado)).join(', ')}. Na próxima, use menos carga ou desça menos.`}
          </p>
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-foreground">
          <li>Daqui a 1 hora, volte e anote como ficou.</li>
          <li>Amanhã ao acordar, responda à pergunta da manhã.</li>
          <li>Se quiser aliviar a dor, use o cronômetro de gelo na área de fisioterapia.</li>
        </ul>
        <Button size="lg" className="h-12 rounded-xl text-base" onClick={() => router.push('/treinos/fisio')}>
          Voltar para a fisioterapia
        </Button>
      </div>
    </main>
  )
}
