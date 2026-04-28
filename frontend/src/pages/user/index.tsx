import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, MapPin, Loader2, Clock } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useTranslation } from '@/lib/i18n'
import { useAuthStore } from '@/stores/auth-store'
import { useSocialStore } from '@/stores/social-store'
import { FollowButton } from '@/components/social/follow-button'
import { LikeButton } from '@/components/social/like-button'
import { CommentsSection } from '@/components/social/comments-section'
import type { BeltRank, SocialLink, SocialPlatform, GiType, SessionType, TechniqueCategory } from '@/lib/types'
import { CATEGORY_COLORS } from '@/lib/types'
import { SOCIAL_PLATFORM_LABELS } from '@/lib/types'
import { SocialIcon } from '@/components/social/social-icons'
import { useModerationStore } from '@/stores/moderation-store'
import { ReportModal } from '@/components/social/report-modal'
import countriesLib from 'i18n-iso-countries'
import esLocale from 'i18n-iso-countries/langs/es.json'
import enLocale from 'i18n-iso-countries/langs/en.json'

countriesLib.registerLocale(esLocale)
countriesLib.registerLocale(enLocale)

const BELT_COLORS: Record<BeltRank, string> = {
  white: '#F5F5F5',
  blue: '#1565C0',
  purple: '#7B1FA2',
  brown: '#5D4037',
  black: '#212121',
}


interface PublicProfile {
  id: string
  display_name: string | null
  avatar_url: string | null
  username: string | null
  belt_rank: BeltRank
  belt_degrees: number
  country: string | null
  city: string | null
  bio: string | null
  is_public: boolean
}

function BeltDisplay({ color, rank, degrees }: { color: string; rank: BeltRank; degrees: number }) {
  const tabColor = rank === 'black' ? '#C62828' : '#212121'
  const beltBorder = rank === 'white' ? 'rgba(255,255,255,0.15)' : undefined
  const stripeColor = '#FFFFFF'
  const tipColor = rank === 'black' ? '#212121' : color

  const tipWidth = 16
  const tabWidth = 34
  const bodyWidth = 140 - tabWidth - tipWidth

  return (
    <div className="mt-2 flex items-center">
      <svg width="140" height="14" viewBox="0 0 140 14" fill="none">
        <rect x="0" y="0" width={bodyWidth} height="14" rx="2" fill={color}
          stroke={beltBorder} strokeWidth={beltBorder ? 0.5 : 0} />
        <rect x={bodyWidth} y="0" width={tabWidth} height="14" fill={tabColor} />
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
        <rect x={bodyWidth + tabWidth} y="0" width={tipWidth} height="14" rx="2" fill={tipColor}
          stroke={beltBorder} strokeWidth={beltBorder ? 0.5 : 0} />
      </svg>
    </div>
  )
}

export default function PublicProfilePage() {
  const { username } = useParams<{ username: string }>()
  const navigate = useNavigate()
  const { t, language } = useTranslation()
  const { user } = useAuthStore()
  const { countsMap, loadFollowCounts } = useSocialStore()
  const { blockUser, blockedUsers, loadBlockedUsers } = useModerationStore()

  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([])
  const [avatarPublicUrl, setAvatarPublicUrl] = useState<string | null>(null)
  const [totalSessions, setTotalSessions] = useState(0)
  const [totalCompetitions, setTotalCompetitions] = useState(0)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [userSessions, setUserSessions] = useState<any[]>([])

  useEffect(() => {
    if (!username) return

    const loadProfile = async () => {
      // Fetch profile by username
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url, username, belt_rank, belt_degrees, country, city, bio, is_public')
        .eq('username', username)
        .single()

      if (error || !data) {
        setNotFound(true)
        setLoading(false)
        return
      }

      // If it's the current user, redirect to own profile
      if (user && data.id === user.id) {
        navigate('/profile', { replace: true })
        return
      }

      // If profile is private, hide sensitive info
      if (!data.is_public) {
        data.city = null
        data.country = null
        data.bio = null
      }

      setProfile(data as PublicProfile)

      // Load avatar URL
      if (data.avatar_url) {
        const { data: urlData } = supabase.storage
          .from('avatars')
          .getPublicUrl(data.avatar_url)
        if (urlData?.publicUrl) setAvatarPublicUrl(urlData.publicUrl)
      }

      // Load social links
      const { data: links } = await supabase
        .from('social_links')
        .select('*')
        .eq('user_id', data.id)
        .order('created_at')
      if (links) setSocialLinks(links)

      // Load stats
      const { count: sessionsCount } = await supabase
        .from('sessions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', data.id)
      setTotalSessions(sessionsCount ?? 0)

      const { count: compsCount } = await supabase
        .from('competitions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', data.id)
      setTotalCompetitions(compsCount ?? 0)

      // Load follow counts
      loadFollowCounts(data.id)

      // Load sessions: all if public, only shared if private
      const sessionQuery = supabase
        .from('sessions')
        .select('*, session_techniques(technique_id, techniques(*))')
        .eq('user_id', data.id)
        .order('date', { ascending: false })
        .limit(20)

      if (!data.is_public) {
        sessionQuery.eq('is_shared', true)
      }

      const { data: sessionsData } = await sessionQuery
      setUserSessions(sessionsData ?? [])

      setLoading(false)
    }

    loadProfile()
  }, [username, user, navigate, loadFollowCounts])

  if (loading) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-white/40" />
      </div>
    )
  }

  if (notFound || !profile) {
    return (
      <div className="px-4 pb-32 pt-4">
        <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-sm text-white/50">
          <ArrowLeft className="size-4" />
          {t('common.back' as any)}
        </button>
        <div className="flex flex-col items-center justify-center py-20">
          <p className="text-lg font-semibold text-white/60">{t('profile.notFound' as any)}</p>
          <p className="mt-1 text-sm text-white/30">{t('profile.notFoundDesc' as any)}</p>
        </div>
      </div>
    )
  }

  const userInitial = profile.display_name?.charAt(0).toUpperCase() ?? '?'
  const beltColor = BELT_COLORS[profile.belt_rank]

  return (
    <div className="px-4 pb-32 pt-4">
      {/* Back button */}
      <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-sm text-white/50">
        <ArrowLeft className="size-4" />
        {t('common.back' as any)}
      </button>

      {/* Profile header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center"
      >
        {/* Avatar */}
        <div className="mb-3 flex size-24 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08]">
          {avatarPublicUrl ? (
            <img src={avatarPublicUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="text-3xl font-bold text-white">{userInitial}</span>
          )}
        </div>

        <h2 className="font-heading text-lg font-semibold text-white">
          {profile.display_name ?? 'BJJ Practitioner'}
        </h2>

        <p className="text-sm text-white/40">@{profile.username}</p>

        {(profile.city || profile.country) && (
          <div className="mt-1.5 flex items-center gap-1 text-xs text-white/30">
            <MapPin className="size-3" />
            {[profile.city, profile.country ? countriesLib.getName(profile.country, language) : null].filter(Boolean).join(', ')}
          </div>
        )}

        <BeltDisplay color={beltColor} rank={profile.belt_rank} degrees={profile.belt_degrees} />

        {profile.bio && (
          <p className="mt-4 w-full max-w-[280px] break-words text-center text-xs text-white/50">
            {profile.bio}
          </p>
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

        {/* Stats */}
        <div className="mt-4 flex gap-6">
          <button
            onClick={() => profile?.username && navigate(`/user/${profile.username}/followers`)}
            className="flex flex-col items-center"
          >
            <span className="font-heading text-lg font-semibold text-white">
              {countsMap[profile.id]?.followers ?? 0}
            </span>
            <span className="text-[10px] text-white/30">{t('social.followers' as any)}</span>
          </button>
          <button
            onClick={() => profile?.username && navigate(`/user/${profile.username}/following`)}
            className="flex flex-col items-center"
          >
            <span className="font-heading text-lg font-semibold text-white">
              {countsMap[profile.id]?.following ?? 0}
            </span>
            <span className="text-[10px] text-white/30">{t('social.following' as any)}</span>
          </button>
          <div className="flex flex-col items-center">
            <span className="font-heading text-lg font-semibold text-white">{totalSessions}</span>
            <span className="text-[10px] text-white/30">{t('profile.totalSessions' as any)}</span>
          </div>
        </div>

        {/* Follow button */}
        <div className="mt-6 w-full max-w-[200px]">
          <FollowButton userId={profile.id} />
        </div>

        {/* Block / Report */}
        <div className="mt-4 flex gap-3">
          <button
            onClick={() => setShowReport(true)}
            className="text-xs text-white/20 transition-colors active:text-white/40"
          >
            {t('moderation.reportTitle' as any)}
          </button>
          <span className="text-xs text-white/10">·</span>
          <button
            onClick={async () => {
              if (confirm(t('moderation.blockConfirm' as any))) {
                await blockUser(profile.id)
                navigate(-1)
              }
            }}
            className="text-xs text-red-400/40 transition-colors active:text-red-400/70"
          >
            {t('moderation.block' as any)}
          </button>
        </div>
      </motion.div>

      {/* Sessions */}
      {userSessions.length > 0 && (
        <div className="mt-6">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('profile.tabProfile' as any)} — {userSessions.length} {t('profile.totalSessions' as any).toLowerCase()}
          </p>
          <div className="space-y-3">
            {userSessions.map((session) => {
              const techniques = (session.session_techniques ?? [])
                .map((st: any) => st.techniques)
                .filter(Boolean)
              const dateStr = new Date(session.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

              return (
                <button
                  key={session.id}
                  onClick={() => navigate(`/discover/session/${session.id}`)}
                  className="w-full rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 text-left transition-colors active:bg-white/[0.06]"
                >
                  {/* Top row */}
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs text-white/30">{dateStr}</span>
                    {session.rating != null && (
                      <span className={`text-xs font-semibold ${
                        session.rating <= 3 ? 'text-red-400' : session.rating <= 6 ? 'text-amber-400' : 'text-emerald-400'
                      }`}>
                        {session.rating}/10
                      </span>
                    )}
                  </div>

                  {/* Meta */}
                  {(session.gi_type || session.session_type || session.duration_minutes) && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {session.gi_type && (
                        <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] text-white/40">
                          {session.gi_type === 'gi' ? 'Gi' : session.gi_type === 'nogi' ? 'No-Gi' : 'Both'}
                        </span>
                      )}
                      {session.session_type && (
                        <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] capitalize text-white/40">
                          {session.session_type.replace('_', ' ')}
                        </span>
                      )}
                      {session.duration_minutes && (
                        <span className="flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] text-white/40">
                          <Clock className="size-2.5" />
                          {session.duration_minutes}min
                        </span>
                      )}
                    </div>
                  )}

                  {/* Techniques */}
                  {techniques.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1">
                      {techniques.slice(0, 3).map((tech: any) => {
                        const color = CATEGORY_COLORS[tech.category as TechniqueCategory] ?? '#888'
                        return (
                          <span
                            key={tech.id}
                            className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                            style={{ backgroundColor: `${color}14`, color: `${color}CC` }}
                          >
                            {tech.name}
                          </span>
                        )
                      })}
                      {techniques.length > 3 && (
                        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-white/30">
                          +{techniques.length - 3}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Notes */}
                  {session.notes && (
                    <p className="line-clamp-2 text-xs text-white/30">{session.notes}</p>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Report Modal */}
      <ReportModal
        open={showReport}
        onClose={() => setShowReport(false)}
        targetType="user"
        targetId={profile.id}
      />
    </div>
  )
}
