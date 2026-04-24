import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

interface ProfileStore {
  avatarUrl: string | null
  loadAvatar: (userId: string) => Promise<void>
  setAvatarUrl: (url: string | null) => void
}

export const useProfileStore = create<ProfileStore>((set) => ({
  avatarUrl: null,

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
}))
