import { useEffect, useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, MapPin, Clock, Loader2, ChevronDown } from 'lucide-react'
import { AnimatePresence } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { useTranslation } from '@/lib/i18n'
import { LikeButton } from '@/components/social/like-button'
import { CommentsSection } from '@/components/social/comments-section'
import type { BeltRank, TechniqueCategory, SparringResult } from '@/lib/types'
import { CATEGORY_COLORS, SPARRING_RESULT_LABELS } from '@/lib/types'

const BELT_COLORS: Record<BeltRank, string> = {
  white: '#F5F5F5', blue: '#1565C0', purple: '#7B1FA2', brown: '#5D4037', black: '#212121',
}

interface SessionData {
  id: string
  date: string
  notes: string | null
  rating: number | null
  gi_type: string | null
  session_type: string | null
  duration_minutes: number | null
  user_id: string
  techniques: Array<{ id: string; name: string; category: string }>
  photos: Array<{ id: string; storage_path: string; caption: string | null }>
  sparring_rounds: Array<{ id: string; partner_name: string; result: SparringResult | null; submission_used: string | null; notes: string | null; round_number: number }>
  profile: {
    display_name: string | null
    username: string | null
    avatar_url: string | null
    belt_rank: BeltRank
    city: string | null
  }
  likes_count: number
  comments_count: number
}

export default function SharedSessionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [session, setSession] = useState<SessionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({})
  const [expandedRound, setExpandedRound] = useState<string | null>(null)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return

    const load = async () => {
      // Load session with techniques, photos, sparring rounds
      const { data, error } = await supabase
        .from('sessions')
        .select('*, session_techniques(technique_id, techniques(*)), photos(*), sparring_rounds(*)')
        .eq('id', id)
        .eq('is_shared', true)
        .single()

      if (error || !data) {
        setLoading(false)
        return
      }

      // Load profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('display_name, username, avatar_url, belt_rank, city')
        .eq('id', data.user_id)
        .single()

      // Count likes and comments
      const { count: likesCount } = await supabase
        .from('likes')
        .select('id', { count: 'exact', head: true })
        .eq('session_id', id)

      const { count: commentsCount } = await supabase
        .from('comments')
        .select('id', { count: 'exact', head: true })
        .eq('session_id', id)

      const techniques = (data.session_techniques ?? []).map((st: any) => st.techniques).filter(Boolean)

      const photos = data.photos ?? []

      setSession({
        id: data.id,
        date: data.date,
        notes: data.notes,
        rating: data.rating,
        gi_type: data.gi_type,
        session_type: data.session_type,
        duration_minutes: data.duration_minutes,
        user_id: data.user_id,
        techniques,
        photos,
        sparring_rounds: (data.sparring_rounds ?? []).sort((a: any, b: any) => a.round_number - b.round_number),
        profile: profile ?? { display_name: null, username: null, avatar_url: null, belt_rank: 'white' as BeltRank, city: null },
        likes_count: likesCount ?? 0,
        comments_count: commentsCount ?? 0,
      })

      // Get signed URLs for photos
      if (photos.length > 0) {
        const urls: Record<string, string> = {}
        for (const photo of photos) {
          const { data: signedData } = await supabase.storage
            .from('session-photos')
            .createSignedUrl(photo.storage_path, 3600)
          if (signedData?.signedUrl) urls[photo.id] = signedData.signedUrl
        }
        setPhotoUrls(urls)
      }

      setLoading(false)
    }

    load()
  }, [id])

  if (loading) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-white/40" />
      </div>
    )
  }

  if (!session) {
    return (
      <div className="px-4 pb-32 pt-4">
        <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-sm text-white/50">
          <ArrowLeft className="size-4" />
          {t('common.back' as any)}
        </button>
        <p className="py-12 text-center text-sm text-white/30">{t('session.notFound' as any)}</p>
      </div>
    )
  }

  const avatarUrl = session.profile.avatar_url
    ? supabase.storage.from('avatars').getPublicUrl(session.profile.avatar_url).data?.publicUrl
    : null
  const userInitial = session.profile.display_name?.charAt(0).toUpperCase() ?? '?'

  const dateStr = new Date(session.date).toLocaleDateString(undefined, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  return (
    <div className="px-4 pb-32 pt-4">
      <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-sm text-white/50">
        <ArrowLeft className="size-4" />
        {t('common.back' as any)}
      </button>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {/* User header */}
        <button
          onClick={() => session.profile.username && navigate(`/user/${session.profile.username}`)}
          className="mb-4 flex items-center gap-3"
        >
          <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08]">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="size-full object-cover" />
            ) : (
              <span className="text-lg font-bold text-white">{userInitial}</span>
            )}
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold text-white">{session.profile.display_name}</span>
              <div className="h-2 w-8 rounded-full" style={{ backgroundColor: BELT_COLORS[session.profile.belt_rank] }} />
            </div>
            {session.profile.username && (
              <span className="text-xs text-white/40">@{session.profile.username}</span>
            )}
          </div>
        </button>

        {/* Date */}
        <p className="mb-4 text-xs capitalize text-white/30">{dateStr}</p>

        {/* Session meta */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {session.gi_type && (
            <span className="rounded-lg bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/50">
              {session.gi_type === 'gi' ? 'Gi' : session.gi_type === 'nogi' ? 'No-Gi' : 'Both'}
            </span>
          )}
          {session.session_type && (
            <span className="rounded-lg bg-white/[0.06] px-3 py-1 text-xs font-medium capitalize text-white/50">
              {session.session_type.replace('_', ' ')}
            </span>
          )}
          {session.duration_minutes && (
            <span className="flex items-center gap-1 rounded-lg bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/50">
              <Clock className="size-3" />
              {session.duration_minutes} min
            </span>
          )}
          {session.rating != null && (
            <span className={`rounded-lg px-3 py-1 text-xs font-bold ${
              session.rating <= 3 ? 'bg-red-500/10 text-red-400'
              : session.rating <= 6 ? 'bg-amber-500/10 text-amber-400'
              : 'bg-emerald-500/10 text-emerald-400'
            }`}>
              {session.rating}/10
            </span>
          )}
        </div>

        {/* Techniques */}
        {session.techniques.length > 0 && (
          <div className="mb-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
              {t('session.techniques' as any)}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {session.techniques.map((tech) => {
                const color = CATEGORY_COLORS[tech.category as TechniqueCategory] ?? '#888'
                return (
                  <span
                    key={tech.id}
                    className="rounded-full px-2.5 py-1 text-xs font-medium"
                    style={{ backgroundColor: `${color}14`, color: `${color}CC` }}
                  >
                    {tech.name}
                  </span>
                )
              })}
            </div>
          </div>
        )}

        {/* Notes */}
        {session.notes && (
          <div className="mb-4 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/60">{session.notes}</p>
          </div>
        )}

        {/* Photos */}
        {session.photos.length > 0 && (
          <div className="mb-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
              {t('session.photos' as any)}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {session.photos.map((photo) => {
                const url = photoUrls[photo.id]
                if (!url) return null
                return (
                  <button
                    key={photo.id}
                    onClick={() => setLightboxUrl(url)}
                    className="aspect-square overflow-hidden rounded-xl"
                  >
                    <img src={url} alt={photo.caption ?? ''} className="size-full object-cover" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Sparring rounds — tap to expand detail */}
        {session.sparring_rounds.length > 0 && (
          <div className="mb-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
              Sparring ({session.sparring_rounds.length})
            </p>
            <div className="space-y-2">
              {session.sparring_rounds.map((round) => {
                const isExpanded = expandedRound === round.id
                const hasDetail = round.submission_used || round.notes
                return (
                  <button
                    key={round.id}
                    onClick={() => setExpandedRound(isExpanded ? null : round.id)}
                    className="w-full rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-left transition-colors active:bg-white/[0.06]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-white/20">R{round.round_number}</span>
                        <span className="text-sm text-white/60">{round.partner_name}</span>
                        {hasDetail && (
                          <ChevronDown className={`size-3 text-white/15 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        )}
                      </div>
                      {round.result && (
                        <span className={`text-xs font-medium ${
                          round.result === 'submission' || round.result === 'positional_win' ? 'text-emerald-400'
                          : round.result === 'submitted' || round.result === 'positional_loss' ? 'text-red-400'
                          : 'text-white/30'
                        }`}>
                          {SPARRING_RESULT_LABELS[round.result]}
                        </span>
                      )}
                    </div>
                    <AnimatePresence>
                      {isExpanded && hasDetail && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-2 overflow-hidden border-t border-white/[0.04] pt-2"
                        >
                          {round.submission_used && (
                            <p className="text-xs text-white/40">
                              <span className="text-white/20">Submission:</span> {round.submission_used}
                            </p>
                          )}
                          {round.notes && (
                            <p className="mt-1 text-xs text-white/40">{round.notes}</p>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Likes & Comments */}
        <div className="flex items-center gap-4 border-t border-white/[0.06] pt-4">
          <LikeButton sessionId={session.id} initialCount={session.likes_count} />
          <CommentsSection sessionId={session.id} initialCount={session.comments_count} />
        </div>
      </motion.div>

      {/* Photo lightbox */}
      <AnimatePresence>
        {lightboxUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxUrl(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          >
            <motion.img
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              src={lightboxUrl}
              alt=""
              className="max-h-[85dvh] max-w-full rounded-xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
