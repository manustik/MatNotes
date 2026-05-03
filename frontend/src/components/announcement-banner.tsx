import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { useAnnouncementStore } from '@/stores/announcement-store'

const COLOR_STYLES: Record<string, { bg: string; border: string; text: string; cta: string }> = {
  info: {
    bg: 'bg-sky-500/[0.08]',
    border: 'border-sky-400/30',
    text: 'text-sky-200',
    cta: 'bg-sky-500/20 text-sky-200 hover:bg-sky-500/30',
  },
  success: {
    bg: 'bg-emerald-500/[0.08]',
    border: 'border-emerald-400/30',
    text: 'text-emerald-200',
    cta: 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30',
  },
  warning: {
    bg: 'bg-amber-500/[0.08]',
    border: 'border-amber-400/30',
    text: 'text-amber-200',
    cta: 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30',
  },
  danger: {
    bg: 'bg-rose-500/[0.08]',
    border: 'border-rose-400/30',
    text: 'text-rose-200',
    cta: 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/30',
  },
}

export function AnnouncementBanner() {
  const navigate = useNavigate()
  const banner = useAnnouncementStore((s) => s.banner)
  const loadBanner = useAnnouncementStore((s) => s.loadBanner)
  const dismissBanner = useAnnouncementStore((s) => s.dismissBanner)
  const clickBanner = useAnnouncementStore((s) => s.clickBanner)

  useEffect(() => {
    loadBanner()
  }, [loadBanner])

  const handleCta = async () => {
    if (!banner?.cta_url) return
    const target = banner.cta_url
    await clickBanner()
    if (/^https?:\/\//.test(target)) {
      window.open(target, '_blank', 'noopener,noreferrer')
    } else {
      navigate(target)
    }
  }

  return (
    <AnimatePresence>
      {banner && (
        <motion.div
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -80, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 30 }}
          className="fixed inset-x-0 top-0 z-50 px-3 pt-3"
        >
          <div
            className={`mx-auto flex max-w-md items-start gap-3 rounded-xl border ${
              COLOR_STYLES[banner.color]?.border ?? 'border-white/[0.08]'
            } ${COLOR_STYLES[banner.color]?.bg ?? 'bg-white/[0.04]'} p-3 shadow-2xl backdrop-blur-md`}
          >
            {banner.icon && (
              <span className="text-xl leading-tight">{banner.icon}</span>
            )}
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold ${COLOR_STYLES[banner.color]?.text ?? 'text-white'}`}>
                {banner.title}
              </p>
              <p className="mt-0.5 text-xs text-white/70">{banner.body}</p>
              {banner.cta_label && banner.cta_url && (
                <button
                  onClick={handleCta}
                  className={`mt-2 inline-flex rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    COLOR_STYLES[banner.color]?.cta ?? 'bg-white/[0.06] text-white'
                  }`}
                >
                  {banner.cta_label} →
                </button>
              )}
            </div>
            <button
              onClick={dismissBanner}
              aria-label="Cerrar"
              className="shrink-0 rounded-md p-1 text-white/40 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
