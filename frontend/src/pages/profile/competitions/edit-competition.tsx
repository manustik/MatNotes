import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Plus, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useCompetitionStore } from '@/stores/competition-store'
import { supabase } from '@/lib/supabase'
import type { GiType, MatchResult } from '@/lib/types'
import { MATCH_RESULT_LABELS } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'

interface MatchDraft {
  opponent_name: string
  result: MatchResult | ''
  submission_used: string
  notes: string
}

const RESULT_KEYS = Object.keys(MATCH_RESULT_LABELS) as MatchResult[]

export default function EditCompetitionPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { getById, loadCompetitions } = useCompetitionStore()

  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [location, setLocation] = useState('')
  const [weightClass, setWeightClass] = useState('')
  const [giNogi, setGiNogi] = useState<GiType | null>(null)
  const [matches, setMatches] = useState<MatchDraft[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    getById(id)
      .then((comp) => {
        setName(comp.name)
        setDate(comp.date)
        setLocation(comp.location ?? '')
        setWeightClass(comp.weight_class ?? '')
        setGiNogi(comp.gi_nogi)
        setMatches(
          (comp.matches ?? [])
            .sort((a, b) => a.match_number - b.match_number)
            .map((m) => ({
              opponent_name: m.opponent_name,
              result: m.result ?? '',
              submission_used: m.submission_used ?? '',
              notes: m.notes ?? '',
            })),
        )
      })
      .catch(() => {
        toast.error(t('competitions.notFound'))
        navigate('/profile/competitions', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id])

  const addMatchDraft = () => {
    setMatches((prev) => [
      ...prev,
      { opponent_name: '', result: '', submission_used: '', notes: '' },
    ])
  }

  const updateMatch = (idx: number, field: keyof MatchDraft, value: string) => {
    setMatches((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)),
    )
  }

  const removeMatch = (idx: number) => {
    setMatches((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSave = async () => {
    if (!id) return
    if (!name.trim()) {
      toast.error(t('competitions.nameRequired'))
      return
    }
    setSaving(true)
    try {
      const { error: updateError } = await supabase
        .from('competitions')
        .update({
          name: name.trim(),
          date,
          location: location.trim() || null,
          weight_class: weightClass.trim() || null,
          gi_nogi: giNogi ?? null,
        })
        .eq('id', id)

      if (updateError) throw updateError

      // Delete existing matches and re-insert
      const { error: deleteError } = await supabase
        .from('competition_matches')
        .delete()
        .eq('competition_id', id)

      if (deleteError) throw deleteError

      const matchInserts = matches
        .filter((m) => m.opponent_name.trim())
        .map((m, i) => ({
          competition_id: id,
          opponent_name: m.opponent_name.trim(),
          result: m.result || null,
          submission_used: m.submission_used.trim() || null,
          match_number: i + 1,
          notes: m.notes.trim() || null,
        }))

      if (matchInserts.length > 0) {
        const { error: insertError } = await supabase
          .from('competition_matches')
          .insert(matchInserts)

        if (insertError) throw insertError
      }

      // Refresh store data
      await loadCompetitions()

      toast.success(t('competitions.saved'))
      navigate(`/profile/competitions/${id}`, { replace: true })
    } catch {
      toast.error(t('competitions.failedSave'))
    } finally {
      setSaving(false)
    }
  }

  const showSubmission = (result: string) =>
    result === 'win_submission' || result === 'loss_submission'

  if (loading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Loader2 className="size-5 animate-spin text-white/30" />
      </div>
    )
  }

  return (
    <div className="pt-2">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(`/profile/competitions/${id}`)}
          className="flex size-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]"
        >
          <ArrowLeft className="size-4 text-white/70" />
        </button>
        <h1 className="font-heading text-lg font-semibold text-white">{t('competitions.editTitle')}</h1>
      </div>

      {/* Form */}
      <div className="space-y-4">
        {/* Name */}
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('competitions.name')} *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="IBJJF Worlds 2025"
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
          />
        </div>

        {/* Date */}
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('competitions.date')}
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white focus:border-white/[0.15] focus:outline-none [color-scheme:dark]"
          />
        </div>

        {/* Location */}
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('competitions.location')}
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Long Beach, CA"
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
          />
        </div>

        {/* Weight Class */}
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('competitions.weightClass')}
          </label>
          <input
            type="text"
            value={weightClass}
            onChange={(e) => setWeightClass(e.target.value)}
            placeholder="Medio (82.3 kg)"
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
          />
        </div>

        {/* Gi / No-Gi */}
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('competitions.giNogi')}
          </label>
          <div className="flex gap-2">
            {(['gi', 'nogi', 'both'] as const).map((opt) => {
              const active = giNogi === opt
              const label = opt === 'gi' ? 'Gi' : opt === 'nogi' ? 'No-Gi' : t('giType.both' as any)
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setGiNogi(active ? null : opt)}
                  className={`relative flex-1 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active ? 'text-white' : 'text-white/40'}`}
                >
                  {active && (
                    <motion.div
                      className="absolute inset-0 rounded-lg border border-white/[0.1] bg-white/[0.08]"
                      layoutId="gi-nogi-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                  {!active && (
                    <div className="absolute inset-0 rounded-lg border border-white/[0.06] bg-white/[0.03]" />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Matches */}
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
              {t('competitions.matches')}
            </p>
            <button
              type="button"
              onClick={addMatchDraft}
              className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-white/50 transition-colors hover:bg-white/[0.08]"
            >
              <Plus className="size-3" />
              {t('competitions.addMatch')}
            </button>
          </div>

          {matches.length === 0 && (
            <p className="py-6 text-center text-xs text-white/20">
              {t('competitions.noMatchesAdded')}
            </p>
          )}

          <div className="space-y-3">
            {matches.map((match, idx) => (
              <motion.div
                key={idx}
                className="rounded-[12px] border border-white/[0.06] bg-white/[0.03] p-3"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/20">
                    {t('competitions.match', { number: idx + 1 })}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeMatch(idx)}
                    className="text-white/20 transition-colors hover:text-red-400"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={match.opponent_name}
                  onChange={(e) => updateMatch(idx, 'opponent_name', e.target.value)}
                  placeholder={t('competitions.opponent')}
                  className="mb-2 w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
                />

                <div className="mb-2">
                  {/* Step 1: Win / Loss / Draw */}
                  {(() => {
                    const currentResult = match.result as string
                    const category = currentResult.startsWith('win') ? 'win' : currentResult.startsWith('loss') ? 'loss' : currentResult === 'draw' ? 'draw' : null

                    return (
                      <>
                        <div className="mb-2 flex gap-2">
                          {[
                            { key: 'win', label: t('competitions.win' as any) || 'Win', color: 'emerald' },
                            { key: 'loss', label: t('competitions.loss' as any) || 'Loss', color: 'red' },
                            { key: 'draw', label: t('competitions.draw' as any) || 'Draw', color: 'white' },
                          ].map(({ key, label, color }) => {
                            const active = category === key
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => {
                                  if (key === 'draw') {
                                    updateMatch(idx, 'result', active ? '' : 'draw')
                                  } else {
                                    updateMatch(idx, 'result', active ? '' : `${key}_points`)
                                  }
                                }}
                                className={`flex-1 rounded-lg border py-2 text-xs font-semibold transition-colors ${
                                  active
                                    ? color === 'emerald'
                                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                                      : color === 'red'
                                        ? 'border-red-500/30 bg-red-500/15 text-red-400'
                                        : 'border-white/20 bg-white/10 text-white'
                                    : 'border-white/[0.06] bg-white/[0.03] text-white/40'
                                }`}
                              >
                                {label}
                              </button>
                            )
                          })}
                        </div>

                        {/* Step 2: Sub-type (only if win or loss selected) */}
                        {(category === 'win' || category === 'loss') && (
                          <div className="flex flex-wrap gap-1.5">
                            {RESULT_KEYS
                              .filter((r) => r.startsWith(category))
                              .map((value) => {
                                const active = currentResult === value
                                const subLabel = (t(`matchResult.${value}` as any) as string).replace(/^(Win|Loss|Victoria|Derrota)\s*(by |por )?/i, '')
                                return (
                                  <button
                                    key={value}
                                    type="button"
                                    onClick={() => updateMatch(idx, 'result', value)}
                                    className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                                      active
                                        ? category === 'win'
                                          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                                          : 'border-red-500/30 bg-red-500/15 text-red-400'
                                        : 'border-white/[0.06] bg-white/[0.03] text-white/40'
                                    }`}
                                  >
                                    {subLabel}
                                  </button>
                                )
                              })}
                          </div>
                        )}
                      </>
                    )
                  })()}
                </div>

                {showSubmission(match.result) && (
                  <input
                    type="text"
                    value={match.submission_used}
                    onChange={(e) => updateMatch(idx, 'submission_used', e.target.value)}
                    placeholder={t('competitions.submissionPlaceholder')}
                    className="mb-2 w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
                  />
                )}

                <input
                  type="text"
                  value={match.notes}
                  onChange={(e) => updateMatch(idx, 'notes', e.target.value)}
                  placeholder={t('competitions.notesOptional')}
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
                />
              </motion.div>
            ))}
          </div>
        </div>

        {/* Save */}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-[14px] border border-white/[0.1] bg-white/[0.08] py-3.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.12] disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : t('competitions.saveCompetition')}
        </button>
      </div>
    </div>
  )
}
