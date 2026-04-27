import { create } from 'zustand'
import { apiFetch } from '@/lib/api'

export interface AiInsight {
  summary: string
  strengths: string[]
  weaknesses: string[]
  recommendations: { title: string; description: string; priority: 'high' | 'medium' | 'low' }[]
  technique_suggestions: { name: string; reason: string; drill?: string }[]
  weekly_focus: string
  motivation: string
}

export interface WeeklySummary {
  period: string
  sessions_count: number
  total_duration_minutes: number
  highlights: string[]
  areas_trained: { category: string; count: number }[]
  sparring_record: { wins: number; losses: number; draws: number }
  progress_notes: string
  next_week_plan: string
  coach_message: string
}

export interface InsightsHistoryItem {
  created_at: string
  content: AiInsight & { type: string }
}

interface AiState {
  insights: AiInsight | null
  weeklySummary: WeeklySummary | null
  insightsHistory: InsightsHistoryItem[]
  loadingInsights: boolean
  loadingSummary: boolean
  error: string | null
  lastInsightsGenerated: number | null

  generateInsights: () => Promise<void>
  generateWeeklySummary: () => Promise<void>
  loadLatestSummary: () => Promise<void>
  loadInsightsHistory: () => Promise<void>
  clearError: () => void
}

export const useAiStore = create<AiState>((set) => ({
  insights: null,
  weeklySummary: null,
  insightsHistory: [],
  loadingInsights: false,
  loadingSummary: false,
  error: null,
  lastInsightsGenerated: null,

  generateInsights: async () => {
    set({ loadingInsights: true, error: null })
    try {
      const data = await apiFetch<AiInsight>('/ai/insights', { method: 'POST' })
      set({ insights: data, lastInsightsGenerated: Date.now() })
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to generate insights' })
    } finally {
      set({ loadingInsights: false })
    }
  },

  generateWeeklySummary: async () => {
    set({ loadingSummary: true, error: null })
    try {
      const data = await apiFetch<WeeklySummary>('/ai/weekly-summary')
      set({ weeklySummary: data })
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to generate summary' })
    } finally {
      set({ loadingSummary: false })
    }
  },

  loadLatestSummary: async () => {
    set({ loadingSummary: true, error: null })
    try {
      const data = await apiFetch<WeeklySummary>('/ai/weekly-summary/latest')
      // Validate it's actually a weekly summary (not an insight)
      if (data && data.period && typeof data.sessions_count === 'number') {
        set({ weeklySummary: data })
      } else {
        set({ weeklySummary: null })
      }
    } catch (err) {
      set({ weeklySummary: null })
    } finally {
      set({ loadingSummary: false })
    }
  },

  loadInsightsHistory: async () => {
    try {
      const data = await apiFetch<InsightsHistoryItem[]>('/ai/insights/history')
      set({ insightsHistory: data || [] })
    } catch {
      // Silently fail — history is not critical
    }
  },

  clearError: () => set({ error: null }),
}))
