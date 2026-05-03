import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MapPin, Clock } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useTranslation } from '@/lib/i18n'
import { LikeButton } from '@/components/social/like-button'
import { CommentsSection } from '@/components/social/comments-section'
import countriesLib from 'i18n-iso-countries'
import esLocale from 'i18n-iso-countries/langs/es.json'
import enLocale from 'i18n-iso-countries/langs/en.json'
import type { DiscoverFeedItem, BeltRank } from '@/lib/types'

countriesLib.registerLocale(esLocale)
countriesLib.registerLocale(enLocale)

const BELT_COLORS: Record<BeltRank, string> = {
  white: '#F5F5F5', blue: '#1565C0', purple: '#7B1FA2', brown: '#5D4037', black: '#212121',
}

interface FeedCardProps {
  item: DiscoverFeedItem
}

export function FeedCard({ item }: FeedCardProps) {
  const navigate = useNavigate()
  const { t, language } = useTranslation()

  const avatarUrl = item.avatar_url
    ? supabase.storage.from('avatars').getPublicUrl(item.avatar_url).data?.publicUrl
    : null

  const userInitial = item.display_name?.charAt(0).toUpperCase() ?? '?'

  const dateStr = new Date(item.session_date).toLocaleDateString(undefined, {
    day: 'numeric', month: 'short',
  })

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4"
    >
      {/* User header */}
      <button
        onClick={() => item.username && navigate(`/user/${item.username}`)}
        className="mb-3 flex items-center gap-3"
      >
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08]">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="text-sm font-bold text-white">{userInitial}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 text-left">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-white">{item.display_name}</span>
            <div className="h-1.5 w-6 shrink-0 rounded-full" style={{ backgroundColor: BELT_COLORS[item.belt_rank] }} />
          </div>
          <div className="flex items-center gap-2 text-[10px] text-white/30">
            {item.username && <span>@{item.username}</span>}
            {(item.city || item.country) && (
              <>
                <span>·</span>
                <MapPin className="size-2.5" />
                <span>{[item.city, item.country ? countriesLib.getName(item.country, language) : null].filter(Boolean).join(', ')}</span>
              </>
            )}
          </div>
        </div>
        <span className="text-[10px] text-white/20">{dateStr}</span>
      </button>

      {/* Session info — clickable to detail.
          NOTE: must NOT be a <button> because it contains block-level children
          (<div>, <p>); the resulting HTML was invalid and caused at least one
          card to render with unbounded height in some browsers. Using a div
          with role="button" keeps the click target without the layout bug. */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/discover/session/${item.session_id}`)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') navigate(`/discover/session/${item.session_id}`)
        }}
        className="w-full cursor-pointer text-left"
      >
        <div className="flex flex-wrap items-center gap-2">
          {item.session_gi_type && (
            <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/50">
              {item.session_gi_type === 'gi' ? 'Gi' : item.session_gi_type === 'nogi' ? 'No-Gi' : 'Both'}
            </span>
          )}
          {item.session_type && (
            <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/50">
              {item.session_type.replace('_', ' ')}
            </span>
          )}
          {item.session_duration && (
            <span className="flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/50">
              <Clock className="size-2.5" />
              {item.session_duration}min
            </span>
          )}
          {item.session_rating != null && (
            <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/50">
              {item.session_rating}/10
            </span>
          )}
        </div>

        {/* Notes preview — capped at 2 lines so all cards have the same height */}
        {item.session_notes && (
          <p className="mt-2 line-clamp-2 text-xs text-white/40">{item.session_notes}</p>
        )}
      </div>

      {/* Likes & Comments */}
      <div className="mt-3 flex items-center gap-4 border-t border-white/[0.04] pt-3">
        <LikeButton sessionId={item.session_id} initialCount={item.likes_count ?? 0} />
        <CommentsSection sessionId={item.session_id} initialCount={item.comments_count ?? 0} />
      </div>
    </motion.div>
  )
}
