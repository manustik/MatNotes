import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Competition, CompetitionMatch, GiType } from '@/lib/types'

interface CreateCompetitionData {
  name: string
  date: string
  location?: string
  weight_class?: string
  gi_nogi?: GiType
  notes?: string
}

interface CreateMatchData {
  opponent_name: string
  result?: string | null
  submission_used?: string | null
  match_number: number
  notes?: string
}

interface CompetitionState {
  competitions: Competition[]
  loading: boolean
  loadCompetitions: () => Promise<void>
  getById: (id: string) => Promise<Competition>
  createCompetition: (data: CreateCompetitionData) => Promise<Competition>
  deleteCompetition: (id: string) => Promise<void>
  addMatch: (competitionId: string, data: CreateMatchData) => Promise<CompetitionMatch>
  deleteMatch: (id: string) => Promise<void>
}

export const useCompetitionStore = create<CompetitionState>((set, get) => ({
  competitions: [],
  loading: false,

  loadCompetitions: async () => {
    set({ loading: true })
    try {
      const { data, error } = await supabase
        .from('competitions')
        .select('*, matches:competition_matches(*)')
        .order('date', { ascending: false })

      if (error) throw error
      set({ competitions: (data ?? []) as Competition[] })
    } finally {
      set({ loading: false })
    }
  },

  getById: async (id) => {
    const { data, error } = await supabase
      .from('competitions')
      .select('*, matches:competition_matches(*)')
      .eq('id', id)
      .single()

    if (error) throw error
    return data as Competition
  },

  createCompetition: async (input) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data, error } = await supabase
      .from('competitions')
      .insert({
        user_id: user.id,
        name: input.name,
        date: input.date,
        location: input.location || null,
        weight_class: input.weight_class || null,
        gi_nogi: input.gi_nogi || null,
        notes: input.notes || null,
      })
      .select()
      .single()

    if (error) throw error
    const competition = { ...data, matches: [] } as Competition
    set((state) => ({ competitions: [competition, ...state.competitions] }))
    return competition
  },

  deleteCompetition: async (id) => {
    const { error } = await supabase.from('competitions').delete().eq('id', id)
    if (error) throw error
    set((state) => ({ competitions: state.competitions.filter((c) => c.id !== id) }))
  },

  addMatch: async (competitionId, input) => {
    const { data, error } = await supabase
      .from('competition_matches')
      .insert({
        competition_id: competitionId,
        opponent_name: input.opponent_name,
        result: input.result || null,
        submission_used: input.submission_used || null,
        match_number: input.match_number,
        notes: input.notes || null,
      })
      .select()
      .single()

    if (error) throw error

    const match = data as CompetitionMatch
    set((state) => ({
      competitions: state.competitions.map((c) =>
        c.id === competitionId
          ? { ...c, matches: [...(c.matches ?? []), match] }
          : c,
      ),
    }))
    return match
  },

  deleteMatch: async (id) => {
    const { error } = await supabase.from('competition_matches').delete().eq('id', id)
    if (error) throw error
    set((state) => ({
      competitions: state.competitions.map((c) => ({
        ...c,
        matches: (c.matches ?? []).filter((m) => m.id !== id),
      })),
    }))
  },
}))
