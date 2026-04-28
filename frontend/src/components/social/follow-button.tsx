import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { useSocialStore } from '@/stores/social-store'
import { useTranslation } from '@/lib/i18n'

interface FollowButtonProps {
  userId: string
}

export function FollowButton({ userId }: FollowButtonProps) {
  const { t } = useTranslation()
  const { followingMap, follow, unfollow, checkIsFollowing } = useSocialStore()
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)

  const isFollowing = followingMap[userId] ?? false

  useEffect(() => {
    checkIsFollowing(userId).then(() => setLoading(false))
  }, [userId, checkIsFollowing])

  const handleToggle = async () => {
    if (acting) return
    setActing(true)
    if (isFollowing) {
      await unfollow(userId)
    } else {
      await follow(userId)
    }
    setActing(false)
  }

  if (loading) {
    return (
      <div className="flex h-10 w-full items-center justify-center rounded-xl bg-white/[0.06]">
        <Loader2 className="size-4 animate-spin text-white/30" />
      </div>
    )
  }

  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={handleToggle}
      disabled={acting}
      className={`w-full rounded-xl py-2.5 text-sm font-medium transition-colors ${
        isFollowing
          ? 'border border-white/[0.1] bg-white/[0.06] text-white/60'
          : 'bg-white/90 text-[#080B12]'
      }`}
    >
      {isFollowing ? t('social.following' as any) : t('social.follow' as any)}
    </motion.button>
  )
}
