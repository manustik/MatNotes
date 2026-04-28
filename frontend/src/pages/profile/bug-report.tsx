import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Send, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { apiFetch } from '@/lib/api'

export default function BugReportPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [description, setDescription] = useState('')
  const [sending, setSending] = useState(false)

  const handleSubmit = async () => {
    if (!description.trim() || sending) return
    setSending(true)

    try {
      await apiFetch('/reports/bug', {
        method: 'POST',
        body: JSON.stringify({ description: description.trim() }),
      })
      toast.success(t('bugReport.success' as any))
      setDescription('')
      navigate(-1)
    } catch {
      toast.error(t('bugReport.error' as any))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="px-4 pb-32 pt-4">
      <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-sm text-white/50">
        <ArrowLeft className="size-4" />
        {t('common.back' as any)}
      </button>

      <h1 className="mb-2 text-lg font-bold text-white">{t('bugReport.title' as any)}</h1>
      <p className="mb-6 text-sm text-white/40">{t('bugReport.subtitle' as any)}</p>

      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={t('bugReport.placeholder' as any)}
        maxLength={2000}
        rows={6}
        className="mb-4 w-full rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 text-sm text-white placeholder:text-white/20 focus:border-white/[0.12] focus:outline-none"
      />

      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={handleSubmit}
        disabled={!description.trim() || sending}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/[0.1] py-3 text-sm font-medium text-white transition-colors disabled:opacity-30 active:bg-white/[0.15]"
      >
        {sending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <>
            <Send className="size-4" />
            {t('bugReport.send' as any)}
          </>
        )}
      </motion.button>
    </div>
  )
}
