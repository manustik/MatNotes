import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Plus, Trophy, MapPin, Calendar, Loader2 } from 'lucide-react'
import { useCompetitionStore } from '@/stores/competition-store'
import type { Competition } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'

function getRecord(comp: Competition) {
  const matches = comp.matches ?? []
  const wins = matches.filter((m) => m.result?.startsWith('win_')).length
  const losses = matches.filter((m) => m.result?.startsWith('loss_')).length
  const draws = matches.filter((m) => m.result === 'draw').length
  return { wins, losses, draws }
}

export default function CompetitionsPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { competitions, loading, loadCompetitions } = useCompetitionStore()

  useEffect(() => {
    loadCompetitions()
  }, [loadCompetitions])

  return (
    <div className="pt-2">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="flex size-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]"
          >
            <ArrowLeft className="size-4 text-white/70" />
          </button>
          <h1 className="font-heading text-lg font-semibold text-white">{t('competitions.title')}</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/profile/competitions/new')}
          className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white/70 backdrop-blur-xl transition-colors hover:bg-white/[0.08]"
        >
          <Plus className="size-3.5" />
          {t('competitions.new')}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-5 animate-spin text-white/30" />
        </div>
      ) : competitions.length === 0 ? (
        <div className="py-16 text-center">
          <Trophy className="mx-auto mb-3 size-8 text-white/10" />
          <p className="text-sm text-white/30">{t('competitions.noCompetitions')}</p>
          <p className="mt-1 text-xs text-white/15">{t('competitions.noCompetitionsSub')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {competitions.map((comp, i) => {
            const { wins, losses, draws } = getRecord(comp)
            return (
              <motion.button
                key={comp.id}
                type="button"
                onClick={() => navigate(`/profile/competitions/${comp.id}`)}
                className="flex w-full items-center gap-4 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 text-left backdrop-blur-xl transition-colors hover:bg-white/[0.05]"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]">
                  <Trophy className="size-4 text-amber-400/70" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-sm font-semibold text-white">
                    {comp.name}
                  </p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-white/30">
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3" />
                      {new Date(comp.date).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    {comp.location && (
                      <span className="flex items-center gap-1 truncate">
                        <MapPin className="size-3 shrink-0" />
                        {comp.location}
                      </span>
                    )}
                  </div>
                </div>
                {(comp.matches ?? []).length > 0 && (
                  <div className="shrink-0 text-right">
                    <div className="flex items-center gap-1 text-xs font-medium">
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
                  </div>
                )}
              </motion.button>
            )
          })}
        </div>
      )}
    </div>
  )
}
