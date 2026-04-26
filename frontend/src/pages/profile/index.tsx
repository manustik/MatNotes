import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { LogOut, Minus, Plus, Loader2, Moon, Globe, Camera, Crown } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth-store'
import { useProfileStore } from '@/stores/profile-store'
import { useTranslation } from '@/lib/i18n'
import type { Language } from '@/lib/i18n'
import { useSubscriptionStore } from '@/stores/subscription-store'
import { apiFetch } from '@/lib/api'
import type { BeltRank, Profile } from '@/lib/types'

const BELT_COLORS: { rank: BeltRank; color: string; labelKey: string }[] = [
  { rank: 'white', color: '#F5F5F5', labelKey: 'belt.white' },
  { rank: 'blue', color: '#1565C0', labelKey: 'belt.blue' },
  { rank: 'purple', color: '#7B1FA2', labelKey: 'belt.purple' },
  { rank: 'brown', color: '#5D4037', labelKey: 'belt.brown' },
  { rank: 'black', color: '#212121', labelKey: 'belt.black' },
]



export default function ProfilePage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuthStore()
  const { t, language, setLanguage, languages } = useTranslation()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const { isPro, isTrialing, trialDaysLeft, loadSubscription } = useSubscriptionStore()
  const { avatarUrl, setAvatarUrl } = useProfileStore()
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    loadSubscription()
  }, [loadSubscription])

  useEffect(() => {
    if (!user) return
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(async ({ data }) => {
        if (data) {
          setProfile(data as Profile)
          if (data.language && (data.language === 'en' || data.language === 'es')) {
            setLanguage(data.language as Language)
          }
          // Load avatar public URL
          if (data.avatar_url) {
            const { data: urlData } = supabase.storage
              .from('avatars')
              .getPublicUrl(data.avatar_url)
            if (urlData?.publicUrl) setAvatarUrl(urlData.publicUrl)
          }
        }
        setLoading(false)
      })
  }, [user, setLanguage])

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    e.target.value = ''

    setUploadingAvatar(true)
    try {
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${user.id}/avatar.${ext}`

      // Delete old avatar if exists
      if (profile?.avatar_url) {
        await supabase.storage.from('avatars').remove([profile.avatar_url])
      }

      // Upload new
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true })

      if (uploadError) throw uploadError

      // Save path to profile
      await supabase.from('profiles').update({ avatar_url: path }).eq('id', user.id)
      setProfile((prev) => prev ? { ...prev, avatar_url: path } : prev)

      // Get public URL for display
      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(path)
      if (urlData?.publicUrl) setAvatarUrl(urlData.publicUrl + '?t=' + Date.now())

      toast.success(t('profile.avatarUpdated' as any) || 'Photo updated')
    } catch (err) {
      console.error('Avatar upload failed:', err)
      toast.error('Failed to upload photo')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const saveProfile = useCallback(
    (updates: Partial<Profile>) => {
      if (!user) return
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev))

      if (saveTimeout.current) clearTimeout(saveTimeout.current)
      setSaving(true)

      saveTimeout.current = setTimeout(async () => {
        await supabase.from('profiles').update(updates).eq('id', user.id)
        setSaving(false)
        toast.success(t('profile.settingsSaved'))
      }, 600)
    },
    [user],
  )

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080B12]">
        <Loader2 className="size-6 animate-spin text-white/40" />
      </div>
    )
  }

  const userInitial =
    profile?.display_name?.charAt(0).toUpperCase() ??
    user?.email?.charAt(0).toUpperCase() ??
    '?'

  const selectedBelt = BELT_COLORS.find((b) => b.rank === profile?.belt_rank)

  return (
    <div className="pt-2">
      {/* Saving indicator */}
      {saving && (
        <div className="fixed right-4 top-4 z-50 flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-white/50">
          <Loader2 className="size-3 animate-spin" />
          {t('profile.saving')}
        </div>
      )}

      {/* Header */}
      <h1 className="mb-6 font-heading text-lg font-semibold text-white">{t('profile.title')}</h1>

      {/* User Info Card */}
      <div className="mb-6 flex items-center gap-4 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
        <button
          type="button"
          onClick={() => avatarInputRef.current?.click()}
          className="group relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08]"
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="text-2xl font-bold text-white">{userInitial}</span>
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-active:opacity-100">
            {uploadingAvatar ? (
              <Loader2 className="size-5 animate-spin text-white" />
            ) : (
              <Camera className="size-5 text-white" />
            )}
          </div>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            onChange={handleAvatarUpload}
            className="hidden"
          />
        </button>
        <div className="min-w-0">
          <p className="truncate font-heading text-lg font-semibold text-white">
            {profile?.display_name ?? 'BJJ Practitioner'}
          </p>
          <p className="truncate text-sm text-white/40">{user?.email}</p>
          {selectedBelt && (
            <div
              className="mt-2.5 h-1.5 w-16 rounded-full"
              style={{ backgroundColor: selectedBelt.color }}
            />
          )}
        </div>
      </div>

      {/* Belt Rank */}
      <section className="mb-6">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
          {t('profile.beltRank')}
        </p>
        <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
          <div className="flex justify-between">
            {BELT_COLORS.map(({ rank, color, labelKey }) => {
              const label = t(labelKey as any)
              const isSelected = profile?.belt_rank === rank
              return (
                <button
                  key={rank}
                  type="button"
                  onClick={() => saveProfile({ belt_rank: rank })}
                  className="flex flex-col items-center gap-1.5"
                >
                  <motion.div
                    className="relative flex size-12 items-center justify-center rounded-full"
                    whileTap={{ scale: 0.9 }}
                  >
                    <div
                      className="size-9 rounded-full"
                      style={{
                        backgroundColor: color,
                        border:
                          rank === 'white'
                            ? '1px solid rgba(255,255,255,0.15)'
                            : rank === 'black'
                              ? '1px solid rgba(255,255,255,0.1)'
                              : 'none',
                      }}
                    />
                    {isSelected && (
                      <div
                        className="pointer-events-none absolute inset-0 rounded-full ring-2"
                        style={{
                          boxShadow: `0 0 12px ${color}40`,
                          // ring color matching the belt
                          '--tw-ring-color': `${color}90`,
                        } as React.CSSProperties}
                      />
                    )}
                  </motion.div>
                  {isSelected && (
                    <span className="text-[10px] font-medium text-white">
                      {label}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Degree Stripes */}
          <div className="mt-5">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
              {t('profile.stripes')}
            </p>
            <div className="flex gap-3">
              {[0, 1, 2, 3, 4].map((degree) => {
                const isActive = profile != null && degree <= (profile.belt_degrees ?? 0) && degree > 0
                return (
                  <button
                    key={degree}
                    type="button"
                    onClick={() => saveProfile({ belt_degrees: degree })}
                  >
                    <motion.div
                      className="h-2 w-10 rounded-full"
                      style={{
                        backgroundColor: isActive
                          ? '#FFFFFF'
                          : 'rgba(255,255,255,0.06)',
                        boxShadow: isActive
                          ? '0 0 8px rgba(255,255,255,0.25)'
                          : 'none',
                        border:
                          degree === 0
                            ? '1px solid rgba(255,255,255,0.1)'
                            : 'none',
                      }}
                      whileTap={{ scale: 0.85 }}
                    />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Training Goals */}
      <section className="mb-6">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
          {t('profile.trainingGoals')}
        </p>
        <div className="space-y-3">
          {/* Weekly Goal */}
          <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
            <span className="mb-3 block text-sm text-white/70">{t('profile.weeklyGoal')}</span>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() =>
                  saveProfile({
                    weekly_goal: Math.max(1, (profile?.weekly_goal ?? 3) - 1),
                  })
                }
                className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.08] active:bg-white/[0.12]"
              >
                <Minus className="size-4 text-white/70" />
              </button>
              <div className="flex flex-col items-center">
                <span className="font-heading text-3xl font-semibold text-white">
                  {profile?.weekly_goal ?? 3}
                </span>
                <span className="text-xs text-white/30">{t('profile.sessionsWeek')}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  saveProfile({
                    weekly_goal: Math.min(14, (profile?.weekly_goal ?? 3) + 1),
                  })
                }
                className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.08] active:bg-white/[0.12]"
              >
                <Plus className="size-4 text-white/70" />
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* Appearance */}
      <section className="mb-6">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
          {t('profile.appearance')}
        </p>
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
            <span className="text-sm text-white/70">{t('profile.theme')}</span>
            <div className="flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1">
              <Moon className="size-3.5 text-white/50" />
              <span className="text-xs font-medium text-white/60">{t('profile.dark')}</span>
            </div>
          </div>

          {/* Language */}
          <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="size-4 text-white/40" />
                <span className="text-sm text-white/70">{t('profile.language')}</span>
              </div>
            </div>
            <div className="mt-3 flex rounded-lg bg-white/[0.03] p-1">
              {languages.map(({ code, label: langLabel }) => {
                const isActive = language === code
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setLanguage(code)
                      saveProfile({ language: code } as any)
                    }}
                    className="relative flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors"
                  >
                    {isActive && (
                      <motion.div
                        className="absolute inset-0 rounded-md border border-white/[0.08] bg-white/[0.08]"
                        layoutId="lang-active"
                        transition={{
                          type: 'spring',
                          stiffness: 400,
                          damping: 30,
                        }}
                      />
                    )}
                    <span
                      className={`relative z-10 ${isActive ? 'text-white' : 'text-white/40'}`}
                    >
                      {langLabel}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Subscription */}
      <section className="mb-6">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
          Subscription
        </p>
        <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Crown className="size-5 text-[#A78BFA]/60" />
              <div>
                <p className="text-sm font-medium text-white">
                  {isTrialing
                    ? `${t('upgrade.pro' as any)} ${t('trial.banner' as any)}`
                    : isPro
                      ? t('upgrade.pro' as any)
                      : t('upgrade.free' as any)}
                </p>
                <p className="text-xs text-white/30">
                  {isTrialing
                    ? t('trial.daysLeft' as any, { count: trialDaysLeft })
                    : t('upgrade.currentPlan' as any)}
                </p>
              </div>
            </div>
            {isPro ? (
              <button
                onClick={async () => {
                  try {
                    const { url } = await apiFetch<{ url: string }>('/stripe/create-portal', { method: 'POST', body: JSON.stringify({ returnUrl: window.location.origin + '/profile' }) })
                    if (url) window.location.href = url
                  } catch (err) {
                    console.error('Failed to open portal:', err)
                  }
                }}
                className="rounded-xl border border-white/[0.1] bg-white/[0.06] px-4 py-2 text-xs font-medium text-white/70 transition-colors active:bg-white/[0.1]"
              >
                {t('upgrade.manageBtn' as any)}
              </button>
            ) : (
              <button
                onClick={() => navigate('/upgrade')}
                className="rounded-xl border border-white/[0.15] bg-white/[0.12] px-4 py-2 text-xs font-medium text-white transition-colors active:bg-white/[0.18]"
              >
                {t('upgrade.upgradeBtn' as any)}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Legal */}
      <section className="mb-6">
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/legal/terms')}
            className="text-xs text-white/30 transition-colors hover:text-white/50"
          >
            {t('legal.terms' as any)}
          </button>
          <span className="text-xs text-white/15">·</span>
          <button
            type="button"
            onClick={() => navigate('/legal/privacy')}
            className="text-xs text-white/30 transition-colors hover:text-white/50"
          >
            {t('legal.privacy' as any)}
          </button>
        </div>
      </section>

      {/* Logout */}
      <section className="mb-8">
        <button
          type="button"
          onClick={() => setShowLogoutConfirm(true)}
          className="flex w-full items-center justify-center gap-2 rounded-[14px] border border-red-500/20 bg-red-500/[0.06] px-4 py-3 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10"
        >
          <LogOut className="size-4" />
          {t('profile.logout')}
        </button>
      </section>

      {/* Version */}
      <p className="text-center text-[10px] text-white/10">{t('profile.version')}</p>

      {/* Logout Confirmation Dialog */}
      <AnimatePresence>
        {showLogoutConfirm && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLogoutConfirm(false)}
          >
            <motion.div
              className="mx-6 w-full max-w-sm rounded-2xl border border-white/[0.08] bg-[#0E1219] p-6"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="mb-2 font-heading text-base font-semibold text-white">
                {t('profile.logoutTitle')}
              </h3>
              <p className="mb-6 text-sm text-white/50">
                {t('profile.logoutConfirm')}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/[0.08]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLogoutConfirm(false)
                    signOut()
                  }}
                  className="flex-1 rounded-xl border border-red-500/20 bg-red-500/[0.1] py-2.5 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/[0.15]"
                >
                  {t('profile.logout')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
