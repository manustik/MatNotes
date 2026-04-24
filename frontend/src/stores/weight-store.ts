import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { WeightEntry } from '@/lib/types'

interface WeightState {
  entries: WeightEntry[]
  loading: boolean
  loadEntries: () => Promise<void>
  addEntry: (weight_kg: number, date?: string, notes?: string) => Promise<void>
  deleteEntry: (id: string) => Promise<void>
}

export const useWeightStore = create<WeightState>((set) => ({
  entries: [],
  loading: false,

  loadEntries: async () => {
    set({ loading: true })
    try {
      const { data, error } = await supabase
        .from('weight_entries')
        .select('*')
        .order('date', { ascending: false })
        .limit(100)

      if (error) throw error
      set({ entries: (data ?? []) as WeightEntry[] })
    } finally {
      set({ loading: false })
    }
  },

  addEntry: async (weight_kg, date?, notes?) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data, error } = await supabase
      .from('weight_entries')
      .insert({
        user_id: user.id,
        weight_kg,
        date: date || new Date().toISOString().split('T')[0],
        notes: notes || null,
      })
      .select()
      .single()

    if (error) throw error
    set((state) => ({ entries: [data as WeightEntry, ...state.entries] }))
  },

  deleteEntry: async (id) => {
    const { error } = await supabase.from('weight_entries').delete().eq('id', id)
    if (error) throw error
    set((state) => ({ entries: state.entries.filter((e) => e.id !== id) }))
  },
}))
