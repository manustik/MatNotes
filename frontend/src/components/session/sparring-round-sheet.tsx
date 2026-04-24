import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Plus } from 'lucide-react'
import type { SparringResult, SparringRound } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'

const RESULT_OPTIONS: SparringResult[] = [
  'submission',
  'submitted',
  'positional_win',
  'positional_loss',
  'draw',
  'reset',
]

export interface SparringRoundInput {
  partner_name: string
  result: SparringResult | null
  submission_used: string | null
  notes: string | null
}

interface SparringRoundSheetProps {
  open: boolean
  onClose: () => void
  onAdd: (round: SparringRoundInput) => void
  initial?: SparringRoundInput | null
}

export function SparringRoundSheet({ open, onClose, onAdd, initial }: SparringRoundSheetProps) {
  const { t } = useTranslation()
  const [partner, setPartner] = useState('')
  const [result, setResult] = useState<SparringResult | null>(null)
  const [submissionUsed, setSubmissionUsed] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (open) {
      setPartner(initial?.partner_name ?? '')
      setResult(initial?.result ?? null)
      setSubmissionUsed(initial?.submission_used ?? '')
      setNotes(initial?.notes ?? '')
    }
  }, [open, initial])

  const showSubmission = result === 'submission' || result === 'submitted'

  const handleAdd = () => {
    if (!partner.trim()) return
    onAdd({
      partner_name: partner.trim(),
      result,
      submission_used: showSubmission && submissionUsed.trim() ? submissionUsed.trim() : null,
      notes: notes.trim() || null,
    })
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed inset-x-0 bottom-0 z-[160] max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-white/[0.08] bg-[#0C0F18]/95 px-4 pb-8 pt-4 backdrop-blur-2xl"
          >
            {/* Handle */}
            <div className="mb-4 flex justify-center">
              <div className="h-1 w-10 rounded-full bg-white/[0.15]" />
            </div>

            {/* Header */}
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {initial ? t('sparringSheet.editRound') : t('sparringSheet.addRound')}
              </h3>
              <button
                onClick={onClose}
                className="flex size-8 items-center justify-center rounded-full text-zinc-400 active:bg-white/[0.06]"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Partner name */}
            <div className="mb-4">
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                {t('sparringSheet.partnerName')}
              </label>
              <input
                type="text"
                placeholder={t('sparringSheet.partnerPlaceholder')}
                value={partner}
                onChange={(e) => setPartner(e.target.value)}
                className="w-full rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/[0.15] focus:outline-none"
              />
            </div>

            {/* Result */}
            <div className="mb-4">
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                {t('sparringSheet.result')}
              </label>
              <div className="flex flex-wrap gap-2">
                {RESULT_OPTIONS.map((opt) => {
                  const active = result === opt
                  return (
                    <motion.button
                      key={opt}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setResult(active ? null : opt)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-xl transition-colors ${
                        active
                          ? 'border-white/[0.2] bg-white/[0.12] text-white'
                          : 'border-white/[0.06] bg-white/[0.03] text-zinc-400 active:bg-white/[0.06]'
                      }`}
                    >
                      {t(`sparring.${opt}` as any)}
                    </motion.button>
                  )
                })}
              </div>
            </div>

            {/* Submission used */}
            <AnimatePresence>
              {showSubmission && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mb-4 overflow-hidden"
                >
                  <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                    {t('sparringSheet.submission')}
                  </label>
                  <input
                    type="text"
                    placeholder={t('sparringSheet.submissionPlaceholder')}
                    value={submissionUsed}
                    onChange={(e) => setSubmissionUsed(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/[0.15] focus:outline-none"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Notes */}
            <div className="mb-6">
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                {t('sparringSheet.notes')} <span className="text-zinc-600">({t('common.optional')})</span>
              </label>
              <textarea
                placeholder={t('sparringSheet.notesPlaceholder')}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/[0.15] focus:outline-none"
              />
            </div>

            {/* Add button */}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleAdd}
              disabled={!partner.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.15] bg-white/[0.12] py-3.5 text-sm font-bold text-white backdrop-blur-xl transition-opacity disabled:opacity-40 active:bg-white/[0.18]"
            >
              <Plus className="size-4" />
              {initial ? t('sparringSheet.updateButton') : t('sparringSheet.addButton')}
            </motion.button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
