import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Heart, MessageCircle, UserPlus, Loader2, CheckCheck } from 'lucide-react'
import { useNotificationStore } from '@/stores/notification-store'
import { useTranslation } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'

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

export default function NotificationsPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { notifications, loading, unreadCount, loadNotifications, markRead, markAllRead } = useNotificationStore()

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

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

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-white/30" />
        </div>
      ) : notifications.length === 0 ? (
        <p className="py-12 text-center text-sm text-white/30">{t('notifications.empty' as any)}</p>
      ) : (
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
