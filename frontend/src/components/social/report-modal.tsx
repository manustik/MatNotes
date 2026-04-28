import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useModerationStore } from '@/stores/moderation-store'
import { useTranslation } from '@/lib/i18n'

interface ReportModalProps {
  open: boolean
  onClose: () => void
  targetType: 'user' | 'session' | 'comment'
  targetId: string
}

export function ReportModal({ open, onClose, targetType, targetId }: ReportModalProps) {
  const { t } = useTranslation()
  const { reportContent } = useModerationStore()
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)

  const handleSubmit = async () => {
    if (!reason.trim() || sending) return
    setSending(true)
    const success = await reportContent(targetType, targetId, reason.trim())
    setSending(false)
    if (success) {
      toast.success(t('moderation.reportSent' as any))
      setReason('')
      onClose()
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="mx-6 w-full max-w-sm rounded-2xl border border-white/[0.08] bg-[#0E1219] p-6"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {t('moderation.reportTitle' as any)}
              </h3>
              <button onClick={onClose}>
                <X className="size-4 text-white/30" />
              </button>
            </div>

            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('moderation.reportPlaceholder' as any)}
              maxLength={500}
              rows={3}
              className="mb-4 w-full rounded-xl border border-white/[0.06] bg-white/[0.03] p-3 text-sm text-white placeholder:text-white/20 focus:outline-none"
            />

            <button
              onClick={handleSubmit}
              disabled={!reason.trim() || sending}
              className="w-full rounded-xl bg-red-500/20 py-2.5 text-sm font-medium text-red-400 transition-colors disabled:opacity-30 active:bg-red-500/30"
            >
              {sending ? (
                <Loader2 className="mx-auto size-4 animate-spin" />
              ) : (
                t('moderation.sendReport' as any)
              )}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
