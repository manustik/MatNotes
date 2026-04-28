import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { BeltRank, DiscoverFeedItem, GiType, SessionType } from '@/lib/types'

type FeedMode = 'following' | 'explore'

interface DiscoverFilters {
  city: string | null
  belt: BeltRank | null
  gi: GiType | null
  sessionType: SessionType | null
  dateFrom: string | null
  dateTo: string | null
  sort: 'recent' | 'popular'
}

interface DiscoverStore {
  feedMode: FeedMode
  feedItems: DiscoverFeedItem[]
  loading: boolean
  hasMore: boolean
  offset: number
  filters: DiscoverFilters
  searchQuery: string
  searchResults: Array<{
    id: string
    display_name: string | null
    username: string | null
    avatar_url: string | null
    belt_rank: BeltRank
    city: string | null
  }>

  setFeedMode: (mode: FeedMode) => void
  loadFeed: () => Promise<void>
  loadMore: () => Promise<void>
  resetFeed: () => void
  setFilter: <K extends keyof DiscoverFilters>(key: K, value: DiscoverFilters[K]) => void
  searchUsers: (query: string) => Promise<void>
  setSearchQuery: (query: string) => void
}

const PAGE_SIZE = 20

export const useDiscoverStore = create<DiscoverStore>((set, get) => ({
  feedMode: 'following',
  feedItems: [],
  loading: false,
  hasMore: true,
  offset: 0,
  filters: { city: null, belt: null, gi: null, sessionType: null, dateFrom: null, dateTo: null, sort: 'recent' },
  searchQuery: '',
  searchResults: [],

  setFeedMode: (mode) => {
    set({ feedMode: mode, feedItems: [], offset: 0, hasMore: true })
    get().loadFeed()
  },

  loadFeed: async () => {
    if (get().loading) return
    const { filters, feedMode } = get()
    set({ loading: true, offset: 0, hasMore: true })

    try {
      let data: any[] | null = null
      let error: any = null

      if (feedMode === 'following') {
        const result = await supabase.rpc('following_feed', {
          p_limit: PAGE_SIZE,
          p_offset: 0,
        })
        data = result.data
        error = result.error
      } else {
        const result = await supabase.rpc('discover_feed', {
          p_limit: PAGE_SIZE,
          p_offset: 0,
          p_city: filters.city,
          p_belt: filters.belt,
          p_gi: filters.gi,
          p_session_type: filters.sessionType,
          p_date_from: filters.dateFrom,
          p_date_to: filters.dateTo,
          p_sort: filters.sort,
        })
        data = result.data
        error = result.error
      }

      if (error) {
        set({ loading: false })
        return
      }

      set({
        feedItems: (data ?? []) as DiscoverFeedItem[],
        loading: false,
        hasMore: (data?.length ?? 0) === PAGE_SIZE,
        offset: PAGE_SIZE,
      })
    } catch {
      set({ loading: false })
    }
  },

  loadMore: async () => {
    const { filters, offset, loading, hasMore, feedMode } = get()
    if (loading || !hasMore) return

    set({ loading: true })

    try {
      let data: any[] | null = null
      let error: any = null

      if (feedMode === 'following') {
        const result = await supabase.rpc('following_feed', {
          p_limit: PAGE_SIZE,
          p_offset: offset,
        })
        data = result.data
        error = result.error
      } else {
        const result = await supabase.rpc('discover_feed', {
          p_limit: PAGE_SIZE,
          p_offset: offset,
          p_city: filters.city,
          p_belt: filters.belt,
          p_gi: filters.gi,
          p_session_type: filters.sessionType,
          p_date_from: filters.dateFrom,
          p_date_to: filters.dateTo,
          p_sort: filters.sort,
        })
        data = result.data
        error = result.error
      }

      if (error) {
        set({ loading: false })
        return
      }

      set((state) => ({
        feedItems: [...state.feedItems, ...((data ?? []) as DiscoverFeedItem[])],
        loading: false,
        hasMore: (data?.length ?? 0) === PAGE_SIZE,
        offset: state.offset + PAGE_SIZE,
      }))
    } catch {
      set({ loading: false })
    }
  },

  resetFeed: () => {
    set({ feedItems: [], offset: 0, hasMore: true })
  },

  setFilter: (key, value) => {
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    }))
    get().loadFeed()
  },

  searchUsers: async (query: string) => {
    if (!query || query.length < 2) {
      set({ searchResults: [] })
      return
    }

    const { data } = await supabase
      .from('profiles')
      .select('id, display_name, username, avatar_url, belt_rank, city')
      .or(`username.ilike.%${query}%,display_name.ilike.%${query}%`)
      .limit(10)

    set({ searchResults: data ?? [] })
  },

  setSearchQuery: (query: string) => set({ searchQuery: query }),
}))
