import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Edit2, Trash2, Swords, FileText, Star, ChevronLeft, Camera, X as XIcon, Shirt, Dumbbell, Clock, Users } from 'lucide-react'
import { useSessionStore } from '@/stores/session-store'
import { supabase } from '@/lib/supabase'
import { useTranslation } from '@/lib/i18n'
import type { Session, TechniqueCategory } from '@/lib/types'
import { CATEGORY_COLORS } from '@/lib/types'
import { formatFullDate } from '@/lib/utils/date'
import { ratingColor } from '@/lib/utils/rating'

export default function SessionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { getById, deleteSession } = useSessionStore()
  const { t } = useTranslation()

  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [photoUrls, setPhotoUrls] = useState<{ id: string; url: string }[]>([])
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    getById(id)
      .then(async (s) => {
        setSession(s)
        // Load signed URLs for photos
        const urls: { id: string; url: string }[] = []
        for (const photo of s.photos ?? []) {
          const { data } = await supabase.storage
            .from('session-photos')
            .createSignedUrl(photo.storage_path, 3600)
          if (data?.signedUrl) {
            urls.push({ id: photo.id, url: data.signedUrl })
          }
        }
        setPhotoUrls(urls)
      })
      .catch(() => navigate('/home', { replace: true }))
      .finally(() => setLoading(false))
  }, [id, getById, navigate])

  const handleDelete = async () => {
    if (!id || deleting) return
    setDeleting(true)
    try {
      await deleteSession(id)
      navigate('/home', { replace: true })
    } catch (e) {
      console.error('Failed to delete:', e)
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="pt-2">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-32 rounded bg-white/[0.06]" />
          <div className="h-20 rounded-[14px] bg-white/[0.06]" />
          <div className="h-32 rounded-[14px] bg-white/[0.06]" />
        </div>
      </div>
    )
  }

  if (!session) return null

  const techniques = session.techniques ?? []
  const dateObj = new Date(session.date + (session.date.includes('T') ? '' : 'T00:00:00'))
  const dayOfWeek = dateObj.toLocaleDateString('en-US', { weekday: 'long' })
  const dateDisplay = dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <div className="pt-2">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={() => navigate(-1)}
          className="flex size-9 items-center justify-center rounded-full text-zinc-400 active:bg-white/[0.06]"
        >
          <ArrowLeft className="size-5" />
        </button>
        <button
          onClick={() => navigate('/home')}
          className="flex items-center gap-1 text-xs text-zinc-500 active:text-zinc-300"
        >
          <ChevronLeft className="size-3" />
          {t('session.backToFeed')}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        {/* Date — large and bold */}
        <div className="mb-6">
          <p className="text-[10px] font-medium uppercase tracking-widest text-white/30">
            {dayOfWeek}
          </p>
          <h1 className="text-2xl font-bold text-white">{dateDisplay}</h1>

          {/* Session metadata pills */}
          {(session.gi_type || session.session_type || session.duration_minutes) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {session.gi_type && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-white/40">
                  <Shirt className="size-3" />
                  {t(`giType.${session.gi_type}` as any)}
                </span>
              )}
              {session.session_type && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-white/40">
                  <Dumbbell className="size-3" />
                  {t(`sessionType.${session.session_type}` as any)}
                </span>
              )}
              {session.duration_minutes != null && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-white/40">
                  <Clock className="size-3" />
                  {session.duration_minutes >= 60
                    ? `${Math.floor(session.duration_minutes / 60)}h${session.duration_minutes % 60 ? ` ${session.duration_minutes % 60}m` : ''}`
                    : `${session.duration_minutes}m`}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Rating with visual bar */}
        {session.rating != null && (
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-1.5">
              <Star className="size-3.5 text-zinc-500" />
              <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {t('session.rating')}
              </h3>
            </div>
            <div className="flex items-center gap-4">
              <span className={`text-4xl font-bold ${ratingColor(session.rating)}`}>
                {session.rating}
                <span className="text-base text-zinc-600">/10</span>
              </span>
              <div className="flex-1">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(session.rating / 10) * 100}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut', delay: 0.2 }}
                    className={`h-full rounded-full ${
                      session.rating <= 3
                        ? 'bg-gradient-to-r from-red-500/60 to-red-400'
                        : session.rating <= 6
                          ? 'bg-gradient-to-r from-amber-500/60 to-amber-400'
                          : 'bg-gradient-to-r from-emerald-500/60 to-emerald-400'
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Techniques */}
        {techniques.length > 0 && (
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-1.5">
              <Swords className="size-3.5 text-zinc-500" />
              <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {t('session.techniques')}
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {techniques.map((t) => (
                <span
                  key={t.id}
                  className="rounded-full px-2.5 py-1 text-xs font-medium"
                  style={{
                    backgroundColor: `${CATEGORY_COLORS[t.category as TechniqueCategory]}15`,
                    color: CATEGORY_COLORS[t.category as TechniqueCategory],
                  }}
                >
                  {t.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {session.notes && (
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-1.5">
              <FileText className="size-3.5 text-zinc-500" />
              <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {t('session.notes')}
              </h3>
            </div>
            <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">
                {session.notes}
              </p>
            </div>
          </div>
        )}

        {/* Sparring Rounds */}
        {(session.sparring_rounds ?? []).length > 0 && (
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-1.5">
              <Users className="size-3.5 text-zinc-500" />
              <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {t('session.sparringRounds')}
              </h3>
              <span className="text-[10px] text-zinc-600">{session.sparring_rounds!.length}</span>
            </div>
            <div className="space-y-2">
              {session.sparring_rounds!.map((round) => (
                <div
                  key={round.id}
                  className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-4 py-3 backdrop-blur-xl"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-white">{round.partner_name}</span>
                    {round.result && (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        round.result === 'submission' || round.result === 'positional_win'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : round.result === 'submitted' || round.result === 'positional_loss'
                            ? 'bg-red-500/10 text-red-400'
                            : 'bg-white/[0.06] text-zinc-400'
                      }`}>
                        {t(`sparring.${round.result}` as any)}
                      </span>
                    )}
                  </div>
                  {round.submission_used && (
                    <p className="mt-1 text-xs text-white/30">{round.submission_used}</p>
                  )}
                  {round.notes && (
                    <p className="mt-1 text-xs text-zinc-500">{round.notes}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Photos */}
        {photoUrls.length > 0 && (
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-1.5">
              <Camera className="size-3.5 text-zinc-500" />
              <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {t('session.photos')}
              </h3>
              <span className="text-[10px] text-zinc-600">{photoUrls.length}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {photoUrls.map((photo) => (
                <button
                  key={photo.id}
                  onClick={() => setViewingPhoto(photo.url)}
                  className="overflow-hidden rounded-xl border border-white/[0.06] transition-transform active:scale-95"
                >
                  <img
                    src={photo.url}
                    alt=""
                    className="size-24 object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* Photo viewer overlay */}
      {viewingPhoto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-sm"
          onClick={() => setViewingPhoto(null)}
        >
          <button
            onClick={() => setViewingPhoto(null)}
            className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full bg-white/[0.1] text-white active:bg-white/[0.2]"
          >
            <XIcon className="size-5" />
          </button>
          <img
            src={viewingPhoto}
            alt=""
            className="max-h-[80vh] max-w-[90vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </motion.div>
      )}

      {/* Action buttons */}
      <div className="mt-4 border-t border-white/[0.06] pt-4">
        <div className="flex gap-3">
          <button
            onClick={() => navigate(`/session/${id}/edit`)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.06] py-3 text-sm font-medium text-white active:bg-white/[0.1]"
          >
            <Edit2 className="size-4" />
            {t('common.edit')}
          </button>
          <button
            onClick={() => setShowDeleteDialog(true)}
            className="flex items-center justify-center gap-2 rounded-xl border border-red-500/10 bg-red-500/[0.06] px-5 py-3 text-sm font-medium text-red-400 active:bg-red-500/10"
          >
            <Trash2 className="size-4" />
            {t('common.delete')}
          </button>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      {showDeleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-6 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm rounded-2xl border border-white/[0.06] bg-[#0F1219] p-6"
          >
            <h3 className="mb-2 text-lg font-semibold text-white">{t('session.deleteSession')}</h3>
            <p className="mb-6 text-sm text-zinc-400">
              {t('session.deleteConfirm')}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteDialog(false)}
                className="flex-1 rounded-xl bg-white/[0.06] py-2.5 text-sm font-medium text-zinc-300 active:bg-white/[0.1]"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 rounded-xl bg-red-500/20 py-2.5 text-sm font-medium text-red-400 active:bg-red-500/30 disabled:opacity-50"
              >
                {deleting ? t('session.deleting') : t('common.delete')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
