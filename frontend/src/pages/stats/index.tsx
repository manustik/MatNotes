import { useEffect, useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Activity, Flame, Star, TrendingUp, Calendar, Plus, ArrowUp, ArrowDown, Brain, Sparkles } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth-store'
import { useTranslation } from '@/lib/i18n'
import { CATEGORY_COLORS } from '@/lib/types'
import type { TechniqueCategory } from '@/lib/types'

interface SessionRow {
  id: string
  date: string
  rating: number | null
}

interface TechniqueCount {
  category: TechniqueCategory
  count: number
}

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, type: 'spring' as const, stiffness: 300, damping: 24 },
  }),
}

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export default function StatsPage() {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [sessions, setSessions] = useState<SessionRow[]>([])
  const [techniqueCounts, setTechniqueCounts] = useState<TechniqueCount[]>([])
  const [loading, setLoading] = useState(true)
  const [heatmapTooltip, setHeatmapTooltip] = useState<{
    x: number
    y: number
    date: string
    count: number
  } | null>(null)

  useEffect(() => {
    if (!user) return

    const load = async () => {
      setLoading(true)

      const [sessionsRes, techRes] = await Promise.all([
        supabase
          .from('sessions')
          .select('id, date, rating')
          .eq('user_id', user.id)
          .order('date', { ascending: false }),
        supabase
          .from('session_techniques')
          .select('technique_id, techniques(category)')
          .in(
            'session_id',
            (await supabase.from('sessions').select('id').eq('user_id', user.id)).data?.map((s) => s.id) ?? []
          ),
      ])

      setSessions(sessionsRes.data ?? [])

      // Count techniques by category
      const counts = new Map<TechniqueCategory, number>()
      for (const row of (techRes.data ?? []) as any[]) {
        const cat = row.techniques?.category as TechniqueCategory
        if (cat) counts.set(cat, (counts.get(cat) ?? 0) + 1)
      }
      setTechniqueCounts(
        Array.from(counts.entries())
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count)
      )

      setLoading(false)
    }

    load()
  }, [user])

  // Computed stats
  const totalSessions = sessions.length
  const avgRating = useMemo(() => {
    const rated = sessions.filter((s) => s.rating != null)
    if (rated.length === 0) return null
    return (rated.reduce((sum, s) => sum + (s.rating ?? 0), 0) / rated.length).toFixed(1)
  }, [sessions])

  const currentStreak = useMemo(() => {
    if (sessions.length === 0) return 0
    let streak = 0
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const sessionDays = new Set(
      sessions.map((s) => {
        const d = new Date(s.date)
        d.setHours(0, 0, 0, 0)
        return d.getTime()
      })
    )

    const day = new Date(today)
    if (!sessionDays.has(day.getTime())) {
      day.setDate(day.getDate() - 1)
      if (!sessionDays.has(day.getTime())) return 0
    }

    while (sessionDays.has(day.getTime())) {
      streak++
      day.setDate(day.getDate() - 1)
    }
    return streak
  }, [sessions])

  // Weekly trend: compare this week vs last week session counts
  const weeklyTrend = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const startOfThisWeek = new Date(today)
    startOfThisWeek.setDate(today.getDate() - today.getDay() + 1)
    const startOfLastWeek = new Date(startOfThisWeek)
    startOfLastWeek.setDate(startOfLastWeek.getDate() - 7)

    let thisWeek = 0
    let lastWeek = 0
    for (const s of sessions) {
      const d = new Date(s.date)
      d.setHours(0, 0, 0, 0)
      if (d >= startOfThisWeek && d <= today) thisWeek++
      else if (d >= startOfLastWeek && d < startOfThisWeek) lastWeek++
    }
    if (thisWeek > lastWeek) return 'up' as const
    if (thisWeek < lastWeek) return 'down' as const
    return 'same' as const
  }, [sessions])

  // Heatmap data — last 12 weeks
  const heatmapData = useMemo(() => {
    const weeks: { date: Date; count: number }[][] = []
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const sessionCounts = new Map<string, number>()
    for (const s of sessions) {
      const d = new Date(s.date)
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
      sessionCounts.set(key, (sessionCounts.get(key) ?? 0) + 1)
    }

    // Start from 11 weeks ago on Monday
    const start = new Date(today)
    start.setDate(start.getDate() - start.getDay() + 1 - 77) // 11 weeks back

    for (let w = 0; w < 12; w++) {
      const week: { date: Date; count: number }[] = []
      for (let d = 0; d < 7; d++) {
        const date = new Date(start)
        date.setDate(start.getDate() + w * 7 + d)
        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
        week.push({ date, count: sessionCounts.get(key) ?? 0 })
      }
      weeks.push(week)
    }
    return weeks
  }, [sessions])

  // Month labels for the heatmap
  const monthLabels = useMemo(() => {
    if (heatmapData.length === 0) return []
    const labels: { label: string; weekIndex: number }[] = []
    let lastMonth = -1
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    for (let w = 0; w < heatmapData.length; w++) {
      const firstDay = heatmapData[w][0]
      const month = firstDay.date.getMonth()
      if (month !== lastMonth) {
        labels.push({ label: monthNames[month], weekIndex: w })
        lastMonth = month
      }
    }
    return labels
  }, [heatmapData])

  // Rating trend — last 10 sessions
  const ratingTrend = useMemo(() => {
    return sessions
      .filter((s) => s.rating != null)
      .slice(0, 10)
      .reverse()
      .map((s) => ({ date: s.date, rating: s.rating! }))
  }, [sessions])

  const maxTechniqueCount = Math.max(...techniqueCounts.map((t) => t.count), 1)
  const totalTechniqueCount = techniqueCounts.reduce((sum, t) => sum + t.count, 0)

  // Training summary
  const monthlySessions = useMemo(() => {
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    return sessions.filter((s) => new Date(s.date) >= startOfMonth).length
  }, [sessions])

  const topCategory = techniqueCounts.length > 0 ? techniqueCounts[0] : null

  const handleHeatmapTap = useCallback((e: React.MouseEvent | React.TouchEvent, day: { date: Date; count: number }) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setHeatmapTooltip({
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
      date: day.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: day.count,
    })
    setTimeout(() => setHeatmapTooltip(null), 2000)
  }, [])

  const STAT_CARDS = [
    { key: 'sessions', label: t('stats.sessions'), value: totalSessions.toString(), icon: Activity, color: '#a78bfa' },
    { key: 'avgRating', label: t('stats.avgRating'), value: avgRating ?? '—', icon: Star, color: '#F5A623' },
    { key: 'streak', label: t('stats.streak'), value: `${currentStreak}d`, icon: Flame, color: '#F06060' },
  ]

  if (loading) {
    return (
      <div className="pt-2">
        <h1 className="mb-6 font-heading text-lg font-semibold text-white">{t('stats.title')}</h1>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-[120px] animate-pulse rounded-[14px] border border-white/[0.04] bg-white/[0.02]" />
          ))}
        </div>
        <div className="mt-6 h-[200px] animate-pulse rounded-[14px] border border-white/[0.04] bg-white/[0.02]" />
      </div>
    )
  }

  const hasData = sessions.length > 0

  return (
    <div className="pt-2">
      <h1 className="mb-6 font-heading text-lg font-semibold text-white">{t('stats.title')}</h1>

      {/* Training Summary */}
      {hasData && (
        <motion.div
          className="mb-6 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring' as const, stiffness: 300, damping: 24 }}
        >
          <p className="text-sm leading-relaxed text-white/60">
            {monthlySessions === 1
              ? t('stats.trainedTimes', { count: monthlySessions })
              : t('stats.trainedTimesPlural', { count: monthlySessions })}
            {topCategory && (
              <>
                {' '}{t('stats.mostPracticed')}{' '}
                <span className="font-semibold" style={{ color: CATEGORY_COLORS[topCategory.category] }}>
                  {t(`category.${topCategory.category}` as any)}
                </span>.
              </>
            )}
            {currentStreak > 0 && (
              <> {t('stats.streakMessage', { count: currentStreak })}</>
            )}
          </p>
        </motion.div>
      )}

      {/* Empty State */}
      {!hasData && (
        <motion.div
          className="mb-6 flex flex-col items-center rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-6 py-10 backdrop-blur-xl"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Activity className="mb-3 size-8 text-white/20" />
          <p className="mb-1 text-sm font-medium text-white/50">{t('stats.noSessionsYet')}</p>
          <p className="mb-5 text-center text-xs text-white/30">
            {t('stats.noSessionsSub')}
          </p>
          <button
            type="button"
            onClick={() => navigate('/session/new')}
            className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/[0.1]"
          >
            <Plus className="size-4" />
            {t('stats.logFirstSession')}
          </button>
        </motion.div>
      )}

      {/* Stat Cards */}
      <div className="mb-6 grid grid-cols-3 gap-2.5">
        {STAT_CARDS.map(({ key, label, value, icon: Icon, color }, i) => (
          <motion.div
            key={key}
            custom={i}
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col items-center rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-3 py-5 backdrop-blur-xl"
          >
            <div
              className="mb-3 flex size-9 items-center justify-center rounded-full"
              style={{ backgroundColor: `${color}12` }}
            >
              <Icon className="size-[18px]" style={{ color }} />
            </div>
            <div className="flex items-center gap-1">
              <span className="font-heading text-2xl font-bold text-white">{value}</span>
              {key === 'sessions' && weeklyTrend !== 'same' && (
                <span className={`${weeklyTrend === 'up' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {weeklyTrend === 'up' ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />}
                </span>
              )}
            </div>
            <span className="mt-1.5 text-[10px] font-medium text-white/30">{label}</span>
          </motion.div>
        ))}
      </div>

      {/* Training Heatmap */}
      <motion.section
        className="mb-6"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, type: 'spring' as const, stiffness: 300, damping: 24 }}
      >
        <div className="mb-3 flex items-center gap-2">
          <Calendar className="size-3.5 text-white/30" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('stats.trainingFrequency')}
          </p>
        </div>
        <div className="relative rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl">
          {/* Month labels */}
          <div className="mb-1.5 flex pl-6">
            {heatmapData.map((_, wi) => {
              const monthLabel = monthLabels.find((m) => m.weekIndex === wi)
              return (
                <div key={wi} className="flex-1 text-center">
                  {monthLabel && (
                    <span className="text-[9px] text-white/25">{monthLabel.label}</span>
                  )}
                </div>
              )
            })}
          </div>
          <div className="flex gap-[3px]">
            {/* Day labels */}
            <div className="flex w-5 shrink-0 flex-col gap-[3px]">
              {DAY_LABELS.map((label, i) => (
                <div key={i} className="flex aspect-square items-center justify-center">
                  {i % 2 === 0 && (
                    <span className="text-[8px] text-white/20">{label}</span>
                  )}
                </div>
              ))}
            </div>
            {heatmapData.map((week, wi) => (
              <div key={wi} className="flex flex-1 flex-col gap-[3px]">
                {week.map((day, di) => {
                  const isFuture = day.date > new Date()
                  const intensity = day.count === 0 ? 0 : Math.min(day.count, 3)
                  return (
                    <div
                      key={di}
                      className="aspect-square w-full cursor-pointer rounded-[3px] transition-colors"
                      style={{
                        backgroundColor: isFuture
                          ? 'transparent'
                          : intensity === 0
                            ? 'rgba(255,255,255,0.04)'
                            : intensity === 1
                              ? 'rgba(52,211,153,0.25)'
                              : intensity === 2
                                ? 'rgba(52,211,153,0.5)'
                                : 'rgba(52,211,153,0.8)',
                      }}
                      onClick={(e) => !isFuture && handleHeatmapTap(e, day)}
                    />
                  )
                })}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-[9px] text-white/20">
            <span>{t('stats.weeksAgo')}</span>
            <div className="flex items-center gap-1">
              <span>{t('stats.less')}</span>
              {[0.04, 0.25, 0.5, 0.8].map((op, i) => (
                <div
                  key={i}
                  className="size-2.5 rounded-[2px]"
                  style={{ backgroundColor: i === 0 ? `rgba(255,255,255,${op})` : `rgba(52,211,153,${op})` }}
                />
              ))}
              <span>{t('stats.more')}</span>
            </div>
          </div>

          {/* Heatmap tooltip */}
          <AnimatePresence>
            {heatmapTooltip && (
              <motion.div
                className="pointer-events-none fixed z-50 rounded-lg border border-white/[0.1] bg-[#0E1219] px-2.5 py-1.5 text-[10px] text-white shadow-lg"
                style={{
                  left: heatmapTooltip.x,
                  top: heatmapTooltip.y,
                  transform: 'translate(-50%, -100%)',
                }}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
              >
                <span className="font-medium">{heatmapTooltip.date}</span>
                <span className="ml-1.5 text-white/50">
                  {heatmapTooltip.count === 1 ? t('stats.heatmapSession', { count: heatmapTooltip.count }) : t('stats.heatmapSessions', { count: heatmapTooltip.count })}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.section>

      {/* Technique Distribution */}
      <motion.section
        className="mb-6"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, type: 'spring' as const, stiffness: 300, damping: 24 }}
      >
        <div className="mb-3 flex items-center gap-2">
          <TrendingUp className="size-3.5 text-white/30" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('stats.techniqueDistribution')}
          </p>
        </div>
        <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl">
          {techniqueCounts.length === 0 ? (
            <div className="flex flex-col items-center py-6">
              <p className="mb-3 text-center text-xs text-white/30">
                {t('stats.logWithTechniques')}
              </p>
              <button
                type="button"
                onClick={() => navigate('/session/new')}
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-white/50 transition-colors hover:bg-white/[0.08]"
              >
                <Plus className="size-3" />
                {t('stats.logSession')}
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {techniqueCounts.map(({ category, count }) => {
                const color = CATEGORY_COLORS[category]
                const pct = (count / maxTechniqueCount) * 100
                const pctOfTotal = totalTechniqueCount > 0 ? Math.round((count / totalTechniqueCount) * 100) : 0
                return (
                  <div key={category}>
                    <div className="mb-1.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className="size-2 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-xs font-medium text-white/70">
                          {t(`category.${category}` as any)}
                        </span>
                      </div>
                      <span className="text-xs text-white/40">
                        {count} <span className="text-white/25">({pctOfTotal}%)</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/[0.04]">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: color }}
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ delay: 0.5, duration: 0.6, ease: 'easeOut' }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </motion.section>

      {/* Rating Trend */}
      <motion.section
        className="mb-6"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45, type: 'spring' as const, stiffness: 300, damping: 24 }}
      >
        <div className="mb-3 flex items-center gap-2">
          <Star className="size-3.5 text-white/30" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('stats.ratingTrend')}
          </p>
        </div>
        <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl">
          <p className="mb-3 text-[10px] text-white/25">{t('stats.lastSessions')}</p>
          {ratingTrend.length < 2 ? (
            <div className="flex flex-col items-center py-6">
              <p className="mb-3 text-center text-xs text-white/30">
                {t('stats.rateAtLeast')}
              </p>
              <button
                type="button"
                onClick={() => navigate('/session/new')}
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-white/50 transition-colors hover:bg-white/[0.08]"
              >
                <Plus className="size-3" />
                {t('stats.logSession')}
              </button>
            </div>
          ) : (
            <div className="relative">
              {/* Horizontal grid lines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none" style={{ height: '120px' }}>
                {[10, 7.5, 5, 2.5, 0].map((val) => (
                  <div key={val} className="flex items-center">
                    <div className="w-full border-t border-white/[0.04]" />
                  </div>
                ))}
              </div>
              <div className="flex h-[120px] items-end gap-1">
                {ratingTrend.map((point, i) => {
                  const heightPct = (point.rating / 10) * 100
                  const color =
                    point.rating <= 3
                      ? 'rgba(240,96,96,0.7)'
                      : point.rating <= 6
                        ? 'rgba(245,166,35,0.7)'
                        : 'rgba(52,211,153,0.7)'
                  return (
                    <motion.div
                      key={i}
                      className="relative flex flex-1 flex-col items-center"
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ delay: 0.6 + i * 0.05, duration: 0.4, ease: 'easeOut' }}
                      style={{ originY: 1, height: '100%' }}
                    >
                      <div className="flex h-full w-full flex-col items-center justify-end">
                        <span className="mb-1 text-[9px] font-semibold text-white/50">
                          {point.rating}
                        </span>
                        <div
                          className="w-full rounded-t-sm"
                          style={{
                            height: `${heightPct}%`,
                            backgroundColor: color,
                            minHeight: '4px',
                          }}
                        />
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </motion.section>

      {/* AI Insights Link */}
      <motion.section
        className="mb-6"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55, type: 'spring' as const, stiffness: 300, damping: 24 }}
      >
        <div className="mb-3 flex items-center gap-2">
          <Brain className="size-3.5 text-[#A78BFA]/50" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('stats.aiAnalysis')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/ai/insights')}
          className="flex w-full items-center gap-3 rounded-[14px] border border-[#A78BFA]/[0.1] bg-[#A78BFA]/[0.04] p-4 text-left backdrop-blur-xl transition-colors active:bg-[#A78BFA]/[0.07]"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#A78BFA]/[0.08]">
            <Sparkles className="size-5 text-[#A78BFA]/60" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-white/80">{t('stats.getAiAnalysis')}</p>
            <p className="mt-0.5 text-[11px] text-white/35">
              {t('stats.aiAnalysisSub')}
            </p>
          </div>
          <span className="text-xs text-[#A78BFA]/50">&rarr;</span>
        </button>
      </motion.section>
    </div>
  )
}
