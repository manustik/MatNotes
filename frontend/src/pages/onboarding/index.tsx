import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Minus, Plus, Check, Sparkles, ChevronDown, ChevronUp } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth-store'
import { useTechniqueStore } from '@/stores/technique-store'
import { useTranslation } from '@/lib/i18n'
import type { Language } from '@/lib/i18n'
import type { BeltRank, GiType, TechniqueCategory } from '@/lib/types'

const BELT_COLORS: { rank: BeltRank; color: string; labelKey: string }[] = [
  { rank: 'white', color: '#F5F5F5', labelKey: 'belt.white' },
  { rank: 'blue', color: '#1565C0', labelKey: 'belt.blue' },
  { rank: 'purple', color: '#7B1FA2', labelKey: 'belt.purple' },
  { rank: 'brown', color: '#5D4037', labelKey: 'belt.brown' },
  { rank: 'black', color: '#212121', labelKey: 'belt.black' },
]

const GI_OPTIONS: { value: GiType; labelKey: string }[] = [
  { value: 'gi', labelKey: 'giType.gi' },
  { value: 'nogi', labelKey: 'giType.nogi' },
  { value: 'both', labelKey: 'giType.both' },
]

const INITIAL_VISIBLE = 6

const GAME_SECTIONS: { category: TechniqueCategory; titleKey: string }[] = [
  { category: 'guard', titleKey: 'onboarding.favoriteGuard' },
  { category: 'submissions', titleKey: 'onboarding.goToSubmission' },
  { category: 'passes', titleKey: 'onboarding.favoritePasses' },
  { category: 'sweeps', titleKey: 'onboarding.favoriteSweeps' },
]

interface OnboardingPageProps {
  onComplete: () => void
}

export default function OnboardingPage({ onComplete }: OnboardingPageProps) {
  const { user } = useAuthStore()
  const { t, language, setLanguage } = useTranslation()
  const { techniques, loadTechniques, byCategory } = useTechniqueStore()

  const [step, setStep] = useState(0)
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(language)
  const [displayName, setDisplayName] = useState('')
  const [beltRank, setBeltRank] = useState<BeltRank>('white')
  const [beltDegrees, setBeltDegrees] = useState(0)
  const [weightKg, setWeightKg] = useState('')
  const [weeklyGoal, setWeeklyGoal] = useState(3)
  const [giPreference, setGiPreference] = useState<GiType | null>(null)
  const [selectedTechniqueIds, setSelectedTechniqueIds] = useState<string[]>([])
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({})

  const totalSteps = 9

  // Load techniques when step 7 is reached
  useEffect(() => {
    if (step === 7) {
      loadTechniques()
    }
  }, [step, loadTechniques])

  const toggleTechniqueId = (id: string) => {
    setSelectedTechniqueIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    )
  }

  const toggleSection = (category: string) => {
    setExpandedSections((prev) => ({ ...prev, [category]: !prev[category] }))
  }

  const saveAndNext = async () => {
    if (!user) return

    try {
      if (step === 0) {
        // Language
        setLanguage(selectedLanguage)
        await supabase.from('profiles').update({ language: selectedLanguage }).eq('id', user.id)
      } else if (step === 2 && displayName.trim()) {
        // Name
        await supabase.from('profiles').update({ display_name: displayName.trim() }).eq('id', user.id)
      } else if (step === 3) {
        // Belt rank + degrees
        await supabase.from('profiles').update({ belt_rank: beltRank, belt_degrees: beltDegrees }).eq('id', user.id)
      } else if (step === 4 && weightKg.trim()) {
        // Weight
        const weight = parseFloat(weightKg)
        if (!isNaN(weight) && weight > 0) {
          await supabase.from('weight_entries').insert({
            user_id: user.id,
            weight_kg: weight,
            date: new Date().toISOString().split('T')[0],
          })
        }
      } else if (step === 5) {
        // Weekly goal
        await supabase.from('profiles').update({ weekly_goal: weeklyGoal }).eq('id', user.id)
      } else if (step === 7 && selectedTechniqueIds.length > 0) {
        // Game plan — create "Mi Juego" with selected techniques
        const { data: plan } = await supabase
          .from('game_plans')
          .insert({
            user_id: user.id,
            name: selectedLanguage === 'es' ? 'Mi Juego' : 'My Game',
            position: selectedLanguage === 'es' ? 'General' : 'General',
            notes: selectedLanguage === 'es'
              ? 'Creado durante el onboarding'
              : 'Created during onboarding',
            sort_order: 0,
          })
          .select('id')
          .single()

        if (plan) {
          // Insert technique associations with priority 1 (A-game)
          const techInserts = selectedTechniqueIds.map((tid) => ({
            game_plan_id: plan.id,
            technique_id: tid,
            priority: 1,
          }))
          await supabase.from('game_plan_techniques').insert(techInserts)
        }
      }
    } catch (e) {
      console.warn('Failed to save onboarding step:', e)
    }

    setStep((s) => s + 1)
  }

  const skipStep = () => setStep((s) => s + 1)

  const skipAll = async () => {
    if (!user) return
    await supabase.from('profiles').update({ onboarding_completed: true }).eq('id', user.id)
    onComplete()
  }

  const finishOnboarding = async () => {
    if (!user) return
    await supabase.from('profiles').update({ onboarding_completed: true }).eq('id', user.id)
    onComplete()
  }

  const skipToEnd = () => setStep(8)

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#080B12] px-6">
      {/* Progress dots */}
      {step < 8 && (
        <div className="fixed left-1/2 top-12 flex -translate-x-1/2 gap-2">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className="size-1.5 rounded-full transition-colors duration-300"
              style={{ backgroundColor: i === step ? 'white' : 'rgba(255,255,255,0.15)' }}
            />
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {/* Step 0: Language */}
        {step === 0 && (
          <motion.div
            key="language"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <h1
              className="mb-2 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              Choose your language
            </h1>
            <p className="mb-8 text-sm text-white/40">Elige tu idioma</p>

            <div className="mb-8 flex w-full gap-3">
              {([
                { code: 'en' as Language, label: 'English' },
                { code: 'es' as Language, label: 'Espanol' },
              ]).map(({ code, label }) => {
                const isSelected = selectedLanguage === code
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedLanguage(code)}
                    className="flex flex-1 flex-col items-center gap-3 rounded-[14px] border py-8 transition-colors"
                    style={{
                      borderColor: isSelected ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)',
                      backgroundColor: isSelected ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <span className="text-lg font-semibold text-white">{label}</span>
                    <div
                      className={`flex size-5 items-center justify-center rounded-full ${isSelected ? 'bg-white/20' : 'bg-white/[0.04]'}`}
                    >
                      {isSelected && <Check className="size-3 text-white" />}
                    </div>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={saveAndNext}
              className="w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.next' as any)}
            </button>
          </motion.div>
        )}

        {/* Step 1: Intro */}
        {step === 1 && (
          <motion.div
            key="intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <div className="mb-6 flex size-20 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04]">
              <Sparkles className="size-8 text-white" />
            </div>

            <h1
              className="mb-3 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              {t('onboarding.introTitle' as any)}
            </h1>
            <p className="mb-10 text-sm leading-relaxed text-white/50">
              {t('onboarding.introSub' as any)}
            </p>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="mb-4 w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.letsGo' as any)}
            </button>
            <button
              type="button"
              onClick={skipToEnd}
              className="text-xs text-white/30 transition-colors active:text-white/50"
            >
              {t('onboarding.skipAll' as any)}
            </button>
          </motion.div>
        )}

        {/* Step 2: Name */}
        {step === 2 && (
          <motion.div
            key="name"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <h1
              className="mb-8 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              {t('onboarding.nameTitle' as any)}
            </h1>

            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t('onboarding.namePlaceholder' as any)}
              autoFocus
              className="mb-8 w-full rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-4 py-3.5 text-center text-lg text-white placeholder:text-white/20 focus:border-white/[0.12] focus:outline-none"
            />

            <button
              type="button"
              onClick={saveAndNext}
              className="mb-4 w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.next' as any)}
            </button>
            <button
              type="button"
              onClick={skipStep}
              className="text-xs text-white/30 transition-colors active:text-white/50"
            >
              {t('onboarding.skip' as any)}
            </button>
          </motion.div>
        )}

        {/* Step 3: Belt Rank */}
        {step === 3 && (
          <motion.div
            key="belt"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <h1
              className="mb-2 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              {t('onboarding.beltTitle' as any)}
            </h1>
            <p className="mb-8 text-sm text-white/40">
              {t('onboarding.beltSub' as any)}
            </p>

            {/* Belt circles */}
            <div className="mb-6 flex justify-center gap-5">
              {BELT_COLORS.map(({ rank, color, labelKey }) => {
                const isSelected = beltRank === rank
                return (
                  <button
                    key={rank}
                    type="button"
                    onClick={() => setBeltRank(rank)}
                    className="flex flex-col items-center gap-2"
                  >
                    <div className="relative flex size-14 items-center justify-center">
                      <div
                        className="size-11 rounded-full transition-transform"
                        style={{
                          backgroundColor: color,
                          border:
                            rank === 'white'
                              ? '1px solid rgba(255,255,255,0.15)'
                              : rank === 'black'
                                ? '1px solid rgba(255,255,255,0.1)'
                                : 'none',
                          transform: isSelected ? 'scale(1.15)' : 'scale(1)',
                        }}
                      />
                      {isSelected && (
                        <div
                          className="pointer-events-none absolute inset-0 rounded-full ring-2"
                          style={{
                            boxShadow: `0 0 12px ${color}40`,
                            '--tw-ring-color': `${color}90`,
                          } as React.CSSProperties}
                        />
                      )}
                    </div>
                    <span className={`text-[10px] font-medium ${isSelected ? 'text-white' : 'text-white/30'}`}>
                      {t(labelKey as any)}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Stripes */}
            <div className="mb-8">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
                {t('profile.stripes' as any)}
              </p>
              <div className="flex justify-center gap-3">
                {[0, 1, 2, 3, 4].map((degree) => {
                  const isActive = degree <= beltDegrees && degree > 0
                  return (
                    <button
                      key={degree}
                      type="button"
                      onClick={() => setBeltDegrees(degree)}
                      className="h-2 w-10 rounded-full transition-colors"
                      style={{
                        backgroundColor: isActive ? '#FFFFFF' : 'rgba(255,255,255,0.06)',
                        boxShadow: isActive ? '0 0 8px rgba(255,255,255,0.25)' : 'none',
                        border: degree === 0 ? '1px solid rgba(255,255,255,0.1)' : 'none',
                      }}
                    />
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={saveAndNext}
              className="mb-4 w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.next' as any)}
            </button>
            <button
              type="button"
              onClick={skipStep}
              className="text-xs text-white/30 transition-colors active:text-white/50"
            >
              {t('onboarding.skip' as any)}
            </button>
          </motion.div>
        )}

        {/* Step 4: Weight */}
        {step === 4 && (
          <motion.div
            key="weight"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <h1
              className="mb-8 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              {t('onboarding.weightTitle' as any)}
            </h1>

            <div className="mb-8 flex w-full items-center gap-3">
              <input
                type="number"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder={t('onboarding.weightPlaceholder' as any)}
                autoFocus
                className="w-full rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-4 py-3.5 text-center text-lg text-white placeholder:text-white/20 focus:border-white/[0.12] focus:outline-none"
              />
              <span className="text-sm font-medium text-white/40">
                {t('onboarding.kg' as any)}
              </span>
            </div>

            <button
              type="button"
              onClick={saveAndNext}
              className="mb-4 w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.next' as any)}
            </button>
            <button
              type="button"
              onClick={skipStep}
              className="text-xs text-white/30 transition-colors active:text-white/50"
            >
              {t('onboarding.skip' as any)}
            </button>
          </motion.div>
        )}

        {/* Step 5: Training Goals */}
        {step === 5 && (
          <motion.div
            key="goals"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <h1
              className="mb-8 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              {t('onboarding.goalsTitle' as any)}
            </h1>

            <div className="mb-8 flex items-center gap-6">
              <button
                type="button"
                onClick={() => setWeeklyGoal((g) => Math.max(1, g - 1))}
                className="flex size-12 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.08] active:bg-white/[0.12]"
              >
                <Minus className="size-5 text-white/70" />
              </button>
              <div className="flex flex-col items-center">
                <span
                  className="text-6xl font-bold text-white"
                  style={{ fontFamily: "'Outfit Variable', sans-serif" }}
                >
                  {weeklyGoal}
                </span>
                <span className="mt-1 text-sm text-white/30">
                  {t('onboarding.goalsSub' as any)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setWeeklyGoal((g) => Math.min(14, g + 1))}
                className="flex size-12 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.08] active:bg-white/[0.12]"
              >
                <Plus className="size-5 text-white/70" />
              </button>
            </div>

            <button
              type="button"
              onClick={saveAndNext}
              className="mb-4 w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.next' as any)}
            </button>
            <button
              type="button"
              onClick={skipStep}
              className="text-xs text-white/30 transition-colors active:text-white/50"
            >
              {t('onboarding.skip' as any)}
            </button>
          </motion.div>
        )}

        {/* Step 6: Gi / No-Gi */}
        {step === 6 && (
          <motion.div
            key="gi"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <h1
              className="mb-2 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              {t('onboarding.giTitle' as any)}
            </h1>
            <p className="mb-8 text-sm text-white/40">
              {t('onboarding.giSub' as any)}
            </p>

            <div className="mb-8 flex w-full gap-3">
              {GI_OPTIONS.map(({ value, labelKey }) => {
                const label = t(labelKey as any)
                const isSelected = giPreference === value
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGiPreference(value)}
                    className="flex flex-1 flex-col items-center gap-2 rounded-[14px] border py-6 transition-colors"
                    style={{
                      borderColor: isSelected ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)',
                      backgroundColor: isSelected ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <span className="text-lg font-semibold text-white">{label}</span>
                    <div
                      className={`flex size-5 items-center justify-center rounded-full ${isSelected ? 'bg-white/20' : 'bg-white/[0.04]'}`}
                    >
                      {isSelected && <Check className="size-3 text-white" />}
                    </div>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep(7)}
              className="mb-4 w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.next' as any)}
            </button>
            <button
              type="button"
              onClick={skipStep}
              className="text-xs text-white/30 transition-colors active:text-white/50"
            >
              {t('onboarding.skip' as any)}
            </button>
          </motion.div>
        )}

        {/* Step 7: Your Game */}
        {step === 7 && (
          <motion.div
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <h1
              className="mb-2 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              {t('onboarding.gameTitle' as any)}
            </h1>
            <p className="mb-6 text-sm text-white/40">
              {t('onboarding.gameSub' as any)}
            </p>

            <div className="mb-6 max-h-[50vh] w-full overflow-y-auto">
              {GAME_SECTIONS.map(({ category, titleKey }) => {
                const items = byCategory(category)
                const isExpanded = expandedSections[category] ?? false
                const visibleItems = isExpanded ? items : items.slice(0, INITIAL_VISIBLE)
                const hasMore = items.length > INITIAL_VISIBLE

                return (
                  <div key={category} className="mb-5 w-full text-left">
                    <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
                      {t(titleKey as any)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {visibleItems.map((tech) => {
                        const isSelected = selectedTechniqueIds.includes(tech.id)
                        return (
                          <button
                            key={tech.id}
                            type="button"
                            onClick={() => toggleTechniqueId(tech.id)}
                            className="rounded-full border px-4 py-2 text-xs font-medium text-white transition-colors"
                            style={{
                              borderColor: isSelected ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)',
                              backgroundColor: isSelected ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.03)',
                            }}
                          >
                            {tech.name}
                          </button>
                        )
                      })}
                    </div>
                    {hasMore && (
                      <button
                        type="button"
                        onClick={() => toggleSection(category)}
                        className="mt-2 flex items-center gap-1 text-[11px] font-medium text-white/40 transition-colors active:text-white/60"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="size-3.5" />
                            {t('onboarding.showLess' as any)}
                          </>
                        ) : (
                          <>
                            <ChevronDown className="size-3.5" />
                            {t('onboarding.showMore' as any)}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            <button
              type="button"
              onClick={saveAndNext}
              className="mb-4 w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.next' as any)}
            </button>
            <button
              type="button"
              onClick={skipStep}
              className="text-xs text-white/30 transition-colors active:text-white/50"
            >
              {t('onboarding.skip' as any)}
            </button>
          </motion.div>
        )}

        {/* Step 8: All Set */}
        {step === 8 && (
          <motion.div
            key="done"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex w-full max-w-sm flex-col items-center text-center"
          >
            <div className="mb-6 flex size-20 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]">
              <Check className="size-8 text-white" />
            </div>

            <h1
              className="mb-3 text-2xl font-bold text-white"
              style={{ fontFamily: "'Outfit Variable', sans-serif" }}
            >
              {t('onboarding.allSet' as any)}
            </h1>
            <p className="mb-10 text-sm leading-relaxed text-white/50">
              {t('onboarding.allSetSub' as any)}
            </p>

            <button
              type="button"
              onClick={finishOnboarding}
              className="w-full rounded-[14px] border border-white/[0.12] bg-white/[0.10] py-3.5 text-sm font-semibold text-white transition-colors active:bg-white/[0.15]"
            >
              {t('onboarding.startTraining' as any)}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
