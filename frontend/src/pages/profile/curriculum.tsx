import { useEffect, useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Check, ChevronDown, ChevronUp, BookOpen } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth-store'
import { useCurriculumStore } from '@/stores/curriculum-store'
import { useTechniqueStore } from '@/stores/technique-store'
import { BELT_CURRICULUM, BELT_ORDER, BELT_HEX } from '@/lib/constants/curriculum'
import { CATEGORY_COLORS } from '@/lib/types'
import type { BeltRank, Profile } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'

export default function CurriculumPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const { progress, loadProgress, toggleComplete } = useCurriculumStore()
  const { techniques, loadTechniques } = useTechniqueStore()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [expandedBelt, setExpandedBelt] = useState<BeltRank | null>(null)

  useEffect(() => {
    loadTechniques()
    loadProgress()
  }, [loadTechniques, loadProgress])

  useEffect(() => {
    if (!user) return
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          setProfile(data as Profile)
          setExpandedBelt(data.belt_rank)
        }
      })
  }, [user])

  // Build a technique name -> id mapping
  const techniqueMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const t of techniques) {
      map.set(t.name.toLowerCase(), t.id)
    }
    return map
  }, [techniques])

  const isCompleted = useCallback(
    (techniqueName: string, belt: BeltRank) => {
      const tid = techniqueMap.get(techniqueName.toLowerCase())
      if (!tid) return false
      return progress.some((p) => p.technique_id === tid && p.belt_level === belt && p.completed)
    },
    [progress, techniqueMap]
  )

  const handleToggle = useCallback(
    async (techniqueName: string, belt: BeltRank) => {
      const tid = techniqueMap.get(techniqueName.toLowerCase())
      if (!tid) return
      await toggleComplete(tid, belt)
    },
    [techniqueMap, toggleComplete]
  )

  // Compute completion rates per belt
  const completionRates = useMemo(() => {
    const rates: Record<string, { completed: number; total: number; pct: number }> = {}
    for (const belt of BELT_ORDER) {
      const curriculum = BELT_CURRICULUM[belt]
      const totalTechniques = curriculum.reduce((sum, g) => sum + g.techniques.length, 0)
      if (totalTechniques === 0) {
        rates[belt] = { completed: 0, total: 0, pct: 100 }
        continue
      }
      let completed = 0
      for (const group of curriculum) {
        for (const name of group.techniques) {
          if (isCompleted(name, belt)) completed++
        }
      }
      rates[belt] = {
        completed,
        total: totalTechniques,
        pct: Math.round((completed / totalTechniques) * 100),
      }
    }
    return rates
  }, [isCompleted])

  const displayBelts = BELT_ORDER.filter((b) => b !== 'black')

  return (
    <div className="pt-2">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <button
          onClick={() => navigate('/profile')}
          className="flex size-9 items-center justify-center rounded-full text-white/50 active:bg-white/[0.06]"
        >
          <ArrowLeft className="size-5" />
        </button>
        <h1 className="font-heading text-lg font-semibold text-white">{t('curriculum.title')}</h1>
      </div>

      {/* Current belt indicator */}
      {profile && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex items-center gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
        >
          <div
            className="size-8 rounded-full"
            style={{
              backgroundColor: BELT_HEX[profile.belt_rank],
              border: profile.belt_rank === 'white' ? '1px solid rgba(255,255,255,0.15)' : profile.belt_rank === 'black' ? '1px solid rgba(255,255,255,0.1)' : 'none',
            }}
          />
          <div>
            <p className="text-sm font-semibold text-white">{t(`beltLabel.${profile.belt_rank}` as any)}</p>
            <p className="text-[10px] text-white/30">{t('curriculum.currentRank')}</p>
          </div>
        </motion.div>
      )}

      {/* Belt Sections */}
      <div className="space-y-3">
        {displayBelts.map((belt, beltIdx) => {
          const isExpanded = expandedBelt === belt
          const curriculum = BELT_CURRICULUM[belt]
          const rate = completionRates[belt] ?? { completed: 0, total: 0, pct: 0 }
          const beltColor = BELT_HEX[belt]

          return (
            <motion.div
              key={belt}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: beltIdx * 0.05 }}
              className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] backdrop-blur-xl"
            >
              {/* Belt header */}
              <button
                onClick={() => setExpandedBelt(isExpanded ? null : belt)}
                className="flex w-full items-center gap-3 p-4"
              >
                <div
                  className="size-6 shrink-0 rounded-full"
                  style={{
                    backgroundColor: beltColor,
                    border: belt === 'white' ? '1px solid rgba(255,255,255,0.15)' : 'none',
                  }}
                />
                <div className="flex-1 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{t(`beltLabel.${belt}` as any)}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-white/30">
                        {rate.completed}/{rate.total}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="size-4 text-white/20" />
                      ) : (
                        <ChevronDown className="size-4 text-white/20" />
                      )}
                    </div>
                  </div>
                  {/* Progress bar */}
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.04]">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: beltColor === '#F5F5F5' ? 'rgba(255,255,255,0.5)' : beltColor }}
                      initial={{ width: 0 }}
                      animate={{ width: `${rate.pct}%` }}
                      transition={{ delay: 0.3, duration: 0.6, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              </button>

              {/* Expanded content */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="border-t border-white/[0.04] px-4 pb-4 pt-3">
                      {curriculum.map((group) => (
                        <div key={group.category} className="mb-4 last:mb-0">
                          <p
                            className="mb-2 text-[10px] font-bold uppercase tracking-widest"
                            style={{ color: `${CATEGORY_COLORS[group.category]}80` }}
                          >
                            {t(`category.${group.category}` as any)}
                          </p>
                          <div className="space-y-1">
                            {group.techniques.map((name) => {
                              const completed = isCompleted(name, belt)
                              return (
                                <motion.button
                                  key={name}
                                  whileTap={{ scale: 0.98 }}
                                  onClick={() => handleToggle(name, belt)}
                                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 transition-colors active:bg-white/[0.03]"
                                >
                                  <motion.div
                                    className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                      completed
                                        ? 'border-emerald-500/40 bg-emerald-500/20'
                                        : 'border-white/[0.1] bg-white/[0.03]'
                                    }`}
                                    animate={completed ? { scale: [1, 1.2, 1] } : {}}
                                    transition={{ duration: 0.2 }}
                                  >
                                    {completed && <Check className="size-3 text-emerald-400" />}
                                  </motion.div>
                                  <span
                                    className={`text-xs transition-colors ${
                                      completed ? 'text-white/50 line-through' : 'text-white/70'
                                    }`}
                                  >
                                    {name}
                                  </span>
                                </motion.button>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </div>

      {/* Black belt note */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="mt-6 flex items-center gap-3 rounded-[14px] border border-white/[0.04] bg-white/[0.02] p-4"
      >
        <BookOpen className="size-5 shrink-0 text-white/15" />
        <p className="text-xs leading-relaxed text-white/25">
          {t('curriculum.blackBeltNote')}
        </p>
      </motion.div>
    </div>
  )
}
