import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

interface FollowCounts {
  followers: number
  following: number
}

interface UserListItem {
  user_id: string
  display_name: string | null
  username: string | null
  avatar_url: string | null
  belt_rank: string
  city: string | null
}

interface SocialStore {
  // Follow state cache
  followingMap: Record<string, boolean>
  countsMap: Record<string, FollowCounts>

  follow: (userId: string) => Promise<void>
  unfollow: (userId: string) => Promise<void>
  checkIsFollowing: (userId: string) => Promise<boolean>
  loadFollowCounts: (userId: string) => Promise<FollowCounts>

  getFollowers: (userId: string) => Promise<UserListItem[]>
  getFollowing: (userId: string) => Promise<UserListItem[]>
}

export const useSocialStore = create<SocialStore>((set, get) => ({
  followingMap: {},
  countsMap: {},

  follow: async (userId: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return

    // Optimistic update
    set((state) => ({
      followingMap: { ...state.followingMap, [userId]: true },
      countsMap: {
        ...state.countsMap,
        [userId]: {
          followers: (state.countsMap[userId]?.followers ?? 0) + 1,
          following: state.countsMap[userId]?.following ?? 0,
        },
      },
    }))

    const { error } = await supabase
      .from('follows')
      .insert({ follower_id: user.id, following_id: userId })

    if (error) {
      // Revert on error
      set((state) => ({
        followingMap: { ...state.followingMap, [userId]: false },
        countsMap: {
          ...state.countsMap,
          [userId]: {
            followers: (state.countsMap[userId]?.followers ?? 1) - 1,
            following: state.countsMap[userId]?.following ?? 0,
          },
        },
      }))
    }
  },

  unfollow: async (userId: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return

    // Optimistic update
    set((state) => ({
      followingMap: { ...state.followingMap, [userId]: false },
      countsMap: {
        ...state.countsMap,
        [userId]: {
          followers: Math.max(0, (state.countsMap[userId]?.followers ?? 1) - 1),
          following: state.countsMap[userId]?.following ?? 0,
        },
      },
    }))

    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', user.id)
      .eq('following_id', userId)

    if (error) {
      // Revert on error
      set((state) => ({
        followingMap: { ...state.followingMap, [userId]: true },
        countsMap: {
          ...state.countsMap,
          [userId]: {
            followers: (state.countsMap[userId]?.followers ?? 0) + 1,
            following: state.countsMap[userId]?.following ?? 0,
          },
        },
      }))
    }
  },

  checkIsFollowing: async (userId: string) => {
    const { data, error } = await supabase
      .rpc('is_following', { target_user_id: userId })

    if (error) return false
    const isFollowing = data as boolean

    set((state) => ({
      followingMap: { ...state.followingMap, [userId]: isFollowing },
    }))

    return isFollowing
  },

  loadFollowCounts: async (userId: string) => {
    const { data, error } = await supabase
      .rpc('get_follow_counts', { target_user_id: userId })

    if (error || !data || !data[0]) {
      return { followers: 0, following: 0 }
    }

    const counts: FollowCounts = {
      followers: Number(data[0].followers_count),
      following: Number(data[0].following_count),
    }

    set((state) => ({
      countsMap: { ...state.countsMap, [userId]: counts },
    }))

    return counts
  },

  getFollowers: async (userId: string) => {
    const { data, error } = await supabase
      .rpc('get_followers', { target_user_id: userId })

    if (error || !data) return []
    return data as UserListItem[]
  },

  getFollowing: async (userId: string) => {
    const { data, error } = await supabase
      .rpc('get_following', { target_user_id: userId })

    if (error || !data) return []
    return data as UserListItem[]
  },
}))
