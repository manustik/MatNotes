import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { BeltCurriculumEntry, BeltRank } from '@/lib/types'

interface CurriculumState {
  progress: BeltCurriculumEntry[]
  loading: boolean

  loadProgress: (beltLevel?: BeltRank) => Promise<void>
  toggleComplete: (techniqueId: string, beltLevel: BeltRank) => Promise<void>
  getCompletionRate: (beltLevel: BeltRank) => number
}

export const useCurriculumStore = create<CurriculumState>((set, get) => ({
  progress: [],
  loading: false,

  loadProgress: async (beltLevel) => {
    set({ loading: true })
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      let query = supabase
        .from('belt_curriculum_progress')
        .select('*')
        .eq('user_id', user.id)

      if (beltLevel) {
        query = query.eq('belt_level', beltLevel)
      }

      const { data, error } = await query
      if (error) throw error

      if (beltLevel) {
        // Merge: keep entries from other belts, replace this belt's entries
        set((state) => ({
          progress: [
            ...state.progress.filter((p) => p.belt_level !== beltLevel),
            ...(data ?? []),
          ],
        }))
      } else {
        set({ progress: data ?? [] })
      }
    } finally {
      set({ loading: false })
    }
  },

  toggleComplete: async (techniqueId, beltLevel) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const existing = get().progress.find(
      (p) => p.technique_id === techniqueId && p.belt_level === beltLevel
    )

    if (existing) {
      const newCompleted = !existing.completed
      const { error } = await supabase
        .from('belt_curriculum_progress')
        .update({
          completed: newCompleted,
          completed_at: newCompleted ? new Date().toISOString() : null,
        })
        .eq('id', existing.id)

      if (error) throw error

      set((state) => ({
        progress: state.progress.map((p) =>
          p.id === existing.id
            ? { ...p, completed: newCompleted, completed_at: newCompleted ? new Date().toISOString() : null }
            : p
        ),
      }))
    } else {
      const { data, error } = await supabase
        .from('belt_curriculum_progress')
        .insert({
          user_id: user.id,
          technique_id: techniqueId,
          belt_level: beltLevel,
          completed: true,
          completed_at: new Date().toISOString(),
        })
        .select()
        .single()

      if (error) throw error
      set((state) => ({ progress: [...state.progress, data] }))
    }
  },

  getCompletionRate: (beltLevel) => {
    const { progress } = get()
    const beltEntries = progress.filter((p) => p.belt_level === beltLevel)
    if (beltEntries.length === 0) return 0
    const completed = beltEntries.filter((p) => p.completed).length
    return Math.round((completed / beltEntries.length) * 100)
  },
}))
