import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

interface ModerationStore {
  blockedUsers: Set<string>

  loadBlockedUsers: () => Promise<void>
  blockUser: (userId: string) => Promise<boolean>
  unblockUser: (userId: string) => Promise<boolean>
  reportContent: (targetType: 'user' | 'session' | 'comment', targetId: string, reason: string) => Promise<boolean>
}

export const useModerationStore = create<ModerationStore>((set, get) => ({
  blockedUsers: new Set(),

  loadBlockedUsers: async () => {
    const { data } = await supabase
      .from('blocks')
      .select('blocked_id')

    if (data) {
      set({ blockedUsers: new Set(data.map((b) => b.blocked_id)) })
    }
  },

  blockUser: async (userId: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return false

    const { error } = await supabase
      .from('blocks')
      .insert({ blocker_id: user.id, blocked_id: userId })

    if (error) return false

    set((s) => {
      const updated = new Set(s.blockedUsers)
      updated.add(userId)
      return { blockedUsers: updated }
    })
    return true
  },

  unblockUser: async (userId: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return false

    const { error } = await supabase
      .from('blocks')
      .delete()
      .eq('blocker_id', user.id)
      .eq('blocked_id', userId)

    if (error) return false

    set((s) => {
      const updated = new Set(s.blockedUsers)
      updated.delete(userId)
      return { blockedUsers: updated }
    })
    return true
  },

  reportContent: async (targetType, targetId, reason) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return false

    const { error } = await supabase
      .from('reports')
      .insert({
        reporter_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reason,
      })

    return !error
  },
}))
