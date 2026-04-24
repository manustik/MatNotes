import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { GamePlan } from '@/lib/types'

interface GamePlanState {
  plans: GamePlan[]
  loading: boolean

  loadPlans: () => Promise<void>
  createPlan: (name: string, position?: string, notes?: string) => Promise<void>
  updatePlan: (id: string, data: Partial<Pick<GamePlan, 'name' | 'position' | 'notes' | 'sort_order'>>) => Promise<void>
  deletePlan: (id: string) => Promise<void>
  addTechnique: (planId: string, techniqueId: string, priority: number) => Promise<void>
  removeTechnique: (planId: string, techniqueId: string) => Promise<void>
  updatePriority: (planId: string, techniqueId: string, priority: number) => Promise<void>
}

export const useGamePlanStore = create<GamePlanState>((set, get) => ({
  plans: [],
  loading: false,

  loadPlans: async () => {
    set({ loading: true })
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('game_plans')
        .select('*, game_plan_techniques(*, techniques(*))')
        .eq('user_id', user.id)
        .order('sort_order')

      if (error) throw error

      const plans: GamePlan[] = (data ?? []).map((p: any) => ({
        ...p,
        techniques: (p.game_plan_techniques ?? []).map((gpt: any) => ({
          game_plan_id: gpt.game_plan_id,
          technique_id: gpt.technique_id,
          priority: gpt.priority,
          technique: gpt.techniques,
        })),
        game_plan_techniques: undefined,
      }))

      set({ plans })
    } finally {
      set({ loading: false })
    }
  },

  createPlan: async (name, position, notes) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { plans } = get()
    const maxOrder = plans.length > 0 ? Math.max(...plans.map((p) => p.sort_order)) : 0

    const { error } = await supabase
      .from('game_plans')
      .insert({
        user_id: user.id,
        name,
        position: position ?? null,
        notes: notes ?? null,
        sort_order: maxOrder + 1,
      })

    if (error) throw error
    await get().loadPlans()
  },

  updatePlan: async (id, data) => {
    const { error } = await supabase
      .from('game_plans')
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq('id', id)

    if (error) throw error
    await get().loadPlans()
  },

  deletePlan: async (id) => {
    const { error } = await supabase.from('game_plans').delete().eq('id', id)
    if (error) throw error
    set((state) => ({ plans: state.plans.filter((p) => p.id !== id) }))
  },

  addTechnique: async (planId, techniqueId, priority) => {
    const { error } = await supabase
      .from('game_plan_techniques')
      .insert({ game_plan_id: planId, technique_id: techniqueId, priority })

    if (error) throw error
    await get().loadPlans()
  },

  removeTechnique: async (planId, techniqueId) => {
    const { error } = await supabase
      .from('game_plan_techniques')
      .delete()
      .eq('game_plan_id', planId)
      .eq('technique_id', techniqueId)

    if (error) throw error
    await get().loadPlans()
  },

  updatePriority: async (planId, techniqueId, priority) => {
    const { error } = await supabase
      .from('game_plan_techniques')
      .update({ priority })
      .eq('game_plan_id', planId)
      .eq('technique_id', techniqueId)

    if (error) throw error
    await get().loadPlans()
  },
}))
