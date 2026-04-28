import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, MapPin } from 'lucide-react'
import { motion } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { useSocialStore } from '@/stores/social-store'
import { FollowButton } from '@/components/social/follow-button'
import { useAuthStore } from '@/stores/auth-store'
import { useTranslation } from '@/lib/i18n'
import type { BeltRank } from '@/lib/types'

const BELT_COLORS: Record<BeltRank, string> = {
  white: '#F5F5F5', blue: '#1565C0', purple: '#7B1FA2', brown: '#5D4037', black: '#212121',
}

interface UserItem {
  user_id: string
  display_name: string | null
  username: string | null
  avatar_url: string | null
  belt_rank: BeltRank
  city: string | null
  avatarPublicUrl?: string | null
}

export default function FollowersPage() {
  const { username } = useParams<{ username: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { user } = useAuthStore()
  const { getFollowers } = useSocialStore()
  const [users, setUsers] = useState<UserItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!username) return

    const load = async () => {
      // First get user ID from username
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', username)
        .single()

      if (!profile) {
        setLoading(false)
        return
      }

      const followers = await getFollowers(profile.id)

      // Resolve avatar URLs
      const resolved = followers.map((f) => {
        let avatarPublicUrl: string | null = null
        if (f.avatar_url) {
          const { data } = supabase.storage.from('avatars').getPublicUrl(f.avatar_url)
          avatarPublicUrl = data?.publicUrl ?? null
        }
        return { ...f, belt_rank: f.belt_rank as BeltRank, avatarPublicUrl }
      })

      setUsers(resolved)
      setLoading(false)
    }

    load()
  }, [username, getFollowers])

  return (
    <div className="px-4 pb-32 pt-4">
      <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-sm text-white/50">
        <ArrowLeft className="size-4" />
        {t('common.back' as any)}
      </button>

      <h1 className="mb-6 text-lg font-bold text-white">{t('social.followers' as any)}</h1>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-white/30" />
        </div>
      ) : users.length === 0 ? (
        <p className="py-12 text-center text-sm text-white/30">{t('social.noFollowers' as any)}</p>
      ) : (
        <div className="space-y-3">
          {users.map((u) => (
            <motion.div
              key={u.user_id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-3"
            >
              <button
                onClick={() => u.username && navigate(`/user/${u.username}`)}
                className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08]"
              >
                {u.avatarPublicUrl ? (
                  <img src={u.avatarPublicUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="text-sm font-bold text-white">
                    {u.display_name?.charAt(0).toUpperCase() ?? '?'}
                  </span>
                )}
              </button>

              <button
                onClick={() => u.username && navigate(`/user/${u.username}`)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate text-sm font-medium text-white">{u.display_name}</p>
                <div className="flex items-center gap-2">
                  {u.username && <span className="text-xs text-white/40">@{u.username}</span>}
                  <div className="h-1.5 w-8 rounded-full" style={{ backgroundColor: BELT_COLORS[u.belt_rank] }} />
                </div>
              </button>

              {user && u.user_id !== user.id && (
                <div className="w-24 shrink-0">
                  <FollowButton userId={u.user_id} />
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
