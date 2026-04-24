import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Calendar,
  Clock,
  Activity,
  Loader2,
  RefreshCw,
  Sparkles,
  MessageCircle,
  Target,
  TrendingUp,
} from 'lucide-react'
import { useAiStore } from '@/stores/ai-store'
import { useTranslation } from '@/lib/i18n'

const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
}

export default function WeeklySummaryPage() {
  const navigate = useNavigate()
  const {
    weeklySummary,
    loadingSummary,
    error,
    loadLatestSummary,
    generateWeeklySummary,
    clearError,
  } = useAiStore()
  const { t } = useTranslation()

  useEffect(() => {
    loadLatestSummary()
  }, [loadLatestSummary])

  const maxAreaCount = weeklySummary
    ? Math.max(...weeklySummary.areas_trained.map((a) => a.count), 1)
    : 1

  const totalSparring = weeklySummary
    ? weeklySummary.sparring_record.wins +
      weeklySummary.sparring_record.losses +
      weeklySummary.sparring_record.draws
    : 0

  return (
    <div className="pb-28 pt-2">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 flex items-center gap-3"
      >
        <button
          onClick={() => navigate('/home')}
          className="flex size-9 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.03] text-white/60 transition-colors active:bg-white/[0.08]"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="flex items-center gap-2">
          <Calendar className="size-5 text-[#A78BFA]/70" />
          <h1 className="font-heading text-lg font-semibold text-white">{t('ai.weeklySummary')}</h1>
        </div>
      </motion.div>

      {/* Error state */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-4 rounded-[14px] border border-red-500/20 bg-red-500/[0.06] p-4 backdrop-blur-xl"
          >
            <p className="mb-2 text-sm text-red-300">{error}</p>
            <button
              onClick={() => {
                clearError()
                generateWeeklySummary()
              }}
              className="flex items-center gap-1.5 text-xs font-medium text-red-300/80 transition-colors hover:text-red-200"
            >
              <RefreshCw className="size-3" />
              {t('ai.tryAgain')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading state */}
      {loadingSummary && !weeklySummary && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center py-16"
        >
          <motion.div
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
            className="mb-5 flex size-16 items-center justify-center rounded-full bg-[#A78BFA]/[0.08] ring-1 ring-[#A78BFA]/[0.15]"
          >
            <Loader2 className="size-7 animate-spin text-[#A78BFA]/60" />
          </motion.div>
          <p className="text-sm text-white/50">{t('ai.generatingSummary')}</p>
        </motion.div>
      )}

      {/* Empty state */}
      {!weeklySummary && !loadingSummary && !error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center py-16 text-center"
        >
          <div className="mb-5 flex size-20 items-center justify-center rounded-full bg-[#A78BFA]/[0.06] ring-1 ring-[#A78BFA]/[0.12]">
            <Calendar className="size-9 text-[#A78BFA]/50" />
          </div>
          <h2 className="mb-1.5 text-lg font-semibold text-white">{t('ai.noSummaryYet')}</h2>
          <p className="mb-8 max-w-[260px] text-sm leading-relaxed text-zinc-500">
            {t('ai.noSummarySub')}
          </p>
          <button
            onClick={generateWeeklySummary}
            disabled={loadingSummary}
            className="flex items-center gap-2 rounded-[14px] border border-white/[0.1] bg-white/[0.06] px-6 py-3 text-sm font-medium text-white backdrop-blur-xl transition-all active:bg-white/[0.1]"
          >
            <Sparkles className="size-4 text-[#A78BFA]/70" />
            {t('ai.generateSummary')}
          </button>
        </motion.div>
      )}

      {/* Summary content */}
      {weeklySummary && !loadingSummary && (
        <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-4">
          {/* Period + Stats */}
          <motion.div
            variants={itemVariants}
            className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
          >
            <p className="mb-3 text-lg font-semibold text-white">{weeklySummary.period}</p>
            <div className="flex gap-4">
              <div className="flex items-center gap-2">
                <Activity className="size-4 text-emerald-400/60" />
                <div>
                  <p className="text-lg font-bold text-white">{weeklySummary.sessions_count}</p>
                  <p className="text-[10px] text-white/30">{t('ai.sessions')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-blue-400/60" />
                <div>
                  <p className="text-lg font-bold text-white">
                    {weeklySummary.total_duration_minutes}
                  </p>
                  <p className="text-[10px] text-white/30">{t('ai.minutes')}</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Highlights */}
          {weeklySummary.highlights.length > 0 && (
            <motion.div
              variants={itemVariants}
              className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
            >
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="size-4 text-[#A78BFA]/60" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('ai.highlights')}
                </p>
              </div>
              <ul className="space-y-2">
                {weeklySummary.highlights.map((highlight, i) => (
                  <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-white/60">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#A78BFA]/40" />
                    {highlight}
                  </li>
                ))}
              </ul>
            </motion.div>
          )}

          {/* Areas Trained */}
          {weeklySummary.areas_trained.length > 0 && (
            <motion.div
              variants={itemVariants}
              className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
            >
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp className="size-4 text-white/30" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('ai.areasTrained')}
                </p>
              </div>
              <div className="space-y-3">
                {weeklySummary.areas_trained.map(({ category, count }) => {
                  const pct = (count / maxAreaCount) * 100
                  return (
                    <div key={category}>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-xs font-medium text-white/60">{category}</span>
                        <span className="text-xs text-white/35">{count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.04]">
                        <motion.div
                          className="h-full rounded-full bg-[#A78BFA]/50"
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ delay: 0.5, duration: 0.6, ease: 'easeOut' }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </motion.div>
          )}

          {/* Sparring Record */}
          {totalSparring > 0 && (
            <motion.div
              variants={itemVariants}
              className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
            >
              <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
                {t('ai.sparringRecord')}
              </p>
              <div className="flex items-center justify-center gap-6">
                <div className="text-center">
                  <p className="text-2xl font-bold text-emerald-400">
                    {weeklySummary.sparring_record.wins}
                  </p>
                  <p className="text-[10px] text-white/30">{t('ai.wins')}</p>
                </div>
                <div className="text-lg font-light text-white/15">-</div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-red-400">
                    {weeklySummary.sparring_record.losses}
                  </p>
                  <p className="text-[10px] text-white/30">{t('ai.losses')}</p>
                </div>
                <div className="text-lg font-light text-white/15">-</div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-zinc-400">
                    {weeklySummary.sparring_record.draws}
                  </p>
                  <p className="text-[10px] text-white/30">{t('ai.draws')}</p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Progress Notes */}
          {weeklySummary.progress_notes && (
            <motion.div
              variants={itemVariants}
              className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
            >
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
                {t('ai.progressNotes')}
              </p>
              <p className="text-sm leading-relaxed text-white/60">
                {weeklySummary.progress_notes}
              </p>
            </motion.div>
          )}

          {/* Next Week Plan */}
          {weeklySummary.next_week_plan && (
            <motion.div
              variants={itemVariants}
              className="rounded-[14px] border border-[#A78BFA]/[0.12] bg-[#A78BFA]/[0.04] p-4 backdrop-blur-xl"
            >
              <div className="mb-2 flex items-center gap-2">
                <Target className="size-4 text-[#A78BFA]/60" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#A78BFA]/40">
                  {t('ai.nextWeekPlan')}
                </p>
              </div>
              <p className="text-sm leading-relaxed text-white/70">
                {weeklySummary.next_week_plan}
              </p>
            </motion.div>
          )}

          {/* Coach Message */}
          {weeklySummary.coach_message && (
            <motion.div variants={itemVariants} className="px-2 py-3">
              <div className="mb-2 flex items-center gap-2">
                <MessageCircle className="size-3.5 text-white/20" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/20">
                  {t('ai.coachSays')}
                </p>
              </div>
              <p className="text-sm italic leading-relaxed text-white/40">
                &ldquo;{weeklySummary.coach_message}&rdquo;
              </p>
            </motion.div>
          )}

          {/* Re-generate button */}
          <motion.div variants={itemVariants} className="pt-2">
            <button
              onClick={generateWeeklySummary}
              disabled={loadingSummary}
              className="flex w-full items-center justify-center gap-2 rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-6 py-3 text-sm text-white/50 backdrop-blur-xl transition-all active:bg-white/[0.06] disabled:opacity-40"
            >
              <RefreshCw className={`size-3.5 ${loadingSummary ? 'animate-spin' : ''}`} />
              {t('ai.regenerateSummary')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </div>
  )
}
