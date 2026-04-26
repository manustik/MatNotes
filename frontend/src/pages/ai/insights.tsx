import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Brain,
  Sparkles,
  CheckCircle,
  AlertTriangle,
  Target,
  MessageCircle,
  TrendingUp,
  RefreshCw,
  Loader2,
  Info,
  ChevronDown,
  History,
} from 'lucide-react'
import { useAiStore } from '@/stores/ai-store'
import { useSubscriptionStore } from '@/stores/subscription-store'
import { useTranslation } from '@/lib/i18n'


const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' as const } },
}

const priorityColors: Record<string, string> = {
  high: 'bg-red-500/20 text-red-300 border-red-500/30',
  medium: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  low: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
}

const priorityOrder = { high: 0, medium: 1, low: 2 }

export default function AiInsightsPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { insights, loadingInsights, error, lastInsightsGenerated, generateInsights, clearError, insightsHistory, loadInsightsHistory } =
    useAiStore()
  const { tier, aiUsesThisMonth, loadSubscription } = useSubscriptionStore()

  const aiLimitReached = tier === 'free' && aiUsesThisMonth >= 1
  const [nothingNew, setNothingNew] = useState(false)
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)

  useEffect(() => {
    loadSubscription()
    loadInsightsHistory()
  }, [loadSubscription, loadInsightsHistory])

  const handleGenerate = useCallback(async () => {
    if (loadingInsights) return
    setNothingNew(false)
    try {
      await generateInsights()
      loadInsightsHistory()
    } catch {
      // Error handled by store
    }
  }, [loadingInsights, generateInsights, loadInsightsHistory])

  // Detect "nothing new" error from backend
  useEffect(() => {
    if (error && error.toLowerCase().includes('no new training data')) {
      setNothingNew(true)
    } else {
      setNothingNew(false)
    }
  }, [error])

  // Block button if insights exist (backend will validate changes)
  const hasExistingInsights = !!insights || insightsHistory.length > 0

  const sortedRecommendations = insights?.recommendations
    ? [...insights.recommendations].sort(
        (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
      )
    : []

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
          <Brain className="size-5 text-[#A78BFA]/70" />
          <h1 className="font-heading text-lg font-semibold text-white">{t('ai.coach')}</h1>
        </div>
      </motion.div>

      {/* Error state */}
      <AnimatePresence>
        {error && !nothingNew && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-4 rounded-[14px] border border-red-500/20 bg-red-500/[0.06] p-4"
          >
            <p className="mb-2 text-sm text-red-300">{t('ai.errorGeneric')}</p>
            <button
              onClick={() => {
                clearError()
                handleGenerate()
              }}
              className="flex items-center gap-1.5 text-xs font-medium text-red-300/80 transition-colors hover:text-red-200"
            >
              <RefreshCw className="size-3" />
              {t('ai.tryAgain')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Nothing new to analyze */}
      <AnimatePresence>
        {nothingNew && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-4 rounded-[14px] border border-[#A78BFA]/[0.15] bg-[#A78BFA]/[0.04] p-4"
          >
            <div className="flex gap-3">
              <Info className="mt-0.5 size-5 shrink-0 text-[#A78BFA]/60" />
              <div>
                <p className="mb-1 text-sm font-medium text-white/70">{t('ai.nothingNew')}</p>
                <p className="text-xs leading-relaxed text-white/40">{t('ai.nothingNewSub')}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty state */}
      {!insights && !loadingInsights && !error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center py-16 text-center"
        >
          <div className="mb-5 flex size-20 items-center justify-center rounded-full bg-[#A78BFA]/[0.06] ring-1 ring-[#A78BFA]/[0.12]">
            <Sparkles className="size-9 text-[#A78BFA]/50" />
          </div>
          <h2 className="mb-1.5 text-lg font-semibold text-white">
            {t('ai.yourCoach')}
          </h2>
          <p className="mb-8 max-w-[260px] text-sm leading-relaxed text-zinc-500">
            {t('ai.yourCoachSub')}
          </p>
        </motion.div>
      )}

      {/* Freemium gate */}
      {aiLimitReached && !loadingInsights && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6 rounded-[14px] border border-[#A78BFA]/[0.15] bg-[#A78BFA]/[0.04] p-5 text-center"
        >
          <p className="mb-1 text-sm font-medium text-white/70">
            {t('upgrade.aiLimitReached' as any)}
          </p>
          <p className="mb-4 text-xs text-white/40">
            {t('upgrade.upgradeForMore' as any)}
          </p>
          <button
            onClick={() => navigate('/upgrade')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.15] bg-white/[0.12] px-5 py-2.5 text-sm font-medium text-white transition-colors active:bg-white/[0.18]"
          >
            <Sparkles className="size-4 text-[#A78BFA]" />
            {t('upgrade.upgradeBtn' as any)}
          </button>
        </motion.div>
      )}

      {/* Generate button */}
      {!loadingInsights && !aiLimitReached && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6"
        >
          {hasExistingInsights && !nothingNew ? (
            <div className="space-y-2">
              <button
                onClick={handleGenerate}
                disabled={loadingInsights}
                className="flex w-full items-center justify-center gap-2 rounded-[14px] border border-white/[0.1] bg-white/[0.06] px-6 py-3.5 text-sm font-medium text-white transition-all active:bg-white/[0.1] disabled:opacity-40"
              >
                <Sparkles className="size-4 text-[#A78BFA]/70" />
                {t('ai.reanalyzeTraining')}
              </button>
              <p className="text-center text-[10px] text-white/25">
                {t('ai.onlyWithChanges')}
              </p>
            </div>
          ) : !nothingNew ? (
            <button
              onClick={handleGenerate}
              disabled={loadingInsights}
              className="flex w-full items-center justify-center gap-2 rounded-[14px] border border-white/[0.1] bg-white/[0.06] px-6 py-3.5 text-sm font-medium text-white transition-all active:bg-white/[0.1] disabled:opacity-40"
            >
              <Sparkles className="size-4 text-[#A78BFA]/70" />
              {t('ai.analyzeTraining')}
            </button>
          ) : null}
        </motion.div>
      )}

      {/* Loading state */}
      {loadingInsights && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center py-16"
        >
          <motion.div
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' as const }}
            className="mb-5 flex size-16 items-center justify-center rounded-full bg-[#A78BFA]/[0.08] ring-1 ring-[#A78BFA]/[0.15]"
          >
            <Loader2 className="size-7 animate-spin text-[#A78BFA]/60" />
          </motion.div>
          <p className="text-sm text-white/50">{t('ai.analyzing')}</p>
          <p className="mt-1 text-xs text-white/25">{t('ai.analyzingWait')}</p>
        </motion.div>
      )}

      {/* Results */}
      {insights && !loadingInsights && (
        <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-4">
          {/* Summary */}
          <motion.div
            variants={itemVariants}
            className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4"
          >
            <div className="mb-2 flex items-center gap-2">
              <Brain className="size-4 text-[#A78BFA]/60" />
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                {t('ai.overallAssessment')}
              </p>
            </div>
            <p className="text-sm leading-relaxed text-white/70">{insights.summary}</p>
          </motion.div>

          {/* Strengths */}
          {insights.strengths.length > 0 && (
            <motion.div variants={itemVariants}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <CheckCircle className="size-3.5 text-emerald-400/60" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('ai.strengths')}
                </p>
              </div>
              <div className="space-y-2">
                {insights.strengths.map((strength, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + i * 0.06 }}
                    className="flex gap-3 rounded-[14px] border border-emerald-500/[0.12] bg-emerald-500/[0.04] p-3.5"
                  >
                    <CheckCircle className="mt-0.5 size-4 shrink-0 text-emerald-400/60" />
                    <p className="text-sm leading-relaxed text-white/60">{strength}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Weaknesses */}
          {insights.weaknesses.length > 0 && (
            <motion.div variants={itemVariants}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <AlertTriangle className="size-3.5 text-amber-400/60" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('ai.weaknesses')}
                </p>
              </div>
              <div className="space-y-2">
                {insights.weaknesses.map((weakness, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + i * 0.06 }}
                    className="flex gap-3 rounded-[14px] border border-amber-500/[0.12] bg-amber-500/[0.04] p-3.5"
                  >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400/60" />
                    <p className="text-sm leading-relaxed text-white/60">{weakness}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Recommendations */}
          {sortedRecommendations.length > 0 && (
            <motion.div variants={itemVariants}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <Target className="size-3.5 text-white/30" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('ai.recommendations')}
                </p>
              </div>
              <div className="space-y-2">
                {sortedRecommendations.map((rec, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 + i * 0.06 }}
                    className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4"
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <p className="text-sm font-semibold text-white/80">{rec.title}</p>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${priorityColors[rec.priority]}`}
                      >
                        {rec.priority}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-white/45">{rec.description}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Technique Suggestions */}
          {insights.technique_suggestions.length > 0 && (
            <motion.div variants={itemVariants}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <TrendingUp className="size-3.5 text-white/30" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('ai.techniqueSuggestions')}
                </p>
              </div>
              <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
                <div className="space-y-3">
                  {insights.technique_suggestions.map((tech, i) => (
                    <div key={i} className={i > 0 ? 'border-t border-white/[0.04] pt-3' : ''}>
                      <p className="text-sm font-medium text-white">{tech.name}</p>
                      <p className="mt-1 text-xs leading-relaxed text-white/40">{tech.reason}</p>
                      {tech.drill && (
                        <p className="mt-1.5 rounded-lg bg-white/[0.03] px-3 py-2 text-xs text-white/50">
                          💡 {tech.drill}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* Weekly Focus */}
          {insights.weekly_focus && (
            <motion.div
              variants={itemVariants}
              className="rounded-[14px] border border-[#A78BFA]/[0.12] bg-[#A78BFA]/[0.04] p-4"
            >
              <div className="mb-2 flex items-center gap-2">
                <Target className="size-4 text-[#A78BFA]/60" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#A78BFA]/40">
                  {t('ai.weeklyFocus')}
                </p>
              </div>
              <p className="text-sm leading-relaxed text-white/70">{insights.weekly_focus}</p>
            </motion.div>
          )}

          {/* Motivation */}
          {insights.motivation && (
            <motion.div variants={itemVariants} className="px-2 py-3">
              <div className="mb-2 flex items-center gap-2">
                <MessageCircle className="size-3.5 text-white/20" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/20">
                  {t('ai.coachSays')}
                </p>
              </div>
              <p className="text-sm italic leading-relaxed text-white/40">
                &ldquo;{insights.motivation}&rdquo;
              </p>
            </motion.div>
          )}
        </motion.div>
      )}

      {/* History section */}
      {insightsHistory.length > 0 && !loadingInsights && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-8"
        >
          <div className="mb-3 flex items-center gap-2 px-1">
            <History className="size-3.5 text-white/30" />
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
              {t('ai.history')}
            </p>
          </div>
          <div className="space-y-2">
            {insightsHistory.slice(0, 5).map((item) => {
              const isExpanded = expandedHistoryId === item.created_at
              const dateStr = new Date(item.created_at).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })
              const historyInsight = item.content

              return (
                <div
                  key={item.created_at}
                  className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] overflow-hidden"
                >
                  <button
                    onClick={() => setExpandedHistoryId(isExpanded ? null : item.created_at)}
                    className="flex w-full items-center justify-between p-4 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <Brain className="size-4 text-[#A78BFA]/40" />
                      <span className="text-sm text-white/60">
                        {t('ai.generatedOn')} {dateStr}
                      </span>
                    </div>
                    <ChevronDown
                      className={`size-4 text-white/30 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    />
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="space-y-3 border-t border-white/[0.04] px-4 pb-4 pt-3">
                          {/* Summary */}
                          <p className="text-sm leading-relaxed text-white/60">{historyInsight.summary}</p>

                          {/* Strengths */}
                          {historyInsight.strengths?.length > 0 && (
                            <div>
                              <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-emerald-400/50">
                                {t('ai.strengths')}
                              </p>
                              <ul className="space-y-1">
                                {historyInsight.strengths.map((s: string, i: number) => (
                                  <li key={i} className="flex gap-2 text-xs text-white/45">
                                    <CheckCircle className="mt-0.5 size-3 shrink-0 text-emerald-400/40" />
                                    {s}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Weaknesses */}
                          {historyInsight.weaknesses?.length > 0 && (
                            <div>
                              <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-amber-400/50">
                                {t('ai.weaknesses')}
                              </p>
                              <ul className="space-y-1">
                                {historyInsight.weaknesses.map((w: string, i: number) => (
                                  <li key={i} className="flex gap-2 text-xs text-white/45">
                                    <AlertTriangle className="mt-0.5 size-3 shrink-0 text-amber-400/40" />
                                    {w}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Weekly Focus */}
                          {historyInsight.weekly_focus && (
                            <div className="rounded-lg bg-[#A78BFA]/[0.04] p-3">
                              <p className="text-xs leading-relaxed text-white/50">{historyInsight.weekly_focus}</p>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </motion.div>
      )}
    </div>
  )
}
