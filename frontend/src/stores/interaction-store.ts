import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth-store'

interface Comment {
  id: string
  user_id: string
  session_id: string
  content: string
  created_at: string
  display_name?: string
  username?: string
  avatar_url?: string
}

interface InteractionStore {
  likedSessions: Record<string, boolean>
  likeCounts: Record<string, number>
  comments: Record<string, Comment[]>

  likeSession: (sessionId: string) => Promise<void>
  unlikeSession: (sessionId: string) => Promise<void>
  checkLiked: (sessionId: string) => Promise<void>
  loadComments: (sessionId: string) => Promise<void>
  addComment: (sessionId: string, content: string) => Promise<void>
  deleteComment: (commentId: string, sessionId: string) => Promise<void>
}

export const useInteractionStore = create<InteractionStore>((set, get) => ({
  likedSessions: {},
  likeCounts: {},
  comments: {},

  likeSession: async (sessionId: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return

    // Optimistic
    set((s) => ({
      likedSessions: { ...s.likedSessions, [sessionId]: true },
      likeCounts: { ...s.likeCounts, [sessionId]: (s.likeCounts[sessionId] ?? 0) + 1 },
    }))

    const { error } = await supabase
      .from('likes')
      .insert({ user_id: user.id, session_id: sessionId })

    if (error) {
      set((s) => ({
        likedSessions: { ...s.likedSessions, [sessionId]: false },
        likeCounts: { ...s.likeCounts, [sessionId]: (s.likeCounts[sessionId] ?? 1) - 1 },
      }))
    }
  },

  unlikeSession: async (sessionId: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return

    set((s) => ({
      likedSessions: { ...s.likedSessions, [sessionId]: false },
      likeCounts: { ...s.likeCounts, [sessionId]: Math.max(0, (s.likeCounts[sessionId] ?? 1) - 1) },
    }))

    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', user.id)
      .eq('session_id', sessionId)

    if (error) {
      set((s) => ({
        likedSessions: { ...s.likedSessions, [sessionId]: true },
        likeCounts: { ...s.likeCounts, [sessionId]: (s.likeCounts[sessionId] ?? 0) + 1 },
      }))
    }
  },

  checkLiked: async (sessionId: string) => {
    const user = useAuthStore.getState().user
    if (!user) return

    const { count } = await supabase
      .from('likes')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('session_id', sessionId)

    set((s) => ({
      likedSessions: { ...s.likedSessions, [sessionId]: (count ?? 0) > 0 },
    }))
  },

  loadComments: async (sessionId: string) => {
    const { data } = await supabase
      .from('comments')
      .select('id, user_id, session_id, content, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })

    if (!data) return

    // Fetch user profiles for comments
    const userIds = [...new Set(data.map((c) => c.user_id))]
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, display_name, username, avatar_url')
      .in('id', userIds)

    const profileMap = new Map(profiles?.map((p) => [p.id, p]) ?? [])

    const enriched: Comment[] = data.map((c) => {
      const p = profileMap.get(c.user_id)
      return {
        ...c,
        display_name: p?.display_name ?? null,
        username: p?.username ?? null,
        avatar_url: p?.avatar_url ?? null,
      }
    })

    set((s) => ({ comments: { ...s.comments, [sessionId]: enriched } }))
  },

  addComment: async (sessionId: string, content: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return

    const { error } = await supabase
      .from('comments')
      .insert({ user_id: user.id, session_id: sessionId, content })

    if (!error) {
      await get().loadComments(sessionId)
    }
  },

  deleteComment: async (commentId: string, sessionId: string) => {
    await supabase.from('comments').delete().eq('id', commentId)
    set((s) => ({
      comments: {
        ...s.comments,
        [sessionId]: (s.comments[sessionId] ?? []).filter((c) => c.id !== commentId),
      },
    }))
  },
}))
