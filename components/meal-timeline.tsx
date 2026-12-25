'use client'

import { MealCard } from '@/components/meal-card'
import type { MealWithItems } from '@/hooks/use-meals'

interface MealTimelineProps {
  meals: MealWithItems[]
  onToggleComplete: (mealId: string, completed: boolean) => void
  onSelectOption: (itemId: string, optionId: string) => void
  onDelete: (mealId: string) => Promise<void>
}

export function MealTimeline({ meals, ...actions }: MealTimelineProps) {
  return (
    <ul className="space-y-2.5">
      {meals.map((meal) => (
        <li key={meal.id}>
          <MealCard meal={meal} {...actions} />
        </li>
      ))}
    </ul>
  )
}
