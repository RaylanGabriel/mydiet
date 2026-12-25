/** Confete em CSS para o fim do treino. Some sozinho e não aparece com "reduzir movimento". */
const CORES = ['bg-amber-400', 'bg-primary-foreground', 'bg-chart-2', 'bg-chart-3', 'bg-chart-5']

const PEDACOS = Array.from({ length: 18 }, (_, i) => {
  const angulo = (i / 18) * Math.PI * 2
  const distancia = 80 + ((i * 37) % 60)
  return {
    x: Math.round(Math.cos(angulo) * distancia * 1.3),
    y: Math.round(Math.sin(angulo) * distancia * 0.7),
    giro: (i % 2 ? 1 : -1) * (120 + ((i * 53) % 200)),
    cor: CORES[i % CORES.length],
  }
})

export function Confetti() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {PEDACOS.map((p, i) => (
        <span
          key={i}
          className={`confete absolute h-2.5 w-1.5 rounded-[2px] ${p.cor}`}
          style={{ '--x': `${p.x}px`, '--y': `${p.y}px`, '--giro': `${p.giro}deg` } as React.CSSProperties}
        />
      ))}
    </span>
  )
}
