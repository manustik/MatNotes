import { create } from 'zustand'
import type { User, Session as SupabaseSession } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

interface AuthState {
  user: User | null
  session: SupabaseSession | null
  loading: boolean
  isAuthenticated: boolean
  init: () => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  loading: true,
  isAuthenticated: false,

  init: async () => {
    // Listen for auth changes first
    supabase.auth.onAuthStateChange((_event, session) => {
      set({
        session,
        user: session?.user ?? null,
        isAuthenticated: !!session?.user,
        loading: false,
      })
    })

    // Then check current session with timeout
    try {
      const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000))
      const sessionPromise = supabase.auth.getSession().then((r) => r.data.session)
      const session = await Promise.race([sessionPromise, timeout])

      // Only update if still loading (onAuthStateChange may have already fired)
      if (get().loading) {
        set({
          session,
          user: session?.user ?? null,
          isAuthenticated: !!session?.user,
          loading: false,
        })
      }
    } catch {
      // If getSession fails, still mark as loaded
      if (get().loading) {
        set({ loading: false })
      }
    }
  },

  signUp: async (email, password) => {
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  },

  signOut: async () => {
    await supabase.auth.signOut()
    set({ user: null, session: null, isAuthenticated: false })
  },
}))
