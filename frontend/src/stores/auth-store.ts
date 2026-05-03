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
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  loading: true,
  isAuthenticated: false,

  init: async () => {
    // Set up auth state listener first
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      set({
        session,
        user: session?.user ?? null,
        isAuthenticated: !!session?.user,
        loading: false,
      })
    })

    // Race: getSession vs timeout
    try {
      const result = await Promise.race([
        supabase.auth.getSession(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
      ])

      if (get().loading) {
        const session = result && 'data' in result ? result.data.session : null
        set({
          session,
          user: session?.user ?? null,
          isAuthenticated: !!session?.user,
          loading: false,
        })
      }
    } catch {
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

  signInWithGoogle: async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + '/home',
      },
    })
    if (error) throw error
  },

  signOut: async () => {
    await supabase.auth.signOut()
    set({ user: null, session: null, isAuthenticated: false })
    // Hard reload so every Zustand store and cached image is wiped.
    // Otherwise the next user briefly sees the previous user's avatar
    // and stale profile/subscription data.
    if (typeof window !== 'undefined') {
      window.location.href = '/auth/login'
    }
  },
}))
