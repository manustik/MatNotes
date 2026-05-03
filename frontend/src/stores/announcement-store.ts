import { create } from 'zustand'
import { apiFetch } from '@/lib/api'

export interface AnnouncementFull {
  id: string
  title: string
  body: string
  icon: string | null
  color: 'info' | 'success' | 'warning' | 'danger'
  cta_label: string | null
  cta_url: string | null
  is_active: boolean
  expires_at: string | null
  created_at: string
  // Per-user (only present in history list)
  dismissed_at?: string | null
  clicked_cta?: boolean
}

interface State {
  banner: AnnouncementFull | null
  history: AnnouncementFull[]
  loaded: boolean
  loading: boolean

  loadBanner: () => Promise<void>
  loadHistory: () => Promise<void>
  dismissBanner: () => Promise<void>
  clickBanner: () => Promise<void>
  unreadCount: () => number
}

export const useAnnouncementStore = create<State>((set, get) => ({
  banner: null,
  history: [],
  loaded: false,
  loading: false,

  loadBanner: async () => {
    try {
      const data = await apiFetch<AnnouncementFull | null>('/announcements/active')
      set({ banner: data })
    } catch {
      set({ banner: null })
    }
  },

  loadHistory: async () => {
    if (get().loading) return
    set({ loading: true })
    try {
      const data = await apiFetch<AnnouncementFull[]>('/announcements')
      set({ history: data, loaded: true })
    } catch {
      set({ history: [], loaded: true })
    } finally {
      set({ loading: false })
    }
  },

  dismissBanner: async () => {
    const banner = get().banner
    if (!banner) return
    try {
      await apiFetch(`/announcements/${banner.id}/dismiss`, { method: 'POST' })
    } catch { /* swallow */ }
    set({ banner: null })
    // Optimistically mark as dismissed in history
    set((s) => ({
      history: s.history.map((a) =>
        a.id === banner.id ? { ...a, dismissed_at: new Date().toISOString() } : a,
      ),
    }))
  },

  clickBanner: async () => {
    const banner = get().banner
    if (!banner) return
    try {
      await apiFetch(`/announcements/${banner.id}/click`, { method: 'POST' })
    } catch { /* swallow */ }
    set({ banner: null })
    set((s) => ({
      history: s.history.map((a) =>
        a.id === banner.id ? { ...a, dismissed_at: new Date().toISOString(), clicked_cta: true } : a,
      ),
    }))
  },

  unreadCount: () => get().history.filter((a) => !a.dismissed_at).length,
}))
