'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const ABAS = [
  { href: '/treinos', label: 'Musculação' },
  { href: '/treinos/fisio', label: 'Fisioterapia' },
]

export function TreinosTabs() {
  const pathname = usePathname()
  return (
    <nav aria-label="Tipo de treino" className="px-4 pt-4">
      <div className="mx-auto grid max-w-lg grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {ABAS.map((aba) => {
          const ativa = pathname === aba.href
          return (
            <Link
              key={aba.href}
              href={aba.href}
              replace
              aria-current={ativa ? 'page' : undefined}
              className={cn(
                'flex h-10 items-center justify-center rounded-lg text-sm font-medium transition-colors',
                ativa ? 'bg-card text-card-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {aba.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
