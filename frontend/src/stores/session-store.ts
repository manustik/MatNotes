import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Session, CreateSessionDto, Technique, SparringRound } from '@/lib/types'

interface SessionState {
  sessions: Session[]
  loading: boolean
  cursor: string | null
  hasMore: boolean

  loadInitial: () => Promise<void>
  loadMore: () => Promise<void>
  getById: (id: string) => Promise<Session>
  createSession: (dto: CreateSessionDto) => Promise<Session>
  updateSession: (id: string, dto: Partial<CreateSessionDto>) => Promise<Session>
  deleteSession: (id: string) => Promise<void>
  addSparringRound: (sessionId: string, data: Omit<SparringRound, 'id' | 'session_id' | 'created_at'>) => Promise<SparringRound>
  deleteSparringRound: (id: string) => Promise<void>
}

function mapSession(raw: any): Session {
  const techniques: Technique[] = raw.session_techniques
    ?.map((st: any) => st.techniques)
    .filter(Boolean) ?? []

  const sparring_rounds: SparringRound[] = raw.sparring_rounds ?? []

  return { ...raw, techniques, sparring_rounds, session_techniques: undefined }
}

export const useSessionStore = create<SessionState>((set, get) => ({
  sessions: [],
  loading: false,
  cursor: null,
  hasMore: false,

  loadInitial: async () => {
    set({ loading: true })
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const { data, error } = await supabase
        .from('sessions')
        .select('*, session_techniques(technique_id, techniques(*))')
        .eq('user_id', user.id)
        .order('date', { ascending: false })
        .limit(20)

      if (error) throw error
      const sessions = (data ?? []).map(mapSession)
      set({
        sessions,
        cursor: sessions.length === 20 ? sessions[sessions.length - 1].id : null,
        hasMore: sessions.length === 20,
      })
    } finally {
      set({ loading: false })
    }
  },

  loadMore: async () => {
    const { cursor, loading } = get()
    if (!cursor || loading) return

    set({ loading: true })
    try {
      const { data: cursorSession } = await supabase
        .from('sessions').select('date').eq('id', cursor).single()

      if (!cursorSession) return

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('sessions')
        .select('*, session_techniques(technique_id, techniques(*))')
        .eq('user_id', user.id)
        .order('date', { ascending: false })
        .lt('date', cursorSession.date)
        .limit(20)

      if (error) throw error
      const newSessions = (data ?? []).map(mapSession)
      set((state) => ({
        sessions: [...state.sessions, ...newSessions],
        cursor: newSessions.length === 20 ? newSessions[newSessions.length - 1].id : null,
        hasMore: newSessions.length === 20,
      }))
    } finally {
      set({ loading: false })
    }
  },

  getById: async (id) => {
    const { data, error } = await supabase
      .from('sessions')
      .select('*, session_techniques(technique_id, techniques(*)), photos(*), sparring_rounds(*)')
      .eq('id', id)
      .single()

    if (error) throw error
    return mapSession(data)
  },

  createSession: async (dto) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: session, error } = await supabase
      .from('sessions')
      .insert({
        user_id: user.id,
        date: dto.date || new Date().toISOString(),
        notes: dto.notes,
        rating: dto.rating,
        gi_type: dto.gi_type ?? null,
        session_type: dto.session_type ?? null,
        duration_minutes: dto.duration_minutes ?? null,
        is_shared: dto.is_shared ?? false,
      })
      .select()
      .single()

    if (error) throw error

    if (dto.technique_ids.length > 0) {
      const { error: techError } = await supabase
        .from('session_techniques')
        .insert(dto.technique_ids.map((tid) => ({ session_id: session.id, technique_id: tid })))
      if (techError) throw techError
    }

    const full = await get().getById(session.id)
    set((state) => ({ sessions: [full, ...state.sessions] }))
    return full
  },

  updateSession: async (id, dto) => {
    const { technique_ids, ...sessionData } = dto
    if (Object.keys(sessionData).length > 0) {
      const { error } = await supabase.from('sessions').update(sessionData).eq('id', id)
      if (error) throw error
    }

    if (technique_ids !== undefined) {
      await supabase.from('session_techniques').delete().eq('session_id', id)
      if (technique_ids.length > 0) {
        const { error } = await supabase
          .from('session_techniques')
          .insert(technique_ids.map((tid) => ({ session_id: id, technique_id: tid })))
        if (error) throw error
      }
    }

    const updated = await get().getById(id)
    set((state) => ({ sessions: state.sessions.map((s) => (s.id === id ? updated : s)) }))
    return updated
  },

  deleteSession: async (id) => {
    const { error } = await supabase.from('sessions').delete().eq('id', id)
    if (error) throw error
    set((state) => ({ sessions: state.sessions.filter((s) => s.id !== id) }))
  },

  addSparringRound: async (sessionId, data) => {
    const { data: round, error } = await supabase
      .from('sparring_rounds')
      .insert({ session_id: sessionId, ...data })
      .select()
      .single()
    if (error) throw error
    return round as SparringRound
  },

  deleteSparringRound: async (id) => {
    const { error } = await supabase.from('sparring_rounds').delete().eq('id', id)
    if (error) throw error
  },
}))
