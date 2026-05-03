import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Heart, MessageCircle, UserPlus, Loader2, CheckCheck, Megaphone } from 'lucide-react'
import { useNotificationStore } from '@/stores/notification-store'
import { useAnnouncementStore } from '@/stores/announcement-store'
import { useTranslation } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'
import { apiFetch } from '@/lib/api'

const ICON_MAP = {
  new_follower: UserPlus,
  like: Heart,
  comment: MessageCircle,
} as const

const COLOR_MAP = {
  new_follower: 'text-blue-400',
  like: 'text-red-400',
  comment: 'text-emerald-400',
} as const

const ANNOUNCEMENT_RING: Record<string, string> = {
  info:    'border-sky-400/30 bg-sky-500/[0.04]',
  success: 'border-emerald-400/30 bg-emerald-500/[0.04]',
  warning: 'border-amber-400/30 bg-amber-500/[0.04]',
  danger:  'border-rose-400/30 bg-rose-500/[0.04]',
}

export default function NotificationsPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { notifications, loading, unreadCount, loadNotifications, markRead, markAllRead } = useNotificationStore()
  const announcementHistory = useAnnouncementStore((s) => s.history)
  const loadAnnouncementHistory = useAnnouncementStore((s) => s.loadHistory)
  const [expandedAnnouncementId, setExpandedAnnouncementId] = useState<string | null>(null)

  useEffect(() => {
    loadNotifications()
    loadAnnouncementHistory()
  }, [loadNotifications, loadAnnouncementHistory])

  const toggleAnnouncementExpand = async (a: typeof announcementHistory[0]) => {
    const wasExpanded = expandedAnnouncementId === a.id
    setExpandedAnnouncementId(wasExpanded ? null : a.id)

    // Expanding for the first time → mark as read (dismissed)
    if (!wasExpanded && !a.dismissed_at) {
      try { await apiFetch(`/announcements/${a.id}/dismiss`, { method: 'POST' }) } catch { /* ignore */ }
      loadAnnouncementHistory()
    }
  }

  const handleAnnouncementCta = async (a: typeof announcementHistory[0]) => {
    if (!a.cta_url) return
    try { await apiFetch(`/announcements/${a.id}/click`, { method: 'POST' }) } catch { /* ignore */ }
    if (/^https?:\/\//.test(a.cta_url)) {
      window.open(a.cta_url, '_blank', 'noopener,noreferrer')
    } else {
      navigate(a.cta_url)
    }
  }

  const getNotificationText = (type: string, actorName: string | undefined) => {
    const name = actorName ?? t('notifications.someone' as any)
    switch (type) {
      case 'new_follower': return t('notifications.followedYou' as any, { name })
      case 'like': return t('notifications.likedSession' as any, { name })
      case 'comment': return t('notifications.commentedSession' as any, { name })
      default: return ''
    }
  }

  const handleTap = (notification: typeof notifications[0]) => {
    if (!notification.read) markRead(notification.id)

    if (notification.type === 'new_follower' && notification.actor_username) {
      navigate(`/user/${notification.actor_username}`)
    } else if (notification.target_id) {
      navigate(`/session/${notification.target_id}`)
    }
  }

  return (
    <div className="px-4 pb-32 pt-4">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-white/50">
            <ArrowLeft className="size-5" />
          </button>
          <h1 className="text-lg font-bold text-white">{t('notifications.title' as any)}</h1>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="flex items-center gap-1 text-xs text-white/40 transition-colors active:text-white/60"
          >
            <CheckCheck className="size-3.5" />
            {t('notifications.markAllRead' as any)}
          </button>
        )}
      </div>

      {/* Announcements section */}
      {announcementHistory.length > 0 && (
        <div className="mb-6">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">Anuncios</p>
          <div className="space-y-2">
            {announcementHistory.map((a) => {
              const isExpanded = expandedAnnouncementId === a.id
              return (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-[14px] border transition-colors ${
                    ANNOUNCEMENT_RING[a.color] ?? 'border-white/[0.08] bg-white/[0.03]'
                  } ${a.dismissed_at && !isExpanded ? 'opacity-60' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleAnnouncementExpand(a)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-start gap-3 p-3 text-left active:opacity-80"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-base">
                      {a.icon || <Megaphone className="size-4 text-white/60" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white">{a.title}</p>
                      <p
                        className={`mt-0.5 text-xs text-white/60 ${
                          isExpanded ? 'whitespace-pre-line' : 'line-clamp-2'
                        }`}
                      >
                        {a.body}
                      </p>
                    </div>
                    {!a.dismissed_at && !isExpanded && (
                      <div className="mt-1 size-2 shrink-0 rounded-full bg-blue-400" />
                    )}
                  </button>

                  <AnimatePresence initial={false}>
                    {isExpanded && a.cta_label && a.cta_url && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden border-t border-white/[0.06]"
                      >
                        <div className="p-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleAnnouncementCta(a)
                            }}
                            className="w-full rounded-lg bg-emerald-500/15 py-2.5 text-sm font-semibold text-emerald-300 transition-colors active:bg-emerald-500/25"
                          >
                            {a.cta_label} →
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}

      {/* Activity (likes/follows/comments) */}
      {announcementHistory.length > 0 && notifications.length > 0 && (
        <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">Actividad</p>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-white/30" />
        </div>
      ) : notifications.length === 0 && announcementHistory.length === 0 ? (
        <p className="py-12 text-center text-sm text-white/30">{t('notifications.empty' as any)}</p>
      ) : notifications.length === 0 ? null : (
        <div className="space-y-2">
          {notifications.map((notification) => {
            const Icon = ICON_MAP[notification.type]
            const colorClass = COLOR_MAP[notification.type]

            const avatar = notification.actor_avatar
              ? supabase.storage.from('avatars').getPublicUrl(notification.actor_avatar).data?.publicUrl
              : null

            const timeAgo = getTimeAgo(notification.created_at)

            return (
              <motion.button
                key={notification.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => handleTap(notification)}
                className={`flex w-full items-center gap-3 rounded-[14px] border p-3 text-left transition-colors active:bg-white/[0.04] ${
                  notification.read
                    ? 'border-white/[0.04] bg-transparent'
                    : 'border-white/[0.08] bg-white/[0.03]'
                }`}
              >
                <div className="relative">
                  <div className="flex size-10 items-center justify-center overflow-hidden rounded-full bg-white/[0.08]">
                    {avatar ? (
                      <img src={avatar} alt="" className="size-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold text-white">
                        {notification.actor_name?.charAt(0).toUpperCase() ?? '?'}
                      </span>
                    )}
                  </div>
                  <div className={`absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-[#0E1219]`}>
                    <Icon className={`size-2.5 ${colorClass}`} />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <p className={`text-xs ${notification.read ? 'text-white/40' : 'text-white/70'}`}>
                    {getNotificationText(notification.type, notification.actor_name ?? undefined)}
                  </p>
                  <span className="text-[10px] text-white/20">{timeAgo}</span>
                </div>

                {!notification.read && (
                  <div className="size-2 shrink-0 rounded-full bg-blue-400" />
                )}
              </motion.button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  return `${Math.floor(days / 7)}w`
}
