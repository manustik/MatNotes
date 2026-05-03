import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  LogOut, Minus, Plus, Loader2, Moon, Globe, Camera, Crown,
  Brain, Scale, Trophy, Target, Timer, ChevronRight, MapPin,
  Eye, EyeOff, X, Trash2, Ticket, Check, Gift, Copy, Share2,
} from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth-store'
import { useProfileStore } from '@/stores/profile-store'
import { useTranslation } from '@/lib/i18n'
import type { Language } from '@/lib/i18n'
import { useSubscriptionStore } from '@/stores/subscription-store'
import { useSocialStore } from '@/stores/social-store'
import { apiFetch } from '@/lib/api'
import { LocationSelector } from '@/components/location-selector'
import { SocialIcon } from '@/components/social/social-icons'
import countries from 'i18n-iso-countries'
import esLocale from 'i18n-iso-countries/langs/es.json'
import enLocale from 'i18n-iso-countries/langs/en.json'

countries.registerLocale(esLocale)
countries.registerLocale(enLocale)
import type { BeltRank, Profile, SocialPlatform } from '@/lib/types'
import { SOCIAL_PLATFORM_LABELS } from '@/lib/types'

const BELT_COLORS: { rank: BeltRank; color: string; labelKey: string }[] = [
  { rank: 'white', color: '#F5F5F5', labelKey: 'belt.white' },
  { rank: 'blue', color: '#1565C0', labelKey: 'belt.blue' },
  { rank: 'purple', color: '#7B1FA2', labelKey: 'belt.purple' },
  { rank: 'brown', color: '#5D4037', labelKey: 'belt.brown' },
  { rank: 'black', color: '#212121', labelKey: 'belt.black' },
]

function BeltDisplay({ color, rank, degrees }: { color: string; rank: BeltRank; degrees: number }) {
  const tabColor = rank === 'black' ? '#C62828' : '#212121'
  const beltBorder = rank === 'white' ? 'rgba(255,255,255,0.15)' : undefined
  const stripeColor = '#FFFFFF'
  const tipColor = rank === 'black' ? '#212121' : color

  // Layout: [belt body] [black tab with 4 fixed slots] [belt tip]
  const tipWidth = 16
  const tabWidth = 34
  const bodyWidth = 140 - tabWidth - tipWidth

  return (
    <div className="mt-2 flex items-center">
      <svg width="140" height="14" viewBox="0 0 140 14" fill="none">
        {/* Belt body (left) */}
        <rect x="0" y="0" width={bodyWidth} height="14" rx="2" fill={color}
          stroke={beltBorder} strokeWidth={beltBorder ? 0.5 : 0} />
        {/* Black/red tab */}
        <rect x={bodyWidth} y="0" width={tabWidth} height="14" fill={tabColor} />
        {/* 4 fixed stripe slots, filled left to right */}
        {Array.from({ length: 4 }).map((_, i) => {
          const spacing = tabWidth / 5
          return (
            <rect
              key={i}
              x={bodyWidth + spacing * (i + 1) - 1.5}
              y="0"
              width="3"
              height="14"
              rx="0.5"
              fill={i >= 4 - degrees ? stripeColor : 'transparent'}
            />
          )
        })}
        {/* Belt tip (right) — same color as belt */}
        <rect x={bodyWidth + tabWidth} y="0" width={tipWidth} height="14" rx="2" fill={tipColor}
          stroke={beltBorder} strokeWidth={beltBorder ? 0.5 : 0} />
      </svg>
    </div>
  )
}

type Tab = 'profile' | 'settings'

export default function ProfilePage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuthStore()
  const { t, language, setLanguage, languages } = useTranslation()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState<Tab>(
    searchParams.get('tab') === 'settings' ? 'settings' : 'profile',
  )

  // Sync activeTab → URL so deep-links (e.g. /profile?tab=settings) work
  // and so toggling the tab keeps the URL clean.
  useEffect(() => {
    const current = searchParams.get('tab')
    if (activeTab === 'settings' && current !== 'settings') {
      setSearchParams({ tab: 'settings' }, { replace: true })
    } else if (activeTab === 'profile' && current === 'settings') {
      const next = new URLSearchParams(searchParams)
      next.delete('tab')
      setSearchParams(next, { replace: true })
    }
  }, [activeTab]) // eslint-disable-line react-hooks/exhaustive-deps
  const { isPro, isTrialing, trialDaysLeft, loadSubscription } = useSubscriptionStore()
  const { avatarUrl, setAvatarUrl, socialLinks, loadSocialLinks, loadSocialProfile, setSocialLink, removeSocialLink } = useProfileStore()
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingUpdates = useRef<Partial<Profile>>({})

  // Social links editor
  const [showAddLink, setShowAddLink] = useState(false)
  const [newLinkPlatform, setNewLinkPlatform] = useState<SocialPlatform>('instagram')
  const [newLinkUrl, setNewLinkUrl] = useState('')
  const [savingLink, setSavingLink] = useState(false)

  // Social / Follow
  const { countsMap, loadFollowCounts } = useSocialStore()

  // Stats
  const [totalSessions, setTotalSessions] = useState(0)
  const [totalCompetitions, setTotalCompetitions] = useState(0)

  useEffect(() => {
    loadSubscription()
  }, [loadSubscription])

  useEffect(() => {
    if (!user) return
    // Load profile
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
          if (data.avatar_url) {
            const { data: urlData } = supabase.storage
              .from('avatars')
              .getPublicUrl(data.avatar_url)
            if (urlData?.publicUrl) setAvatarUrl(urlData.publicUrl)
          }
        }
        setLoading(false)
      })

    // Load social data
    loadSocialProfile(user.id)
    loadSocialLinks(user.id)

    // Load stats
    supabase
      .from('sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .then(({ count }) => setTotalSessions(count ?? 0))

    supabase
      .from('competitions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .then(({ count }) => setTotalCompetitions(count ?? 0))

    // Load follow counts
    loadFollowCounts(user.id)
  }, [user, setLanguage, setAvatarUrl, loadSocialProfile, loadSocialLinks, loadFollowCounts])

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    e.target.value = ''

    setUploadingAvatar(true)
    try {
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${user.id}/avatar.${ext}`

      if (profile?.avatar_url) {
        await supabase.storage.from('avatars').remove([profile.avatar_url])
      }

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true })

      if (uploadError) throw uploadError

      await supabase.from('profiles').update({ avatar_url: path }).eq('id', user.id)
      setProfile((prev) => prev ? { ...prev, avatar_url: path } : prev)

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

      // Accumulate updates so rapid changes don't overwrite each other
      pendingUpdates.current = { ...pendingUpdates.current, ...updates }

      if (saveTimeout.current) clearTimeout(saveTimeout.current)
      setSaving(true)

      saveTimeout.current = setTimeout(async () => {
        const toSave = { ...pendingUpdates.current }
        pendingUpdates.current = {}
        await supabase.from('profiles').update(toSave).eq('id', user.id)
        setSaving(false)
      }, 1200)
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

  const tools = [
    { icon: Brain, label: t('tools.aiCoach'), sub: t('tools.aiCoachSub'), path: '/ai/insights', color: '#A78BFA' },
    { icon: Scale, label: t('tools.weight'), sub: t('tools.weightSub'), path: '/profile/weight', color: '#67E8F9' },
    { icon: Trophy, label: t('tools.competitions'), sub: t('tools.competitionsSub'), path: '/profile/competitions', color: '#F5A623' },
    { icon: Target, label: t('tools.myGame'), sub: t('tools.myGameSub'), path: '/profile/game-plan', color: '#34D399' },
    { icon: Timer, label: t('tools.timer'), sub: t('tools.timerSub'), path: '/tools/timer', color: '#F06060' },
  ]

  return (
    <div className="pt-2 pb-32">
      {/* Saving indicator */}
      {saving && (
        <div className="fixed right-4 top-4 z-50 flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-white/50">
          <Loader2 className="size-3 animate-spin" />
          {t('profile.saving')}
        </div>
      )}

      {/* Profile Header */}
      <div className="mb-6 flex flex-col items-center">
        <button
          type="button"
          onClick={() => avatarInputRef.current?.click()}
          className="group relative mb-3 flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08]"
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="text-3xl font-bold text-white">{userInitial}</span>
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

        <h2 className="font-heading text-lg font-semibold text-white">
          {profile?.display_name ?? 'BJJ Practitioner'}
        </h2>

        {profile?.username && (
          <p className="text-sm text-white/40">@{profile.username}</p>
        )}

        {(profile?.city || profile?.country) && (
          <div className="mt-1.5 flex items-center gap-1 text-xs text-white/30">
            <MapPin className="size-3" />
            {[profile.city, profile.country ? countries.getName(profile.country, language) : null].filter(Boolean).join(', ')}
          </div>
        )}

        {selectedBelt && (
          <BeltDisplay color={selectedBelt.color} rank={profile?.belt_rank ?? 'white'} degrees={profile?.belt_degrees ?? 0} />
        )}

        {profile?.bio && (
          <p className="mt-4 w-full max-w-[280px] break-words text-center text-xs text-white/50">{profile.bio}</p>
        )}

        {/* Social links */}
        {socialLinks.length > 0 && (
          <div className="mt-3 flex gap-2">
            {socialLinks.map((link) => (
              <a
                key={link.platform}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex size-8 items-center justify-center rounded-full bg-white/[0.06] transition-colors active:bg-white/[0.1]"
              >
                <SocialIcon platform={link.platform} className="size-3.5 text-white/50" />
              </a>
            ))}
          </div>
        )}

        {/* Stats row */}
        <div className="mt-4 flex gap-6">
          <button
            onClick={() => profile?.username && navigate(`/user/${profile.username}/followers`)}
            className="flex flex-col items-center"
          >
            <span className="font-heading text-lg font-semibold text-white">
              {user ? (countsMap[user.id]?.followers ?? 0) : 0}
            </span>
            <span className="text-[10px] text-white/30">{t('social.followers' as any)}</span>
          </button>
          <button
            onClick={() => profile?.username && navigate(`/user/${profile.username}/following`)}
            className="flex flex-col items-center"
          >
            <span className="font-heading text-lg font-semibold text-white">
              {user ? (countsMap[user.id]?.following ?? 0) : 0}
            </span>
            <span className="text-[10px] text-white/30">{t('social.following' as any)}</span>
          </button>
          <div className="flex flex-col items-center">
            <span className="font-heading text-lg font-semibold text-white">{totalSessions}</span>
            <span className="text-[10px] text-white/30">{t('profile.totalSessions' as any)}</span>
          </div>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="mb-6 flex rounded-xl bg-white/[0.03] p-1">
        {(['profile', 'settings'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="relative flex-1 rounded-lg py-2 text-xs font-medium"
          >
            {activeTab === tab && (
              <motion.div
                layoutId="profile-tab"
                className="absolute inset-0 rounded-lg border border-white/[0.08] bg-white/[0.08]"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
            <span className={`relative z-10 ${activeTab === tab ? 'text-white' : 'text-white/40'}`}>
              {tab === 'profile' ? t('profile.tabProfile' as any) : t('profile.tabSettings' as any)}
            </span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <AnimatePresence mode="wait">
        {activeTab === 'profile' ? (
          <motion.div
            key="profile"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* Bio & City editable */}
            <section className="mb-6">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
                {t('profile.bio' as any)}
              </p>
              <textarea
                value={profile?.bio ?? ''}
                onChange={(e) => saveProfile({ bio: e.target.value || null } as any)}
                placeholder={t('profile.bioPlaceholder' as any)}
                maxLength={160}
                rows={2}
                className="w-full rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 text-sm text-white placeholder:text-white/20 focus:border-white/[0.12] focus:outline-none"
              />
            </section>

            <section className="mb-6">
              <LocationSelector
                country={profile?.country ?? null}
                city={profile?.city ?? null}
                onChangeCountry={(c) => {
                  const updates: Partial<Profile> = { country: c }
                  if (!c) updates.city = null
                  saveProfile(updates)
                }}
                onChangeCity={(c) => saveProfile({ city: c })}
              />
            </section>

            {/* Visibility toggle */}
            <section className="mb-6">
              <div className="flex items-center justify-between rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
                <div className="flex items-center gap-3">
                  {profile?.is_public ? (
                    <Eye className="size-4 text-emerald-400/60" />
                  ) : (
                    <EyeOff className="size-4 text-white/30" />
                  )}
                  <div>
                    <p className="text-sm text-white/70">{t('profile.visibility' as any)}</p>
                    <p className="text-[10px] text-white/30">{t('profile.visibilityHint' as any)}</p>
                  </div>
                </div>
                <button
                  onClick={() => saveProfile({ is_public: !profile?.is_public } as any)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    profile?.is_public
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : 'bg-white/[0.06] text-white/40'
                  }`}
                >
                  {profile?.is_public ? t('profile.public' as any) : t('profile.private' as any)}
                </button>
              </div>
            </section>

            {/* Social links */}
            <section className="mb-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('social.links' as any)}
                </p>
                {!showAddLink && (
                  <button
                    onClick={() => setShowAddLink(true)}
                    className="flex items-center gap-1 text-xs text-white/40 transition-colors active:text-white/60"
                  >
                    <Plus className="size-3" />
                    {t('social.addLink' as any)}
                  </button>
                )}
              </div>

              {/* Add link form */}
              <AnimatePresence>
                {showAddLink && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mb-3 overflow-hidden rounded-[14px] border border-white/[0.08] bg-white/[0.04] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-medium text-white/60">{t('social.addLink' as any)}</p>
                      <button onClick={() => { setShowAddLink(false); setNewLinkUrl('') }}>
                        <X className="size-4 text-white/30" />
                      </button>
                    </div>
                    {/* Platform selector */}
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {(Object.keys(SOCIAL_PLATFORM_LABELS) as SocialPlatform[])
                        .filter((p) => !socialLinks.some((l) => l.platform === p))
                        .map((platform) => (
                          <button
                            key={platform}
                            onClick={() => setNewLinkPlatform(platform)}
                            className={`rounded-lg px-2.5 py-1.5 text-[10px] font-medium transition-colors ${
                              newLinkPlatform === platform
                                ? 'bg-white/[0.12] text-white'
                                : 'bg-white/[0.04] text-white/30'
                            }`}
                          >
                            {SOCIAL_PLATFORM_LABELS[platform]}
                          </button>
                        ))}
                    </div>
                    {/* URL input */}
                    <input
                      type="url"
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder={t('social.urlPlaceholder' as any)}
                      className="mb-3 w-full rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/[0.12] focus:outline-none"
                    />
                    <button
                      disabled={!newLinkUrl.trim() || savingLink}
                      onClick={async () => {
                        if (!user || !newLinkUrl.trim()) return
                        setSavingLink(true)
                        await setSocialLink(user.id, newLinkPlatform, newLinkUrl.trim())
                        setNewLinkUrl('')
                        setShowAddLink(false)
                        setSavingLink(false)
                      }}
                      className="w-full rounded-xl bg-white/[0.1] py-2.5 text-xs font-medium text-white transition-colors disabled:opacity-30 active:bg-white/[0.15]"
                    >
                      {t('common.save' as any)}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Existing links */}
              <div className="space-y-2">
                {socialLinks.map((link) => (
                  <div key={link.platform} className="flex items-center gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-3">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-white/[0.06]">
                      <SocialIcon platform={link.platform} className="size-4 text-white/50" />
                    </div>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-0 flex-1"
                    >
                      <p className="text-xs font-medium text-white/60">{SOCIAL_PLATFORM_LABELS[link.platform]}</p>
                      <p className="truncate text-[10px] text-white/30">{link.url}</p>
                    </a>
                    <button
                      onClick={async () => {
                        if (!user) return
                        await removeSocialLink(user.id, link.platform)
                      }}
                      className="flex size-7 items-center justify-center rounded-full transition-colors active:bg-red-500/10"
                    >
                      <Trash2 className="size-3.5 text-white/20" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </motion.div>
        ) : (
          <motion.div
            key="settings"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.2 }}
          >
            {/* Tools */}
            <section className="mb-6">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
                {t('tools.title')}
              </p>
              <div className="space-y-2">
                {tools.map((tool) => (
                  <motion.button
                    key={tool.path}
                    onClick={() => navigate(tool.path)}
                    whileTap={{ scale: 0.98 }}
                    className="flex w-full items-center gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-3 text-left transition-colors active:bg-white/[0.06]"
                  >
                    <div
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${tool.color}12` }}
                    >
                      <tool.icon className="size-5" style={{ color: tool.color }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white">{tool.label}</p>
                      <p className="mt-0.5 text-xs text-white/35">{tool.sub}</p>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-white/15" />
                  </motion.button>
                ))}
              </div>
            </section>

            {/* My referral code */}
            <MyReferralSection />

            {/* Redeem code */}
            <RedeemCodeSection />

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
                                '--tw-ring-color': `${color}90`,
                              } as React.CSSProperties}
                            />
                          )}
                        </motion.div>
                        {isSelected && (
                          <span className="text-[10px] font-medium text-white">{label}</span>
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
                  <div className="flex justify-center gap-3">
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
                              backgroundColor: isActive ? '#FFFFFF' : 'rgba(255,255,255,0.06)',
                              boxShadow: isActive ? '0 0 8px rgba(255,255,255,0.25)' : 'none',
                              border: degree === 0 ? '1px solid rgba(255,255,255,0.1)' : 'none',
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
              <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
                <span className="mb-3 block text-sm text-white/70">{t('profile.weeklyGoal')}</span>
                <div className="flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => saveProfile({ weekly_goal: Math.max(1, (profile?.weekly_goal ?? 3) - 1) })}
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
                    onClick={() => saveProfile({ weekly_goal: Math.min(14, (profile?.weekly_goal ?? 3) + 1) })}
                    className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.08] active:bg-white/[0.12]"
                  >
                    <Plus className="size-4 text-white/70" />
                  </button>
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
                              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                            />
                          )}
                          <span className={`relative z-10 ${isActive ? 'text-white' : 'text-white/40'}`}>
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

            {/* Bug Report */}
            <section className="mb-6">
              <button
                onClick={() => navigate('/profile/bug-report')}
                className="flex w-full items-center justify-center gap-2 rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-sm text-white/50 transition-colors active:bg-white/[0.06]"
              >
                {t('bugReport.title' as any)}
              </button>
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
          </motion.div>
        )}
      </AnimatePresence>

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

function RedeemCodeSection() {
  const { t } = useTranslation()
  const { loadSubscription } = useSubscriptionStore()
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState<{ days: number; expires: string } | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = code.trim()
    if (!trimmed || submitting) return
    setSubmitting(true)
    setSuccess(null)
    try {
      const res: any = await apiFetch('/codes/redeem', {
        method: 'POST',
        body: JSON.stringify({ code: trimmed }),
      })
      setSuccess({ days: res.granted_days, expires: res.new_expires_at })
      setCode('')
      loadSubscription()
      const dayLabel = res.granted_days === 1 ? 'día' : 'días'
      toast.success(`¡Código aplicado! ${res.granted_days} ${dayLabel} Pro añadidos.`)
    } catch (e: any) {
      toast.error(e.message || 'No se pudo canjear el código')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="mb-6">
      <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
        {t('profile.redeemTitle' as any)}
      </p>
      <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10">
            <Ticket className="size-5 text-emerald-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">
              {t('profile.redeemHeading' as any)}
            </p>
            <p className="text-xs text-white/40">
              {t('profile.redeemHint' as any)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="EARLYBIRD"
            maxLength={32}
            className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 font-mono text-sm tracking-wider text-white placeholder:text-white/20 focus:border-white/[0.16] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!code.trim() || submitting}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white/90 px-4 py-2.5 text-sm font-semibold text-[#080B12] transition-opacity disabled:opacity-30"
          >
            {submitting ? <Loader2 className="size-4 animate-spin" /> : t('profile.redeemApply' as any)}
          </button>
        </form>

        {success && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-400/20 bg-emerald-500/[0.06] p-3">
            <Check className="mt-0.5 size-4 shrink-0 text-emerald-400" />
            <div className="text-xs text-emerald-200">
              <span className="font-semibold">+{success.days} {success.days === 1 ? 'día' : 'días'} Pro</span>
              <span className="text-emerald-300/70"> · activo hasta {new Date(success.expires).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

interface MyReferralSummary {
  referral_code: string | null
  invited_count: number
  rewarded_count: number
  pending_count: number
  days_earned: number
  was_referred_by: {
    username: string | null
    display_name: string | null
    status: string
    days_received: number | null
  } | null
}

function MyReferralSection() {
  const [summary, setSummary] = useState<MyReferralSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    apiFetch<MyReferralSummary>('/codes/my-referral')
      .then(setSummary)
      .catch(() => setSummary(null))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <section className="mb-6">
        <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
          <Loader2 className="mx-auto size-4 animate-spin text-white/30" />
        </div>
      </section>
    )
  }

  if (!summary || !summary.referral_code) return null

  const code = summary.referral_code
  const shareUrl = `${window.location.origin}/auth/register?ref=${code}`
  const shareText = `Únete a MatNotes con mi código ${code} y consigue días Pro gratis: ${shareUrl}`

  const handleCopy = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    toast.success('Código copiado')
    setTimeout(() => setCopied(false), 1500)
  }

  const handleShare = async () => {
    if (navigator.share) {
      try { await navigator.share({ text: shareText }) } catch { /* user cancelled */ }
    } else {
      navigator.clipboard.writeText(shareText)
      toast.success('Enlace copiado al portapapeles')
    }
  }

  return (
    <section className="mb-6">
      <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
        Invita amigos
      </p>
      <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10">
            <Gift className="size-5 text-amber-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Tu código de referido</p>
            <p className="text-xs text-white/40">Compártelo y ambos ganaréis días Pro gratis.</p>
          </div>
        </div>

        {/* Code box */}
        <div className="flex items-stretch gap-2">
          <div className="flex flex-1 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-500/[0.06] py-3 font-mono text-lg font-bold tracking-widest text-amber-300">
            {code}
          </div>
          <button
            onClick={handleCopy}
            className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02] text-white/70 transition-colors active:bg-white/[0.06]"
            title="Copiar"
          >
            {copied ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
          </button>
          <button
            onClick={handleShare}
            className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02] text-white/70 transition-colors active:bg-white/[0.06]"
            title="Compartir"
          >
            <Share2 className="size-4" />
          </button>
        </div>

        {/* Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="Invitados" value={summary.invited_count} />
          <Stat label="Pagados" value={summary.rewarded_count} accent="emerald" />
          <Stat label="Días ganados" value={summary.days_earned} accent="amber" />
        </div>

        {summary.was_referred_by && (
          <p className="mt-3 text-[11px] text-white/40">
            Te invitó <span className="text-white/70">@{summary.was_referred_by.username || '—'}</span>
            {summary.was_referred_by.status === 'rewarded' && summary.was_referred_by.days_received
              ? ` · recibiste ${summary.was_referred_by.days_received} días Pro`
              : summary.was_referred_by.status === 'pending'
                ? ' · pendiente de Pro'
                : ''}
          </p>
        )}
      </div>
    </section>
  )
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: 'emerald' | 'amber' }) {
  const cls = accent === 'emerald' ? 'text-emerald-300' : accent === 'amber' ? 'text-amber-300' : 'text-white'
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5 text-center">
      <p className={`text-base font-bold tabular-nums ${cls}`}>{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-white/40">{label}</p>
    </div>
  )
}
