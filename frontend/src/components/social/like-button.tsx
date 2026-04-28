import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { Heart } from 'lucide-react'
import { useInteractionStore } from '@/stores/interaction-store'

interface LikeButtonProps {
  sessionId: string
  initialCount?: number
}

export function LikeButton({ sessionId, initialCount }: LikeButtonProps) {
  const { likedSessions, likeCounts, likeSession, unlikeSession, checkLiked } = useInteractionStore()

  const isLiked = likedSessions[sessionId] ?? false
  const count = likeCounts[sessionId] ?? initialCount ?? 0

  useEffect(() => {
    checkLiked(sessionId)
  }, [sessionId, checkLiked])

  // Initialize count from prop if not yet in store
  useEffect(() => {
    if (initialCount !== undefined && likeCounts[sessionId] === undefined) {
      useInteractionStore.setState((s) => ({
        likeCounts: { ...s.likeCounts, [sessionId]: initialCount },
      }))
    }
  }, [sessionId, initialCount, likeCounts])

  return (
    <button
      onClick={() => isLiked ? unlikeSession(sessionId) : likeSession(sessionId)}
      className="flex items-center gap-1.5"
    >
      <motion.div
        animate={{ scale: isLiked ? [1, 1.3, 1] : 1 }}
        transition={{ duration: 0.3 }}
      >
        <Heart
          className={`size-4 transition-colors ${
            isLiked ? 'fill-red-400 text-red-400' : 'text-white/20'
          }`}
        />
      </motion.div>
      <span className={`text-xs ${isLiked ? 'text-red-400' : 'text-white/20'}`}>
        {count}
      </span>
    </button>
  )
}
