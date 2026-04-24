import { useEffect, useMemo, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, BookOpen, TrendingUp, Brain, Sparkles, Calendar } from 'lucide-react'
import { useSessionStore } from '@/stores/session-store'
import { useAiStore } from '@/stores/ai-store'
import { useTranslation } from '@/lib/i18n'
import { SessionCard } from '@/components/session/session-card'
import { isThisWeek } from '@/lib/utils/date'

const containerVariants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
}

function SkeletonCard({ delay = 0 }: { delay?: number }) {
  return (
    <div
      className="animate-pulse rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="h-4 w-20 rounded bg-white/[0.06]" />
        <div className="h-5 w-12 rounded-full bg-white/[0.06]" />
      </div>
      <div className="mb-3 flex gap-1.5">
        <div className="h-5 w-16 rounded-full bg-white/[0.06]" />
        <div className="h-5 w-20 rounded-full bg-white/[0.06]" />
        <div className="h-5 w-14 rounded-full bg-white/[0.06]" />
      </div>
      <div className="space-y-1.5">
        <div className="h-3.5 w-full rounded bg-white/[0.06]" />
        <div className="h-3.5 w-3/4 rounded bg-white/[0.06]" />
      </div>
    </div>
  )
}

function InfiniteScrollTrigger({ onTrigger, loading }: { onTrigger: () => void; loading: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const triggered = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !loading && !triggered.current) {
          triggered.current = true
          onTrigger()
        }
      },
      { rootMargin: '200px' }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [onTrigger, loading])

  // Reset trigger when loading finishes
  useEffect(() => {
    if (!loading) triggered.current = false
  }, [loading])

  return (
    <div ref={ref} className="flex justify-center py-4">
      {loading && (
        <div className="size-5 animate-spin rounded-full border-2 border-white/10 border-t-white/40" />
      )}
    </div>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const { sessions, loading, loadInitial, hasMore, loadMore } = useSessionStore()
  const { weeklySummary, loadLatestSummary } = useAiStore()
  const { t } = useTranslation()

  useEffect(() => {
    loadInitial()
    loadLatestSummary()
  }, [loadInitial, loadLatestSummary])

  const weekStats = useMemo(() => {
    const weekSessions = sessions.filter((s) => isThisWeek(s.date))
    const count = weekSessions.length
    const ratings = weekSessions.map((s) => s.rating).filter((r): r is number => r != null)
    const avg = ratings.length > 0 ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '—'
    return { count, avg }
  }, [sessions])

  return (
    <div className="pt-2">
      {/* AI Coach card */}
      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => navigate('/ai/insights')}
        className="mb-3 flex w-full items-center gap-4 rounded-[14px] border border-[#A78BFA]/[0.1] bg-[#A78BFA]/[0.04] p-4 text-left backdrop-blur-xl transition-colors active:bg-[#A78BFA]/[0.07]"
      >
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#A78BFA]/[0.08]">
          <Brain className="size-6 text-[#A78BFA]/60" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-white">{t('home.aiCoach')}</p>
          <p className="text-xs text-white/40">{t('home.aiCoachSub')}</p>
        </div>
        <Sparkles className="size-4 text-[#A78BFA]/40" />
      </motion.button>

      {/* Weekly AI Summary preview */}
      {weeklySummary && (
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          onClick={() => navigate('/ai/weekly-summary')}
          className="mb-3 flex w-full items-center gap-4 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-3.5 text-left backdrop-blur-xl transition-colors active:bg-white/[0.06]"
        >
          <Calendar className="size-4 shrink-0 text-[#A78BFA]/50" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-white/60">
              {weeklySummary.period} — {weeklySummary.sessions_count} sessions
            </p>
            {weeklySummary.highlights.length > 0 && (
              <p className="mt-0.5 truncate text-[11px] text-white/30">
                {weeklySummary.highlights[0]}
              </p>
            )}
          </div>
          <span className="text-[10px] text-white/25">{t('common.view')}</span>
        </motion.button>
      )}

      {/* Weekly summary */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 flex items-center gap-4 rounded-[14px] border border-white/[0.08] bg-white/[0.04] p-4 backdrop-blur-xl"
      >
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/[0.06]">
          <TrendingUp className="size-6 text-white/60" />
        </div>
        <div className="flex-1">
          <p className="mb-0.5 text-[10px] font-medium uppercase tracking-widest text-white/30">
            {t('home.thisWeek')}
          </p>
          <p className="text-lg text-white">
            <span className="font-bold">{weekStats.count}</span>
            <span className="text-zinc-400"> {t('home.sessions')} · </span>
            <span className="font-bold">{weekStats.avg}</span>
            <span className="text-zinc-400"> {t('home.avg')}</span>
          </p>
        </div>
      </motion.div>

      {/* Loading state — 3 skeletons with stagger */}
      {loading && sessions.length === 0 && (
        <div className="space-y-3">
          <SkeletonCard delay={0} />
          <SkeletonCard delay={120} />
          <SkeletonCard delay={240} />
        </div>
      )}

      {/* Empty state */}
      {!loading && sessions.length === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center py-20 text-center"
        >
          <div className="mb-5 flex size-20 items-center justify-center rounded-full bg-white/[0.03] ring-1 ring-white/[0.06]">
            <BookOpen className="size-9 text-zinc-600" />
          </div>
          <h2 className="mb-1.5 text-lg font-semibold text-white">{t('home.noSessions')}</h2>
          <p className="mb-8 max-w-[240px] text-sm leading-relaxed text-zinc-500">
            {t('home.noSessionsSub')}
          </p>
          <button
            onClick={() => navigate('/session/new')}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.15] bg-white/[0.12] px-6 py-2.5 text-sm font-medium text-white backdrop-blur-xl transition-colors active:bg-white/[0.18]"
          >
            <Plus className="size-4" />
            {t('home.logSession')}
          </button>
        </motion.div>
      )}

      {/* Session list */}
      <AnimatePresence mode="popLayout">
        {sessions.length > 0 && (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-3"
          >
            {/* Section label */}
            <p className="text-[10px] font-medium uppercase tracking-widest text-white/25">
              {t('home.recentSessions')}
            </p>

            {sessions.map((session) => (
              <motion.div key={session.id} variants={itemVariants} layout>
                <SessionCard session={session} />
              </motion.div>
            ))}

            {/* Infinite scroll sentinel */}
            {hasMore && (
              <InfiniteScrollTrigger onTrigger={loadMore} loading={loading} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
