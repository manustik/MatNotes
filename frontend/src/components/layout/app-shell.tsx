import { useEffect } from 'react'
import { Outlet, Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useProfileStore } from '@/stores/profile-store'
import { useNotificationStore } from '@/stores/notification-store'
import { useAnnouncementStore } from '@/stores/announcement-store'
import { BottomNav } from './bottom-nav'
import { AppTour } from '../app-tour'
import { InstallBanner } from '../install-banner'
import { AnnouncementBanner } from '../announcement-banner'

export function AppShell() {
  const user = useAuthStore((s) => s.user)
  const { avatarUrl, loadAvatar } = useProfileStore()
  const { unreadCount, refreshUnreadCount } = useNotificationStore()
  const announcementHistory = useAnnouncementStore((s) => s.history)
  const loadAnnouncementHistory = useAnnouncementStore((s) => s.loadHistory)

  const initials = user?.email?.charAt(0).toUpperCase() ?? '?'
  const announcementUnread = announcementHistory.filter((a) => !a.dismissed_at).length
  const totalUnread = unreadCount + announcementUnread

  useEffect(() => {
    if (user) {
      loadAvatar(user.id)
      refreshUnreadCount()
      loadAnnouncementHistory()
    }
  }, [user, loadAvatar, refreshUnreadCount, loadAnnouncementHistory])

  // Poll for new notifications every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      refreshUnreadCount()
    }, 30000)
    return () => clearInterval(interval)
  }, [refreshUnreadCount])

  return (
    <div className="flex min-h-dvh flex-col bg-[#080B12]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_80%_100%_at_50%_-20%,rgba(255,255,255,0.04),transparent)]" />

      <header className="relative flex items-center justify-between px-5 py-3.5">
        <Link to="/home" className="flex items-center gap-2.5 transition-opacity hover:opacity-80">
          <img src="/icon.png" alt="MatNotes" className="size-8 rounded-lg" />
          <span
            className="text-lg font-bold tracking-tight text-white"
            style={{ fontFamily: "'Outfit Variable', sans-serif" }}
          >
            MatNotes
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/notifications" className="relative">
            <Bell className="size-5 text-white/50 transition-colors hover:text-white/70" />
            {totalUnread > 0 && (
              <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
                {totalUnread > 9 ? '9+' : totalUnread}
              </span>
            )}
          </Link>
          <Link to="/profile">
            <div className="flex size-9 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08] text-sm font-medium text-white/80 transition-colors hover:bg-white/[0.12]">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="size-full object-cover" />
              ) : (
                initials
              )}
            </div>
          </Link>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
      </header>

      <main className="flex-1 px-5 pb-32">
        <Outlet />
      </main>

      <BottomNav />
      <AppTour />
      <InstallBanner />
      <AnnouncementBanner />
    </div>
  )
}
