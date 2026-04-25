import { useEffect, useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Plus,
  Trash2,
  X,
  Search,
  Check,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Star,
} from 'lucide-react'
import { toast } from 'sonner'
import { useGamePlanStore } from '@/stores/game-plan-store'
import { useTechniqueStore } from '@/stores/technique-store'
import { CATEGORY_COLORS } from '@/lib/types'
import type { Technique, TechniqueCategory, GamePlan } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'

export default function GamePlanPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()

  const { plans, loading, loadPlans, createPlan, deletePlan, addTechnique, removeTechnique, updatePriority } = useGamePlanStore()
  const { techniques, loadTechniques } = useTechniqueStore()

  const [showNewPlan, setShowNewPlan] = useState(false)
  const [newPlanName, setNewPlanName] = useState('')
  const [newPlanNotes, setNewPlanNotes] = useState('')

  const [pickerPlanId, setPickerPlanId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  useEffect(() => {
    loadPlans()
    loadTechniques()
  }, [loadPlans, loadTechniques])

  const filteredTechniques = useMemo(() => {
    if (!searchQuery.trim()) return techniques
    const q = searchQuery.toLowerCase()
    return techniques.filter((tech) => tech.name.toLowerCase().includes(q))
  }, [techniques, searchQuery])

  const handleCreatePlan = async () => {
    if (!newPlanName.trim()) return
    try {
      await createPlan(newPlanName.trim(), undefined, newPlanNotes.trim() || undefined)
      setNewPlanName('')
      setNewPlanNotes('')
      setShowNewPlan(false)
      toast.success(t('gamePlan.created'))
    } catch {
      toast.error(t('gamePlan.failedCreate'))
    }
  }

  const handleDeletePlan = async (id: string) => {
    try {
      await deletePlan(id)
      setDeleteConfirm(null)
      toast.success(t('gamePlan.deleted'))
    } catch {
      toast.error(t('gamePlan.failedDelete'))
    }
  }

  const handleAddTechnique = async (planId: string, technique: Technique) => {
    try {
      await addTechnique(planId, technique.id, 2)
      toast.success(`Added ${technique.name}`)
    } catch {
      toast.error(t('gamePlan.failedAdd'))
    }
  }

  const handleRemoveTechnique = async (planId: string, techniqueId: string) => {
    try {
      await removeTechnique(planId, techniqueId)
    } catch {
      toast.error(t('gamePlan.failedRemove'))
    }
  }

  const toggleStar = async (planId: string, techniqueId: string, currentPriority: number) => {
    const next = currentPriority === 1 ? 2 : 1
    try {
      await updatePriority(planId, techniqueId, next)
    } catch {
      toast.error(t('gamePlan.failedUpdatePriority'))
    }
  }

  const getPlanTechniqueIds = useCallback(
    (plan: GamePlan) => new Set((plan.techniques ?? []).map((pt) => pt.technique_id)),
    []
  )

  const sortedTechniques = useCallback(
    (plan: GamePlan) => {
      const techs = [...(plan.techniques ?? [])].filter((pt) => pt.priority === 1 || pt.priority === 2)
      techs.sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority
        return (a.technique?.name ?? '').localeCompare(b.technique?.name ?? '')
      })
      return techs
    },
    []
  )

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
        <h1 className="font-heading text-lg font-semibold text-white">{t('gamePlan.title')}</h1>
      </div>

      {/* Create Game Button */}
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={() => setShowNewPlan(true)}
        className="mb-6 flex w-full items-center justify-center gap-2 rounded-[14px] border border-white/[0.08] bg-white/[0.04] py-3 text-sm font-medium text-white/60 transition-colors active:bg-white/[0.08]"
      >
        <Plus className="size-4" />
        {t('gamePlan.createGame')}
      </motion.button>

      {/* New Game Form */}
      <AnimatePresence>
        {showNewPlan && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-white/70">{t('gamePlan.gameName')}</span>
                <button onClick={() => setShowNewPlan(false)} className="text-white/30">
                  <X className="size-4" />
                </button>
              </div>
              <input
                type="text"
                placeholder={t('gamePlan.gameNamePlaceholder')}
                value={newPlanName}
                onChange={(e) => setNewPlanName(e.target.value)}
                className="mb-2 w-full rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
              />
              <textarea
                placeholder={t('gamePlan.notesOptional')}
                value={newPlanNotes}
                onChange={(e) => setNewPlanNotes(e.target.value)}
                rows={2}
                className="mb-3 w-full resize-none rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
              />
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleCreatePlan}
                disabled={!newPlanName.trim()}
                className="w-full rounded-xl border border-white/[0.15] bg-white/[0.1] py-2.5 text-sm font-semibold text-white transition-opacity disabled:opacity-30"
              >
                {t('gamePlan.create')}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Plans List */}
      {loading && plans.length === 0 ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-[14px] border border-white/[0.04] bg-white/[0.02]" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <motion.div
          className="flex flex-col items-center rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-6 py-12"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Gamepad2 className="mb-3 size-10 text-white/15" />
          <p className="mb-2 text-sm font-medium text-white/50">{t('gamePlan.defineGame')}</p>
          <p className="text-center text-xs leading-relaxed text-white/30">
            {t('gamePlan.defineGameSub')}
          </p>
        </motion.div>
      ) : (
        <div className="space-y-4">
          {plans.map((plan, idx) => {
            const isExpanded = expandedPlan === plan.id
            const techs = sortedTechniques(plan)

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="rounded-[14px] border border-white/[0.06] bg-white/[0.03]"
              >
                {/* Plan header */}
                <div className="flex items-center p-4">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      // Toggle priority: sort_order 0 = starred, 1 = normal
                      const newOrder = plan.sort_order === 0 ? 1 : 0
                      supabase.from('game_plans').update({ sort_order: newOrder }).eq('id', plan.id)
                        .then(() => loadPlans())
                    }}
                    className="mr-3 shrink-0"
                  >
                    <Star
                      className={`size-5 ${plan.sort_order === 0 ? 'fill-amber-400 text-amber-400' : 'text-white/20'}`}
                    />
                  </button>
                  <button
                    onClick={() => setExpandedPlan(isExpanded ? null : plan.id)}
                    className="flex flex-1 items-center justify-between"
                  >
                    <div className="text-left">
                      <p className="text-sm font-semibold text-white">{plan.name}</p>
                      {plan.notes && (
                        <p className="mt-0.5 text-xs text-white/30">{plan.notes}</p>
                      )}
                      <p className="mt-1 text-[10px] text-white/20">
                        {techs.length} technique{techs.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="size-4 text-white/30" />
                    ) : (
                      <ChevronDown className="size-4 text-white/30" />
                    )}
                  </button>
                </div>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-white/[0.04] px-4 pb-4 pt-3">
                        {/* Flat technique pills */}
                        {techs.length === 0 ? (
                          <p className="py-2 text-xs text-white/20">{t('gamePlan.emptyGame')}</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {techs.map((gpt) => {
                              const tech = gpt.technique
                              const isStarred = gpt.priority === 1
                              return (
                                <motion.div
                                  key={gpt.technique_id}
                                  layout
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  className="flex items-center gap-1 rounded-full border border-white/[0.06] bg-white/[0.06] px-3 py-1.5"
                                >
                                  <span className="text-xs text-white/70">
                                    {tech?.name ?? t('gamePlan.unknown')}
                                  </span>
                                  <button
                                    onClick={() => handleRemoveTechnique(plan.id, gpt.technique_id)}
                                    className="ml-0.5 shrink-0 text-white/20 hover:text-white/50"
                                  >
                                    <X className="size-3" />
                                  </button>
                                </motion.div>
                              )
                            })}
                          </div>
                        )}

                        {/* Add technique button */}
                        <button
                          onClick={() => {
                            setPickerPlanId(plan.id)
                            setSearchQuery('')
                          }}
                          className="mt-3 flex items-center gap-1.5 rounded-lg border border-dashed border-white/[0.08] px-3 py-2 text-xs text-white/30 transition-colors active:bg-white/[0.04]"
                        >
                          <Plus className="size-3" />
                          {t('gamePlan.addTechnique')}
                        </button>

                        {/* Delete */}
                        <div className="mt-4 flex justify-end">
                          {deleteConfirm === plan.id ? (
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-red-400/60">{t('gamePlan.deleteConfirm')}</span>
                              <button
                                onClick={() => handleDeletePlan(plan.id)}
                                className="rounded-lg border border-red-500/20 bg-red-500/[0.08] px-3 py-1 text-[10px] font-medium text-red-400"
                              >
                                {t('gamePlan.yes')}
                              </button>
                              <button
                                onClick={() => setDeleteConfirm(null)}
                                className="rounded-lg border border-white/[0.06] px-3 py-1 text-[10px] text-white/30"
                              >
                                {t('gamePlan.no')}
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setDeleteConfirm(plan.id)}
                              className="text-white/15 transition-colors hover:text-red-400/50"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Technique Picker Bottom Sheet */}
      <AnimatePresence>
        {pickerPlanId && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPickerPlanId(null)}
          >
            <motion.div
              className="w-full max-w-lg rounded-t-2xl border-t border-white/[0.08] bg-[#0E1219] p-4 pb-10"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              style={{ maxHeight: '70vh', display: 'flex', flexDirection: 'column' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-white">{t('gamePlan.addTechnique')}</span>
                <button onClick={() => setPickerPlanId(null)} className="text-white/30">
                  <X className="size-5" />
                </button>
              </div>

              {/* Search */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/20" />
                <input
                  type="text"
                  placeholder={t('gamePlan.searchTechniques')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.06] bg-white/[0.03] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
                />
              </div>

              {/* Technique list */}
              <div className="flex-1 overflow-y-auto">
                {(() => {
                  const plan = plans.find((p) => p.id === pickerPlanId)
                  const existingIds = plan ? getPlanTechniqueIds(plan) : new Set<string>()

                  const grouped = new Map<TechniqueCategory, Technique[]>()
                  for (const tech of filteredTechniques) {
                    const arr = grouped.get(tech.category) ?? []
                    arr.push(tech)
                    grouped.set(tech.category, arr)
                  }

                  return Array.from(grouped.entries()).map(([cat, techs]) => (
                    <div key={cat} className="mb-3">
                      <p
                        className="mb-1.5 text-[10px] font-bold uppercase tracking-widest"
                        style={{ color: `${CATEGORY_COLORS[cat]}80` }}
                      >
                        {t(`category.${cat}` as any)}
                      </p>
                      <div className="space-y-0.5">
                        {techs.map((tech) => {
                          const alreadyAdded = existingIds.has(tech.id)
                          return (
                            <button
                              key={tech.id}
                              disabled={alreadyAdded}
                              onClick={() => handleAddTechnique(pickerPlanId!, tech)}
                              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition-colors ${
                                alreadyAdded
                                  ? 'opacity-30'
                                  : 'active:bg-white/[0.04]'
                              }`}
                            >
                              <span className="text-xs text-white/70">{tech.name}</span>
                              {alreadyAdded ? (
                                <Check className="size-3.5 text-emerald-400/50" />
                              ) : (
                                <Plus className="size-3.5 text-white/20" />
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
