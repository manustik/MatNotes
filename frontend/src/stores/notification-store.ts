import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

interface Notification {
  id: string
  user_id: string
  type: 'new_follower' | 'like' | 'comment'
  actor_id: string
  target_id: string | null
  read: boolean
  created_at: string
  // Enriched
  actor_name?: string
  actor_username?: string
  actor_avatar?: string
}

interface NotificationStore {
  notifications: Notification[]
  unreadCount: number
  loading: boolean

  loadNotifications: () => Promise<void>
  markRead: (id: string) => Promise<void>
  markAllRead: () => Promise<void>
  refreshUnreadCount: () => Promise<void>
}

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,

  loadNotifications: async () => {
    set({ loading: true })

    const { data } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)

    if (!data) {
      set({ loading: false })
      return
    }

    // Enrich with actor profiles
    const actorIds = [...new Set(data.map((n) => n.actor_id))]
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, display_name, username, avatar_url')
      .in('id', actorIds)

    const profileMap = new Map(profiles?.map((p) => [p.id, p]) ?? [])

    const enriched: Notification[] = data.map((n) => {
      const actor = profileMap.get(n.actor_id)
      return {
        ...n,
        actor_name: actor?.display_name ?? null,
        actor_username: actor?.username ?? null,
        actor_avatar: actor?.avatar_url ?? null,
      }
    })

    set({
      notifications: enriched,
      unreadCount: enriched.filter((n) => !n.read).length,
      loading: false,
    })
  },

  markRead: async (id: string) => {
    await supabase.from('notifications').update({ read: true }).eq('id', id)

    set((s) => ({
      notifications: s.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
      unreadCount: Math.max(0, s.unreadCount - 1),
    }))
  },

  markAllRead: async () => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return

    await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', user.id)
      .eq('read', false)

    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    }))
  },

  refreshUnreadCount: async () => {
    const { count } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('read', false)

    set({ unreadCount: count ?? 0 })
  },
}))
