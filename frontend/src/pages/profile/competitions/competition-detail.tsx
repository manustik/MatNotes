import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Trash2, MapPin, Calendar, Loader2, Trophy, Edit2 } from 'lucide-react'
import { toast } from 'sonner'
import { useCompetitionStore } from '@/stores/competition-store'
import type { Competition } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'

export default function CompetitionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { getById, deleteCompetition, deleteMatch } = useCompetitionStore()
  const [comp, setComp] = useState<Competition | null>(null)
  const [loading, setLoading] = useState(true)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    if (!id) return
    getById(id)
      .then(setComp)
      .catch(() => toast.error(t('competitions.notFound')))
      .finally(() => setLoading(false))
  }, [id, getById])

  const handleDelete = async () => {
    if (!id) return
    try {
      await deleteCompetition(id)
      toast.success(t('competitions.deleted'))
      navigate('/profile/competitions', { replace: true })
    } catch {
      toast.error(t('competitions.failedDelete'))
    }
  }

  const handleDeleteMatch = async (matchId: string) => {
    try {
      await deleteMatch(matchId)
      if (comp) {
        setComp({
          ...comp,
          matches: (comp.matches ?? []).filter((m) => m.id !== matchId),
        })
      }
      toast.success(t('competitions.matchDeleted'))
    } catch {
      toast.error(t('competitions.failedDeleteMatch'))
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080B12]">
        <Loader2 className="size-5 animate-spin text-white/30" />
      </div>
    )
  }

  if (!comp) {
    return (
      <div className="pt-2">
        <button
          type="button"
          onClick={() => navigate('/profile/competitions')}
          className="flex size-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]"
        >
          <ArrowLeft className="size-4 text-white/70" />
        </button>
        <p className="mt-12 text-center text-sm text-white/30">{t('competitions.notFound')}</p>
      </div>
    )
  }

  const matches = comp.matches ?? []
  const wins = matches.filter((m) => m.result?.startsWith('win_')).length
  const losses = matches.filter((m) => m.result?.startsWith('loss_')).length
  const draws = matches.filter((m) => m.result === 'draw').length

  const isWin = (result: string | null) => result?.startsWith('win_')
  const isLoss = (result: string | null) => result?.startsWith('loss_')

  return (
    <div className="pt-2">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/profile/competitions')}
          className="flex size-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]"
        >
          <ArrowLeft className="size-4 text-white/70" />
        </button>
        <h1 className="truncate font-heading text-lg font-semibold text-white">{comp.name}</h1>
      </div>

      {/* Info Card */}
      <motion.div
        className="mb-6 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex flex-wrap gap-3 text-xs text-white/40">
          <span className="flex items-center gap-1">
            <Calendar className="size-3" />
            {new Date(comp.date).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          {comp.location && (
            <span className="flex items-center gap-1">
              <MapPin className="size-3" />
              {comp.location}
            </span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {comp.weight_class && (
            <span className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-white/50">
              {comp.weight_class}
            </span>
          )}
          {comp.gi_nogi && (
            <span className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-white/50">
              {comp.gi_nogi === 'gi' ? 'Gi' : 'No-Gi'}
            </span>
          )}
        </div>
      </motion.div>

      {/* Record */}
      {matches.length > 0 && (
        <motion.div
          className="mb-6 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
        >
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('competitions.record')}
          </p>
          <div className="flex items-center gap-3 font-heading text-2xl font-bold">
            <span className="text-emerald-400">{wins}W</span>
            <span className="text-white/15">-</span>
            <span className="text-red-400">{losses}L</span>
            {draws > 0 && (
              <>
                <span className="text-white/15">-</span>
                <span className="text-white/40">{draws}D</span>
              </>
            )}
          </div>
        </motion.div>
      )}

      {/* Matches */}
      <div className="mb-6">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
          {t('competitions.matches')}
        </p>
        {matches.length === 0 ? (
          <p className="py-8 text-center text-xs text-white/20">{t('competitions.noMatchesRecorded')}</p>
        ) : (
          <div className="space-y-2">
            {matches
              .sort((a, b) => a.match_number - b.match_number)
              .map((match, i) => (
                <motion.div
                  key={match.id}
                  className={`rounded-[12px] border p-3 ${
                    isWin(match.result)
                      ? 'border-emerald-500/10 bg-emerald-500/[0.03]'
                      : isLoss(match.result)
                        ? 'border-red-500/10 bg-red-500/[0.03]'
                        : 'border-white/[0.06] bg-white/[0.03]'
                  }`}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">{match.opponent_name}</p>
                      {match.result && (
                        <p
                          className={`mt-0.5 text-xs font-medium ${
                            isWin(match.result)
                              ? 'text-emerald-400'
                              : isLoss(match.result)
                                ? 'text-red-400'
                                : 'text-white/40'
                          }`}
                        >
                          {t(`matchResult.${match.result}` as any)}
                        </p>
                      )}
                      {match.submission_used && (
                        <p className="mt-0.5 text-xs text-white/30">{match.submission_used}</p>
                      )}
                      {match.notes && (
                        <p className="mt-1 text-xs text-white/20">{match.notes}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteMatch(match.id)}
                      className="mt-0.5 text-white/15 transition-colors hover:text-red-400"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </motion.div>
              ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => navigate(`/profile/competitions/${id}/edit`)}
          className="flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-white/[0.1] bg-white/[0.06] px-4 py-3 text-sm font-medium text-white transition-colors active:bg-white/[0.1]"
        >
          <Edit2 className="size-4" />
          {t('common.edit')}
        </button>
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          className="flex items-center justify-center gap-2 rounded-[14px] border border-red-500/20 bg-red-500/[0.06] px-5 py-3 text-sm font-medium text-red-400 transition-colors active:bg-red-500/10"
        >
          <Trash2 className="size-4" />
          {t('common.delete')}
        </button>
      </div>

      {/* Delete Confirmation */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowDeleteConfirm(false)}
          >
            <motion.div
              className="mx-6 w-full max-w-sm rounded-2xl border border-white/[0.08] bg-[#0E1219] p-6"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-2 flex items-center gap-2">
                <Trophy className="size-4 text-red-400" />
                <h3 className="font-heading text-base font-semibold text-white">
                  {t('competitions.deleteConfirmTitle')}
                </h3>
              </div>
              <p className="mb-6 text-sm text-white/50">
                {t('competitions.deleteConfirmSub')}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/[0.08]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex-1 rounded-xl border border-red-500/20 bg-red-500/[0.1] py-2.5 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/[0.15]"
                >
                  {t('common.delete')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
