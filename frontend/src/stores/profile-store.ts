import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { SocialLink, SocialPlatform } from '@/lib/types'

interface ProfileStore {
  avatarUrl: string | null
  username: string | null
  country: string | null
  city: string | null
  bio: string | null
  isPublic: boolean
  socialLinks: SocialLink[]

  loadAvatar: (userId: string) => Promise<void>
  setAvatarUrl: (url: string | null) => void

  loadSocialProfile: (userId: string) => Promise<void>
  updateSocialProfile: (updates: { username?: string; country?: string | null; city?: string | null; bio?: string | null; is_public?: boolean }) => Promise<boolean>

  loadSocialLinks: (userId: string) => Promise<void>
  setSocialLink: (userId: string, platform: SocialPlatform, url: string) => Promise<boolean>
  removeSocialLink: (userId: string, platform: SocialPlatform) => Promise<boolean>

  checkUsernameAvailable: (username: string) => Promise<boolean>
}

export const useProfileStore = create<ProfileStore>((set, get) => ({
  avatarUrl: null,
  username: null,
  country: null,
  city: null,
  bio: null,
  isPublic: true,
  socialLinks: [],

  loadAvatar: async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('avatar_url')
      .eq('id', userId)
      .single()

    if (data?.avatar_url) {
      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(data.avatar_url)
      if (urlData?.publicUrl) set({ avatarUrl: urlData.publicUrl })
    }
  },

  setAvatarUrl: (url) => set({ avatarUrl: url }),

  loadSocialProfile: async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('username, country, city, bio, is_public')
      .eq('id', userId)
      .single()

    if (data) {
      set({
        username: data.username,
        country: data.country,
        city: data.city,
        bio: data.bio,
        isPublic: data.is_public,
      })
    }
  },

  updateSocialProfile: async (updates) => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return false

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)

    if (error) return false

    if (updates.username !== undefined) set({ username: updates.username })
    if (updates.country !== undefined) set({ country: updates.country })
    if (updates.city !== undefined) set({ city: updates.city })
    if (updates.bio !== undefined) set({ bio: updates.bio })
    if (updates.is_public !== undefined) set({ isPublic: updates.is_public })

    return true
  },

  loadSocialLinks: async (userId: string) => {
    const { data } = await supabase
      .from('social_links')
      .select('*')
      .eq('user_id', userId)
      .order('created_at')

    if (data) set({ socialLinks: data })
  },

  setSocialLink: async (userId: string, platform: SocialPlatform, url: string) => {
    const { error } = await supabase
      .from('social_links')
      .upsert(
        { user_id: userId, platform, url },
        { onConflict: 'user_id,platform' }
      )

    if (error) return false

    // Reload links
    await get().loadSocialLinks(userId)
    return true
  },

  removeSocialLink: async (userId: string, platform: SocialPlatform) => {
    const { error } = await supabase
      .from('social_links')
      .delete()
      .eq('user_id', userId)
      .eq('platform', platform)

    if (error) return false

    set({ socialLinks: get().socialLinks.filter(l => l.platform !== platform) })
    return true
  },

  checkUsernameAvailable: async (username: string) => {
    const { data, error } = await supabase
      .rpc('check_username_available', { desired_username: username.toLowerCase() })

    if (error) return false
    return data as boolean
  },
}))
