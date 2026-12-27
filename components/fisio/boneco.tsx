'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { movimentoDe } from '@/lib/boneco/movimentos'
import type { Palco, Regiao } from '@/lib/boneco/palco'
import { emDemonstracao, nivelDemonstracao, nivelMovimento, type Andamento } from '@/lib/fisio-andamento'
import type { Perna } from '@/lib/fisio-types'
import { cn } from '@/lib/utils'

/** Velocidade máxima do boneco, em movimentos por segundo. Só aparece ao pular de posição, como em "Parar série". */
const PRESSA = 1.4

/** Boneco à esquerda, tempo à direita. Se o 3D não abrir, avisa em `onFalha`. */
export function Boneco({
  andamento,
  children,
  className,
  onFalha,
}: {
  andamento: Andamento
  children: ReactNode
  className?: string
  onFalha: () => void
}) {
  const quadro = useRef<HTMLDivElement>(null)
  const areaCorpo = useRef<HTMLDivElement>(null)
  const areaLupa = useRef<HTMLDivElement>(null)
  const atual = useRef(andamento)
  const falhar = useRef(onFalha)
  useEffect(() => {
    atual.current = andamento
    falhar.current = onFalha
  })

  const { ex } = andamento.passos[andamento.indice]
  const temLupa = !!movimentoDe(ex.id)?.lupa

  useEffect(() => {
    const el = quadro.current
    if (!el) return
    let palco: Palco | null = null
    let desmontado = false
    let pedido = 0
    const observador = new ResizeObserver(medir)
    const semAnimacao = window.matchMedia('(prefers-reduced-motion: reduce)')

    function medir() {
      if (!palco || !el || !areaCorpo.current) return
      const pai = el.getBoundingClientRect()
      const regiao = (alvo: HTMLElement): Regiao => {
        const r = alvo.getBoundingClientRect()
        return { x: r.left - pai.left, y: r.top - pai.top, largura: r.width, altura: r.height }
      }
      palco.redimensionar(pai.width, pai.height, regiao(areaCorpo.current), areaLupa.current ? regiao(areaLupa.current) : null)
    }

    let chave = ''
    let nivel = 0
    let ultimo = 0
    let inicioDemo = 0
    let etapa = ''
    function quadroNovo(t: number) {
      pedido = requestAnimationFrame(quadroNovo)
      if (!palco) return
      const a = atual.current
      const passo = a.passos[a.indice]
      const movimento = movimentoDe(passo.ex.id)
      if (!movimento) return

      if (a.etapa !== etapa) {
        etapa = a.etapa
        inicioDemo = t
      }
      const mover = !semAnimacao.matches
      const alvo = mover && emDemonstracao(a) ? nivelDemonstracao(passo.ex, t - inicioDemo) : nivelMovimento(a, Date.now(), mover)

      const chaveNova = `${passo.ex.id}-${passo.perna}`
      if (chaveNova !== chave) {
        chave = chaveNova
        const lados: Perna[] = passo.perna ? [passo.perna] : a.itens.filter((i) => i.tendao === passo.ex.tendao).map((i) => i.lado)
        palco.mostrar(movimento, passo.ex.tendao, lados, passo.perna)
        nivel = alvo
        medir()
      }
      // Os saltos já têm a velocidade certa
      const limite = mover && passo.ex.tipo !== 'impulsao' ? (PRESSA * (t - ultimo)) / 1000 : 1
      ultimo = t
      nivel += Math.min(limite, Math.max(-limite, alvo - nivel))
      palco.posicionar(nivel)
    }

    import('@/lib/boneco/palco')
      .then((m) => m.Palco.criar(el))
      .then((novo) => {
        if (desmontado) return novo.fechar()
        palco = novo
        observador.observe(el)
        pedido = requestAnimationFrame(quadroNovo)
      })
      .catch((error) => {
        if (desmontado) return
        console.error('Falha ao abrir o boneco 3D', error)
        falhar.current()
      })

    return () => {
      desmontado = true
      cancelAnimationFrame(pedido)
      observador.disconnect()
      palco?.fechar()
    }
  }, [])

  return (
    <div className={cn('relative grid h-88 grid-cols-[5fr_4fr] overflow-hidden rounded-3xl border-2', className)}>
      <div ref={quadro} className={cn('absolute inset-0 transition-opacity duration-500', andamento.etapa === 'descanso' && 'opacity-45')} role="img" aria-label={`Boneco mostrando o exercício ${ex.nome}`} />
      <div ref={areaCorpo} className="pointer-events-none" />
      <div className="relative flex min-w-0 flex-col items-center justify-evenly gap-2 py-4 pr-4 text-center">
        {emDemonstracao(andamento) && (
          <span className="absolute inset-x-0 top-4 pr-4 text-xs font-medium text-muted-foreground">Demonstração</span>
        )}
        {children}
        {temLupa && <div ref={areaLupa} className="pointer-events-none aspect-square w-32 max-w-full" aria-hidden="true" />}
      </div>
    </div>
  )
}
