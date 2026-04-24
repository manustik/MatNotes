import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Technique, TechniqueCategory } from '@/lib/types'

interface TechniqueState {
  techniques: Technique[]
  loaded: boolean
  loadTechniques: () => Promise<void>
  byCategory: (category: TechniqueCategory) => Technique[]
}

export const useTechniqueStore = create<TechniqueState>((set, get) => ({
  techniques: [],
  loaded: false,

  loadTechniques: async () => {
    if (get().loaded) return
    const { data, error } = await supabase
      .from('techniques')
      .select('*')
      .order('category')
      .order('name')

    if (error) throw error
    set({ techniques: data ?? [], loaded: true })
  },

  byCategory: (category) => get().techniques.filter((t) => t.category === category),
}))
