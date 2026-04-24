import type { Session, TechniqueCategory } from '@/lib/types'
import { CATEGORY_LABELS } from '@/lib/types'

export interface WeaknessInsight {
  type: 'submission_defense' | 'neglected_category' | 'training_balance' | 'improvement'
  title: string
  description: string
  severity: 'info' | 'warning' | 'positive'
}

export function detectWeaknesses(sessions: Session[]): WeaknessInsight[] {
  if (sessions.length === 0) return []

  const insights: WeaknessInsight[] = []

  // 1. Count techniques by category to find neglected areas
  const categoryCount = new Map<TechniqueCategory, number>()
  let totalTechniques = 0

  for (const session of sessions) {
    for (const technique of session.techniques ?? []) {
      const cat = technique.category as TechniqueCategory
      categoryCount.set(cat, (categoryCount.get(cat) ?? 0) + 1)
      totalTechniques++
    }
  }

  // 2. Find neglected categories (< 5% usage)
  if (totalTechniques > 0) {
    const allCategories: TechniqueCategory[] = ['guard', 'passes', 'sweeps', 'takedowns', 'submissions', 'escapes', 'positions', 'transitions']
    for (const cat of allCategories) {
      const count = categoryCount.get(cat) ?? 0
      const pct = (count / totalTechniques) * 100
      if (pct < 5) {
        insights.push({
          type: 'neglected_category',
          title: `${CATEGORY_LABELS[cat]} needs attention`,
          description: count === 0
            ? `You haven't trained any ${CATEGORY_LABELS[cat].toLowerCase()} techniques. Consider adding them to your sessions.`
            : `${CATEGORY_LABELS[cat]} makes up only ${pct.toFixed(0)}% of your training. Try dedicating more time to it.`,
          severity: 'warning',
        })
      }
    }
  }

  // 3. Check session type distribution (by technique category dominance)
  if (totalTechniques > 0) {
    for (const [cat, count] of categoryCount.entries()) {
      const pct = (count / totalTechniques) * 100
      if (pct > 80) {
        insights.push({
          type: 'training_balance',
          title: 'Training is heavily focused',
          description: `Over 80% of your training is ${CATEGORY_LABELS[cat]}. Consider adding more variety to become well-rounded.`,
          severity: 'warning',
        })
      }
    }
  }

  // 4. Rating trend analysis
  const ratedSessions = sessions
    .filter((s) => s.rating != null)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  if (ratedSessions.length >= 4) {
    const half = Math.floor(ratedSessions.length / 2)
    const firstHalf = ratedSessions.slice(0, half)
    const secondHalf = ratedSessions.slice(half)

    const avgFirst = firstHalf.reduce((s, r) => s + (r.rating ?? 0), 0) / firstHalf.length
    const avgSecond = secondHalf.reduce((s, r) => s + (r.rating ?? 0), 0) / secondHalf.length

    if (avgSecond > avgFirst + 0.5) {
      insights.push({
        type: 'improvement',
        title: 'Your ratings are improving',
        description: `Your average rating went from ${avgFirst.toFixed(1)} to ${avgSecond.toFixed(1)}. Great progress — keep it up!`,
        severity: 'positive',
      })
    }
  }

  // Sort by severity: warning first, then info, then positive
  const severityOrder: Record<string, number> = { warning: 0, info: 1, positive: 2 }
  insights.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity])

  return insights
}
