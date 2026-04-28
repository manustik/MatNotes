import { useEffect, useMemo, useRef, useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { BookOpen, TrendingUp, Brain, Sparkles, ChevronDown, Trophy, Target, MessageCircle, Lock, ArrowRight } from 'lucide-react'
import { useSessionStore } from '@/stores/session-store'
import { useAiStore } from '@/stores/ai-store'
import { useAuthStore } from '@/stores/auth-store'
import { useSubscriptionStore } from '@/stores/subscription-store'
import { supabase } from '@/lib/supabase'
import { useTranslation } from '@/lib/i18n'
import { SessionCard } from '@/components/session/session-card'
import { isThisWeek } from '@/lib/utils/date'
import { apiFetch } from '@/lib/api'

const containerVariants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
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

interface DailySuggestion {
  technique_name: string
  category: string
  suggestion: string
}

export default function HomePage() {
  const navigate = useNavigate()
  const { sessions, loading, loadInitial, hasMore, loadMore } = useSessionStore()
  const { weeklySummary, loadLatestSummary } = useAiStore()
  const user = useAuthStore((s) => s.user)
  const { isPro, isTrialing, trialDaysLeft, loadSubscription } = useSubscriptionStore()
  const { t } = useTranslation()
  const [summaryExpanded, setSummaryExpanded] = useState(false)
  const [weeklyGoal, setWeeklyGoal] = useState(3)
  const [dailySuggestion, setDailySuggestion] = useState<DailySuggestion | null>(null)
  const [suggestionLoading, setSuggestionLoading] = useState(false)

  useEffect(() => {
    loadInitial()
    loadLatestSummary()
    loadSubscription()
  }, [loadInitial, loadLatestSummary, loadSubscription])

  useEffect(() => {
    if (!isPro) return
    setSuggestionLoading(true)
    apiFetch<DailySuggestion>('/ai/daily-suggestion')
      .then(setDailySuggestion)
      .catch(() => {})
      .finally(() => setSuggestionLoading(false))
  }, [isPro])

  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('weekly_goal').eq('id', user.id).single()
      .then(({ data }) => { if (data?.weekly_goal) setWeeklyGoal(data.weekly_goal) })
  }, [user])

  const weekStats = useMemo(() => {
    const weekSessions = sessions.filter((s) => isThisWeek(s.date))
    const count = weekSessions.length
    const ratings = weekSessions.map((s) => s.rating).filter((r): r is number => r != null)
    const avg = ratings.length > 0 ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '—'
    return { count, avg }
  }, [sessions])

  return (
    <div className="pt-2">
      {/* Trial banner */}
      {isTrialing && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-3 rounded-[14px] border border-[#A78BFA]/15 p-3"
          style={{
            background: 'linear-gradient(135deg, rgba(167,139,250,0.08) 0%, rgba(139,92,246,0.04) 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="size-4 text-[#A78BFA]/60" />
              <span className="text-sm font-semibold text-white">{t('trial.banner' as any)}</span>
              <span className="rounded-full bg-[#A78BFA]/15 px-2 py-0.5 text-[10px] font-bold text-[#A78BFA]">
                {t('trial.daysLeft' as any, { count: trialDaysLeft })}
              </span>
            </div>
          </div>
          <button
            onClick={() => navigate('/upgrade')}
            className="mt-2 flex items-center gap-1 text-xs text-[#A78BFA]/70 transition-colors active:text-[#A78BFA]"
          >
            {t('trial.enjoyPro' as any)}
            <ArrowRight className="size-3" />
          </button>
        </motion.div>
      )}

      {/* AI Coach card */}
      <motion.button
        data-tour="ai-coach-card"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => navigate('/ai/insights')}
        className="mb-3 flex w-full items-center gap-4 rounded-[14px] border border-[#A78BFA]/[0.1] bg-[#A78BFA]/[0.04] p-4 text-left transition-colors active:bg-[#A78BFA]/[0.07]"
      >
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#A78BFA]/[0.08]">
          <Brain className="size-6 text-[#A78BFA]/60" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-white">{t('home.aiCoach')}</p>
            {isPro ? (
              <span className="rounded-full bg-[#A78BFA]/[0.1] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#A78BFA]">
                Pro
              </span>
            ) : (
              <span className="rounded-full bg-white/[0.04] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/30">
                {t('upgrade.freeAiLimit' as any)}
              </span>
            )}
          </div>
          <p className="text-xs text-white/40">{t('home.aiCoachSub')}</p>
        </div>
        <Sparkles className="size-4 text-[#A78BFA]/40" />
      </motion.button>

      {/* Weekly AI Summary — inline expandable */}
      {weeklySummary && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="mb-3 overflow-hidden rounded-[14px] border border-[#A78BFA]/[0.08] bg-[#A78BFA]/[0.03]"
        >
          <button
            onClick={() => setSummaryExpanded(!summaryExpanded)}
            className="flex w-full items-center gap-3 p-4 text-left active:bg-white/[0.02]"
          >
            <Sparkles className="size-4 shrink-0 text-[#A78BFA]/50" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white/70">
                {t('home.weeklySummary')}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-white/30">
                {weeklySummary.period} · {weeklySummary.sessions_count} {t('home.sessions')}
              </p>
            </div>
            <motion.div
              animate={{ rotate: summaryExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown className="size-4 text-white/20" />
            </motion.div>
          </button>

          <AnimatePresence>
            {summaryExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: 'easeInOut' }}
                className="overflow-hidden"
              >
                <div className="space-y-3 border-t border-white/[0.04] px-4 pb-4 pt-3">
                  {/* Highlights */}
                  {weeklySummary.highlights && weeklySummary.highlights.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-white/20">
                        Highlights
                      </p>
                      <div className="space-y-1">
                        {weeklySummary.highlights.map((h, i) => (
                          <p key={i} className="flex items-start gap-2 text-xs text-white/50">
                            <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[#A78BFA]/40" />
                            {h}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Sparring Record */}
                  {weeklySummary.sparring_record && (weeklySummary.sparring_record.wins > 0 || weeklySummary.sparring_record.losses > 0) && (
                    <div className="flex items-center gap-4">
                      <Trophy className="size-3.5 text-white/20" />
                      <div className="flex items-center gap-3 text-xs">
                        <span className="font-semibold text-emerald-400/70">{weeklySummary.sparring_record.wins}W</span>
                        <span className="text-white/15">·</span>
                        <span className="font-semibold text-red-400/70">{weeklySummary.sparring_record.losses}L</span>
                        <span className="text-white/15">·</span>
                        <span className="font-semibold text-white/30">{weeklySummary.sparring_record.draws}D</span>
                      </div>
                    </div>
                  )}

                  {/* Next Week Plan */}
                  {weeklySummary.next_week_plan && (
                    <div>
                      <div className="mb-1 flex items-center gap-1.5">
                        <Target className="size-3 text-white/20" />
                        <p className="text-[10px] font-bold uppercase tracking-widest text-white/20">
                          {t('ai.nextWeekPlan')}
                        </p>
                      </div>
                      <p className="text-xs leading-relaxed text-white/40">
                        {weeklySummary.next_week_plan}
                      </p>
                    </div>
                  )}

                  {/* Coach Message */}
                  {weeklySummary.coach_message && (
                    <div className="flex items-start gap-2 rounded-lg bg-white/[0.02] p-3">
                      <MessageCircle className="mt-0.5 size-3 shrink-0 text-[#A78BFA]/40" />
                      <p className="text-xs italic leading-relaxed text-white/35">
                        "{weeklySummary.coach_message}"
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Weekly stats + goal progress */}
      <motion.div
        data-tour="weekly-stats"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 rounded-[14px] border border-white/[0.08] bg-white/[0.04] p-4"
      >
        <div className="flex items-center gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/[0.06]">
            <TrendingUp className="size-6 text-white/60" />
          </div>
          <div className="flex-1">
            <p className="mb-0.5 text-[10px] font-medium uppercase tracking-widest text-white/30">
              {t('home.thisWeek')}
            </p>
            <p className="text-lg text-white">
              <span className="font-bold">{weekStats.count}</span>
              <span className="text-zinc-400">/{weeklyGoal} {t('home.sessions')} · </span>
              <span className="font-bold">{weekStats.avg}</span>
              <span className="text-zinc-400"> {t('home.avg')}</span>
            </p>
          </div>
        </div>
        {/* Progress bar */}
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            className="h-full rounded-full"
            style={{
              backgroundColor: weekStats.count >= weeklyGoal ? '#34D399' : '#A78BFA',
            }}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min((weekStats.count / weeklyGoal) * 100, 100)}%` }}
            transition={{ duration: 0.6, ease: 'easeOut', delay: 0.3 }}
          />
        </div>
        {weekStats.count >= weeklyGoal && (
          <p className="mt-2 text-[10px] font-medium text-emerald-400/70">
            {t('home.goalReached')}
          </p>
        )}
      </motion.div>

      {/* Daily Suggestion */}
      {isPro ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="mb-6 rounded-[14px] border border-white/[0.08] bg-white/[0.04] p-4"
        >
          <div className="mb-2 flex items-center gap-2">
            <Sparkles className="size-4 text-[#A78BFA]/50" />
            <p className="text-xs font-semibold text-white/70">{t('ai.dailySuggestion' as any)}</p>
          </div>
          {suggestionLoading ? (
            <div className="flex items-center gap-2 py-2">
              <div className="size-4 animate-spin rounded-full border-2 border-white/10 border-t-white/40" />
              <span className="text-xs text-white/30">{t('common.loading')}</span>
            </div>
          ) : dailySuggestion ? (
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="text-sm font-semibold text-white">{dailySuggestion.technique_name}</span>
                <span
                  className="rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                  style={{
                    backgroundColor: 'rgba(167,139,250,0.1)',
                    color: '#A78BFA',
                  }}
                >
                  {dailySuggestion.category}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-white/40">{dailySuggestion.suggestion}</p>
            </div>
          ) : (
            <p className="text-xs text-white/30">{t('ai.dailySuggestion' as any)}</p>
          )}
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="mb-6 rounded-[14px] border border-white/[0.06] bg-white/[0.02] p-4 opacity-60"
        >
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-white/[0.04]">
              <Lock className="size-4 text-white/20" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-white/40">{t('ai.dailySuggestion' as any)}</p>
              <button
                onClick={() => navigate('/upgrade')}
                className="mt-0.5 text-[11px] text-[#A78BFA]/50 transition-colors active:text-[#A78BFA]"
              >
                {t('ai.dailySuggestionLocked' as any)}
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Feed */}
      <AnimatePresence mode="wait">
        {loading && sessions.length === 0 ? (
          <motion.div
            key="skeleton"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-3"
          >
            <SkeletonCard delay={0} />
            <SkeletonCard delay={120} />
            <SkeletonCard delay={240} />
          </motion.div>
        ) : sessions.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center py-16 text-center"
          >
            <div className="mb-5 flex size-20 items-center justify-center rounded-full bg-white/[0.04] ring-1 ring-white/[0.08]">
              <BookOpen className="size-9 text-white/25" />
            </div>
            <h2 className="mb-1.5 text-lg font-semibold text-white">
              {t('home.noSessions')}
            </h2>
            <p className="mb-8 max-w-[260px] text-sm leading-relaxed text-zinc-500">
              {t('home.noSessionsSub')}
            </p>
            <button
              onClick={() => navigate('/session/new')}
              className="rounded-[14px] border border-white/[0.1] bg-white/[0.06] px-6 py-3 text-sm font-medium text-white active:bg-white/[0.1]"
            >
              {t('home.logSession')}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="feed"
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-3"
          >
            <p className="text-[10px] font-medium uppercase tracking-widest text-white/25">
              {t('home.recentSessions')}
            </p>

            {sessions.map((session) => (
              <motion.div key={session.id} variants={itemVariants} layout>
                <SessionCard
                  session={session}
                  onShareToggle={(id, isShared) => {
                    useSessionStore.setState((s) => ({
                      sessions: s.sessions.map((sess) =>
                        sess.id === id ? { ...sess, is_shared: isShared } : sess
                      ),
                    }))
                  }}
                />
              </motion.div>
            ))}

            {hasMore && (
              <InfiniteScrollTrigger onTrigger={loadMore} loading={loading} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
