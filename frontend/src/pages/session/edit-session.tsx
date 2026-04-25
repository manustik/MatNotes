import { useState, useEffect, useMemo, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Search,
  X,
  Shield,
  Swords,
  ArrowUpDown,
  Target,
  Crosshair,
  Unlock,
  MapPin,
  Repeat,
  Save,
  FileText,
  Star,
  Camera,
  ImagePlus,
  Trash2,
  Plus,
  Users,
} from 'lucide-react'
import { useSessionStore } from '@/stores/session-store'
import { useTechniqueStore } from '@/stores/technique-store'
import { useSubscriptionStore } from '@/stores/subscription-store'
import { supabase } from '@/lib/supabase'
import { useTranslation } from '@/lib/i18n'
import type { TechniqueCategory, Technique, Session, Photo, GiType, SessionType, SparringRound } from '@/lib/types'
import { CATEGORY_COLORS, SPARRING_RESULT_LABELS } from '@/lib/types'
import { ratingColor } from '@/lib/utils/rating'
import { SessionMetaSelectors } from '@/components/session/session-meta-selectors'
import { SparringRoundSheet, type SparringRoundInput } from '@/components/session/sparring-round-sheet'

const CATEGORY_ICONS: Record<TechniqueCategory, React.ElementType> = {
  guard: Shield,
  passes: Swords,
  sweeps: ArrowUpDown,
  takedowns: Target,
  submissions: Crosshair,
  escapes: Unlock,
  positions: MapPin,
  transitions: Repeat,
}

const CATEGORY_DESCRIPTIONS: Record<TechniqueCategory, string> = {
  guard: 'Closed, Open, Half guard...',
  passes: 'Toreando, Knee cut, Over-under...',
  sweeps: 'Scissor, Flower, Butterfly...',
  takedowns: 'Single leg, Double leg, Hip throw...',
  submissions: 'Armbar, Triangle, Kimura...',
  escapes: 'Bridge, Shrimp, Trap & roll...',
  positions: 'Mount, Side control, Back...',
  transitions: 'Flow drills, Combos, Chains...',
}

const ALL_CATEGORIES: TechniqueCategory[] = [
  'guard', 'passes', 'sweeps', 'takedowns',
  'submissions', 'escapes', 'positions', 'transitions',
]

const STEP_KEYS = ['steps.select', 'steps.techniques', 'steps.details', 'steps.save']

type Screen = 'categories' | 'category-detail' | 'complete'

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? '100%' : '-100%',
    opacity: 0,
  }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({
    x: direction > 0 ? '-100%' : '100%',
    opacity: 0,
  }),
}

function StepDots({ current, total, labels }: { current: number; total: number; labels: string[] }) {
  return (
    <div className="flex items-center gap-4">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div
            className={`size-2 rounded-full transition-all ${
              i < current
                ? 'bg-white/50'
                : i === current
                  ? 'scale-110 bg-white'
                  : 'bg-white/10'
            }`}
          />
          <span
            className={`text-[9px] tracking-wide ${
              i === current ? 'text-white/50' : 'text-white/15'
            }`}
          >
            {labels[i]}
          </span>
        </div>
      ))}
    </div>
  )
}

interface ExistingPhoto {
  id: string
  storage_path: string
  url: string
}

interface NewPhoto {
  id: string
  file: File
  url: string
}

interface SessionFormState {
  selectedTechniques: Map<string, Technique>
  notes: string
  rating: number | null
  existingPhotos: ExistingPhoto[]
  newPhotos: NewPhoto[]
  deletedPhotoIds: string[]
  giType: GiType | null
  sessionType: SessionType | null
  durationMinutes: number | null
  sparringRounds: SparringRoundInput[]
  existingSparringRoundIds: string[]
  deletedSparringRoundIds: string[]
}

export default function EditSessionPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { getById, updateSession } = useSessionStore()
  const { techniques, loaded, loadTechniques, byCategory } = useTechniqueStore()
  const { t } = useTranslation()
  const stepLabels = STEP_KEYS.map((k) => t(k as any))

  const [session, setSession] = useState<Session | null>(null)
  const [pageLoading, setPageLoading] = useState(true)
  const [screen, setScreen] = useState<Screen>('categories')
  const [direction, setDirection] = useState(1)
  const [activeCategory, setActiveCategory] = useState<TechniqueCategory | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState<SessionFormState>({
    selectedTechniques: new Map(),
    notes: '',
    rating: null,
    existingPhotos: [],
    newPhotos: [],
    deletedPhotoIds: [],
    giType: null,
    sessionType: null,
    durationMinutes: null,
    sparringRounds: [],
    existingSparringRoundIds: [],
    deletedSparringRoundIds: [],
  })
  const [roundSheetOpen, setRoundSheetOpen] = useState(false)
  const [editingRoundIdx, setEditingRoundIdx] = useState<number | null>(null)

  const handlePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    const { compressImage } = await import('@/lib/utils/image')
    const totalPhotos = form.existingPhotos.length + form.newPhotos.length
    const photoLimit = useSubscriptionStore.getState().isPro ? 5 : 1
    const remaining = photoLimit - totalPhotos
    if (remaining <= 0) return

    const filesToProcess = files.slice(0, remaining)
    const photos: NewPhoto[] = []
    for (const file of filesToProcess) {
      const compressed = await compressImage(file)
      photos.push({
        id: crypto.randomUUID(),
        file: compressed,
        url: URL.createObjectURL(compressed),
      })
    }
    setForm((prev) => ({ ...prev, newPhotos: [...prev.newPhotos, ...photos] }))
    e.target.value = ''
  }

  const removeNewPhoto = (photoId: string) => {
    setForm((prev) => {
      const photo = prev.newPhotos.find((p) => p.id === photoId)
      if (photo) URL.revokeObjectURL(photo.url)
      return { ...prev, newPhotos: prev.newPhotos.filter((p) => p.id !== photoId) }
    })
  }

  const removeExistingPhoto = (photoId: string) => {
    setForm((prev) => ({
      ...prev,
      existingPhotos: prev.existingPhotos.filter((p) => p.id !== photoId),
      deletedPhotoIds: [...prev.deletedPhotoIds, photoId],
    }))
  }

  useEffect(() => {
    loadTechniques()
  }, [loadTechniques])

  useEffect(() => {
    if (!id) return
    setPageLoading(true)
    getById(id)
      .then(async (s) => {
        setSession(s)
        const techMap = new Map<string, Technique>()
        for (const t of s.techniques ?? []) {
          techMap.set(t.id, t)
        }

        // Load signed URLs for existing photos
        const existingPhotos: ExistingPhoto[] = []
        for (const photo of s.photos ?? []) {
          const { data } = await supabase.storage
            .from('session-photos')
            .createSignedUrl(photo.storage_path, 3600)
          if (data?.signedUrl) {
            existingPhotos.push({
              id: photo.id,
              storage_path: photo.storage_path,
              url: data.signedUrl,
            })
          }
        }

        const existingRounds: SparringRoundInput[] = (s.sparring_rounds ?? []).map((r) => ({
          partner_name: r.partner_name,
          result: r.result,
          submission_used: r.submission_used,
          notes: r.notes,
        }))

        setForm({
          selectedTechniques: techMap,
          notes: s.notes ?? '',
          rating: s.rating,
          existingPhotos,
          newPhotos: [],
          deletedPhotoIds: [],
          giType: s.gi_type ?? null,
          sessionType: s.session_type ?? null,
          durationMinutes: s.duration_minutes ?? null,
          sparringRounds: existingRounds,
          existingSparringRoundIds: (s.sparring_rounds ?? []).map((r) => r.id),
          deletedSparringRoundIds: [],
        })
      })
      .catch(() => navigate('/home', { replace: true }))
      .finally(() => setPageLoading(false))
  }, [id, getById, navigate])

  const selectedByCategory = useMemo(() => {
    const map = new Map<TechniqueCategory, number>()
    for (const t of form.selectedTechniques.values()) {
      map.set(t.category, (map.get(t.category) ?? 0) + 1)
    }
    return map
  }, [form.selectedTechniques])

  const filteredTechniques = useMemo(() => {
    if (!activeCategory) return []
    const all = byCategory(activeCategory)
    if (!searchQuery.trim()) return all
    const q = searchQuery.toLowerCase()
    return all.filter((t) => t.name.toLowerCase().includes(q))
  }, [activeCategory, byCategory, searchQuery, techniques])

  const toggleTechnique = useCallback((technique: Technique) => {
    setForm((prev) => {
      const next = new Map(prev.selectedTechniques)
      if (next.has(technique.id)) {
        next.delete(technique.id)
      } else {
        next.set(technique.id, technique)
      }
      return { ...prev, selectedTechniques: next }
    })
  }, [])

  const goToCategory = (cat: TechniqueCategory) => {
    setActiveCategory(cat)
    setSearchQuery('')
    setDirection(1)
    setScreen('category-detail')
  }

  const goBack = () => {
    setDirection(-1)
    if (screen === 'category-detail') {
      setScreen('categories')
      setActiveCategory(null)
    } else if (screen === 'complete') {
      setScreen('categories')
    } else {
      navigate(-1)
    }
  }

  const goToComplete = () => {
    setDirection(1)
    setScreen('complete')
  }

  const handleSave = async () => {
    if (!id || !session || saving) return
    setSaving(true)
    try {
      await updateSession(id, {
        notes: form.notes || undefined,
        rating: form.rating ?? undefined,
        technique_ids: Array.from(form.selectedTechniques.keys()),
        gi_type: form.giType ?? undefined,
        session_type: form.sessionType ?? undefined,
        duration_minutes: form.durationMinutes ?? undefined,
      })

      // Delete all existing sparring rounds and re-insert
      for (const rid of form.existingSparringRoundIds) {
        await supabase.from('sparring_rounds').delete().eq('id', rid)
      }
      for (let i = 0; i < form.sparringRounds.length; i++) {
        const round = form.sparringRounds[i]
        await supabase.from('sparring_rounds').insert({
          session_id: id,
          partner_name: round.partner_name,
          result: round.result,
          submission_used: round.submission_used,
          notes: round.notes,
          round_number: i + 1,
        })
      }

      // Delete removed photos
      for (const photoId of form.deletedPhotoIds) {
        const photo = (session.photos ?? []).find((p) => p.id === photoId)
        if (photo) {
          await supabase.storage.from('session-photos').remove([photo.storage_path])
          await supabase.from('photos').delete().eq('id', photoId)
        }
      }

      // Upload new photos
      const existingCount = form.existingPhotos.length
      for (let i = 0; i < form.newPhotos.length; i++) {
        const photo = form.newPhotos[i]
        const ext = photo.file.name.split('.').pop() || 'jpg'
        const path = `${session.user_id}/${session.id}/${crypto.randomUUID()}.${ext}`

        const { error: uploadError } = await supabase.storage
          .from('session-photos')
          .upload(path, photo.file)

        if (!uploadError) {
          await supabase.from('photos').insert({
            session_id: session.id,
            storage_path: path,
            sort_order: existingCount + i,
          })
        }
      }

      navigate(`/session/${id}`, { replace: true })
    } catch (e) {
      console.error('Failed to update session:', e)
      setSaving(false)
    }
  }

  if (pageLoading) {
    return (
      <div className="min-h-screen bg-[#080B12] px-4 pt-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-32 rounded bg-white/[0.06]" />
          <div className="h-40 rounded-[14px] bg-white/[0.06]" />
        </div>
      </div>
    )
  }

  if (!session) return null

  const currentStep = screen === 'categories' ? 0 : screen === 'category-detail' ? 1 : 3

  return (
    <div className="flex flex-col bg-[#080B12]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <button onClick={goBack} className="flex size-9 items-center justify-center rounded-full text-zinc-400 active:bg-white/[0.06]">
          <ArrowLeft className="size-5" />
        </button>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-400">
            {t('session.editing')}
          </span>
          <span className="text-sm font-semibold text-white">
            {screen === 'categories' && t('session.editSession')}
            {screen === 'category-detail' && activeCategory && t(`category.${activeCategory}` as any)}
            {screen === 'complete' && t('session.completeEdit')}
          </span>
        </div>
        {screen === 'categories' && (
          <button
            onClick={goToComplete}
            className="rounded-full border border-white/[0.15] bg-white/[0.12] px-3 py-1 text-xs font-medium text-white active:bg-white/[0.18]"
          >
            {t('session.next')}
          </button>
        )}
        {screen === 'category-detail' && (
          <div className="flex items-center gap-1 text-xs text-white/70">
            <Check className="size-3.5" />
            <span>{form.selectedTechniques.size}</span>
          </div>
        )}
        {screen === 'complete' && (
          <button onClick={() => navigate(`/session/${id}`, { replace: true })} className="flex size-9 items-center justify-center rounded-full text-zinc-400 active:bg-white/[0.06]">
            <X className="size-5" />
          </button>
        )}
      </div>

      {/* Step dots */}
      <div className="flex justify-center pb-6">
        <StepDots current={currentStep} total={4} labels={stepLabels} />
      </div>

      {/* Screens */}
      <div className="relative">
        <AnimatePresence mode="popLayout" custom={direction}>
          {screen === 'categories' && (
            <motion.div
              key="categories"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="px-4 pb-8"
            >
              <h2 className="mb-6 text-lg font-semibold text-white">
                {t('session.whatDidYouTrain')}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {ALL_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat]
                  const count = selectedByCategory.get(cat) ?? 0
                  const isSelected = count > 0
                  const techniqueCount = byCategory(cat).length
                  return (
                    <motion.button
                      key={cat}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => goToCategory(cat)}
                      className={`flex min-h-[120px] flex-col items-start justify-between rounded-[14px] border p-4 text-left transition-colors ${
                        isSelected
                          ? 'border-white/[0.2] bg-white/[0.08]'
                          : 'border-white/[0.06] bg-white/[0.03] active:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon
                          className="size-8"
                          style={{ color: CATEGORY_COLORS[cat] }}
                        />
                        <ChevronRight className="size-4 text-white/20" />
                      </div>
                      <div className="w-full">
                        <span className="text-sm font-medium text-white">
                          {t(`category.${cat}` as any)}
                        </span>
                        <p className="mt-0.5 truncate text-[10px] text-white/20">
                          {CATEGORY_DESCRIPTIONS[cat]}
                        </p>
                        {count > 0 ? (
                          <p className="mt-0.5 text-xs text-white/70">
                            {count} {t('session.selected')}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-white/30">
                            {techniqueCount === 1
                              ? t('session.techniqueCount', { count: techniqueCount })
                              : t('session.techniquesCount', { count: techniqueCount })}
                          </p>
                        )}
                      </div>
                    </motion.button>
                  )
                })}
              </div>
            </motion.div>
          )}

          {screen === 'category-detail' && activeCategory && (
            <motion.div
              key={`detail-${activeCategory}`}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="px-4 pb-8"
            >
              {/* Search */}
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder={t('session.searchTechniques')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.06] bg-white/[0.03] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-zinc-600 focus:border-white/[0.15] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 active:text-zinc-300"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {/* Techniques grid */}
              <div className="grid grid-cols-3 gap-2">
                {filteredTechniques.map((t) => {
                  const isSelected = form.selectedTechniques.has(t.id)
                  const catColor = CATEGORY_COLORS[t.category as TechniqueCategory]
                  return (
                    <motion.button
                      key={t.id}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => toggleTechnique(t)}
                      className={`relative flex h-[105px] flex-col items-center justify-center gap-2 rounded-[14px] border p-2 text-center transition-colors ${
                        isSelected
                          ? 'border-white/[0.2] bg-white/[0.08]'
                          : 'border-white/[0.06] bg-white/[0.03] active:bg-white/[0.06]'
                      }`}
                    >
                      {isSelected && (
                        <div className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-white/[0.2]">
                          <Check className="size-3 text-white" />
                        </div>
                      )}
                      <div
                        className="flex size-8 items-center justify-center rounded-full text-xs font-bold"
                        style={{
                          backgroundColor: `${catColor}18`,
                          color: catColor,
                        }}
                      >
                        {t.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-medium leading-tight text-white">
                        {t.name}
                      </span>
                    </motion.button>
                  )
                })}
              </div>

              {filteredTechniques.length === 0 && loaded && (
                <p className="py-12 text-center text-sm text-zinc-500">
                  {t('session.noTechniques')}
                </p>
              )}

              {/* Done button */}
              <div className="sticky bottom-0 mt-6 pb-4 pt-2">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={goBack}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.15] bg-white/[0.12] py-3.5 text-sm font-bold text-white active:bg-white/[0.18]"
                >
                  <Check className="size-4" />
                  {t('session.done')} · {form.selectedTechniques.size} {t('session.selected')}
                </motion.button>
              </div>
            </motion.div>
          )}

          {screen === 'complete' && (
            <motion.div
              key="complete"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="px-4 pb-8"
            >
              {/* Selected techniques */}
              {form.selectedTechniques.size > 0 && (
                <div className="mb-5">
                  <div className="mb-2 flex items-center gap-1.5">
                    <Swords className="size-3.5 text-zinc-500" />
                    <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      {t('session.techniques')}
                    </h3>
                  </div>
                  <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(form.selectedTechniques.values()).map((tech) => (
                        <span
                          key={tech.id}
                          className="rounded-full px-2.5 py-1 text-xs font-medium"
                          style={{
                            backgroundColor: `${CATEGORY_COLORS[tech.category as TechniqueCategory]}15`,
                            color: CATEGORY_COLORS[tech.category as TechniqueCategory],
                          }}
                        >
                          {tech.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Session Meta Selectors */}
              <div className="mb-5">
                <SessionMetaSelectors
                  giType={form.giType}
                  onGiTypeChange={(v) => setForm((prev) => ({ ...prev, giType: v }))}
                  sessionType={form.sessionType}
                  onSessionTypeChange={(v) => setForm((prev) => ({ ...prev, sessionType: v }))}
                  durationMinutes={form.durationMinutes}
                  onDurationChange={(v) => setForm((prev) => ({ ...prev, durationMinutes: v }))}
                />
              </div>

              {/* Sparring Rounds */}
              <div className="mb-5">
                <div className="mb-2 flex items-center gap-1.5">
                  <Users className="size-3.5 text-zinc-500" />
                  <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    {t('session.sparringRounds')}
                  </h3>
                  <span className="text-[10px] text-zinc-600">{t('common.optional')}</span>
                </div>
                {form.sparringRounds.length > 0 && (
                  <div className="mb-2 space-y-2">
                    {form.sparringRounds.map((round, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5 active:bg-white/[0.06]"
                        onClick={() => { setEditingRoundIdx(idx); setRoundSheetOpen(true) }}
                      >
                        <div className="min-w-0 flex-1 cursor-pointer">
                          <p className="text-sm font-medium text-white">{round.partner_name}</p>
                          <p className="truncate text-xs text-white/30">
                            {round.result ? t(`sparring.${round.result}` as any) : t('session.noResult')}
                            {round.submission_used ? ` · ${round.submission_used}` : ''}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setForm((prev) => ({
                              ...prev,
                              sparringRounds: prev.sparringRounds.filter((_, i) => i !== idx),
                            }))
                          }}
                          className="ml-2 flex size-7 shrink-0 items-center justify-center rounded-full text-zinc-500 active:bg-white/[0.06]"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setRoundSheetOpen(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/[0.1] bg-white/[0.02] py-2.5 text-xs font-medium text-white/30 transition-colors active:bg-white/[0.05]"
                >
                  <Plus className="size-3.5" />
                  {t('session.addRound')}
                </button>
              </div>

              {/* Notes */}
              <div className="mb-5">
                <div className="mb-2 flex items-center gap-1.5">
                  <FileText className="size-3.5 text-zinc-500" />
                  <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    {t('session.notes')}
                  </h3>
                </div>
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03]">
                  <textarea
                    placeholder={t('session.notesPlaceholder')}
                    value={form.notes}
                    onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                    rows={5}
                    className="min-h-[140px] w-full resize-none bg-transparent p-4 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Photos */}
              <div className="mb-5">
                <div className="mb-2 flex items-center gap-1.5">
                  <Camera className="size-3.5 text-zinc-500" />
                  <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    {t('session.photos')}
                  </h3>
                  <span className="text-[10px] text-zinc-600">{t('common.optional')}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {form.existingPhotos.map((photo) => (
                    <div key={photo.id} className="group relative">
                      <img
                        src={photo.url}
                        alt=""
                        className="size-20 rounded-xl border border-white/[0.06] object-cover"
                      />
                      <button
                        onClick={() => removeExistingPhoto(photo.id)}
                        className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-black/80 text-white/70"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                  {form.newPhotos.map((photo) => (
                    <div key={photo.id} className="group relative">
                      <img
                        src={photo.url}
                        alt=""
                        className="size-20 rounded-xl border border-white/[0.06] object-cover"
                      />
                      <button
                        onClick={() => removeNewPhoto(photo.id)}
                        className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-black/80 text-white/70"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                  <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/[0.1] bg-white/[0.02] text-white/30 transition-colors active:bg-white/[0.05]">
                    <ImagePlus className="size-5" />
                    <span className="text-[9px] font-medium">{t('session.addPhoto')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotos}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Rating */}
              <div className="mb-8">
                <div className="mb-2 flex items-center gap-1.5">
                  <Star className="size-3.5 text-zinc-500" />
                  <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                    {t('session.rating')}
                  </h3>
                </div>
                <div className="mb-4 text-center">
                  <span
                    className={`text-5xl font-bold ${ratingColor(form.rating)}`}
                    style={{
                      textShadow: form.rating != null
                        ? '0 0 30px rgba(255,255,255,0.15), 0 0 60px rgba(255,255,255,0.05)'
                        : 'none',
                    }}
                  >
                    {form.rating ?? '—'}
                  </span>
                </div>
                <div className="flex gap-2">
                  {Array.from({ length: 11 }).map((_, i) => {
                    const isActive = form.rating === i
                    return (
                      <motion.button
                        key={i}
                        whileTap={{ scale: 0.9 }}
                        animate={isActive ? { scale: 1.1 } : { scale: 1 }}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            rating: prev.rating === i ? null : i,
                          }))
                        }
                        className={`flex-1 rounded-lg py-2.5 text-xs font-semibold transition-all ${
                          isActive
                            ? 'border border-white/[0.2] bg-white/[0.15] text-white shadow-[0_0_12px_rgba(255,255,255,0.08),inset_0_1px_0_rgba(255,255,255,0.1)]'
                            : 'border border-white/[0.04] bg-white/[0.03] text-zinc-400 active:bg-white/[0.06]'
                        }`}
                      >
                        {i}
                      </motion.button>
                    )
                  })}
                </div>
              </div>

              {/* Save button */}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleSave}
                disabled={saving}
                className="flex w-full items-center justify-center gap-2.5 rounded-[14px] border border-white/[0.2] bg-white/[0.15] py-4.5 text-base font-bold text-white shadow-[0_0_24px_rgba(255,255,255,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] transition-opacity disabled:opacity-50 active:bg-white/[0.2]"
              >
                {saving ? (
                  <>{t('session.saving')}</>
                ) : (
                  <>
                    <Check className="size-5" />
                    {t('session.updateSession')}
                  </>
                )}
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <SparringRoundSheet
        open={roundSheetOpen}
        onClose={() => { setRoundSheetOpen(false); setEditingRoundIdx(null) }}
        initial={editingRoundIdx !== null ? form.sparringRounds[editingRoundIdx] : undefined}
        onAdd={(round) => {
          if (editingRoundIdx !== null) {
            setForm((prev) => ({
              ...prev,
              sparringRounds: prev.sparringRounds.map((r, i) => i === editingRoundIdx ? round : r),
            }))
          } else {
            setForm((prev) => ({
              ...prev,
              sparringRounds: [...prev.sparringRounds, round],
            }))
          }
          setEditingRoundIdx(null)
        }}
      />
    </div>
  )
}
