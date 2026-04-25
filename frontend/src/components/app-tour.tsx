import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from '@/lib/i18n'

const STEPS = [
  { titleKey: 'tour.homeTitle', descKey: 'tour.home', emoji: '🏠', highlight: 'nav-home' },
  { titleKey: 'tour.toolsTitle', descKey: 'tour.tools', emoji: '🧰', highlight: 'nav-tools' },
  { titleKey: 'tour.statsTitle', descKey: 'tour.stats', emoji: '📊', highlight: 'nav-stats' },
  { titleKey: 'tour.profileTitle', descKey: 'tour.profile', emoji: '👤', highlight: 'nav-profile' },
  { titleKey: 'tour.fabTitle', descKey: 'tour.fab', emoji: '➕', highlight: null },
]

export function AppTour() {
  const { t } = useTranslation()
  const [active, setActive] = useState(false)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const handler = () => {
      setStep(0)
      setActive(true)
    }
    window.addEventListener('matnotes:start-tour', handler)
    return () => window.removeEventListener('matnotes:start-tour', handler)
  }, [])

  // Add highlight ring to current nav element
  useEffect(() => {
    if (!active) return

    const currentStep = STEPS[step]
    // Remove all previous highlights
    document.querySelectorAll('[data-tour-highlight]').forEach((el) => {
      el.removeAttribute('data-tour-highlight')
    })

    if (currentStep.highlight) {
      const el = document.querySelector(`[data-tour="${currentStep.highlight}"]`)
      if (el) {
        el.setAttribute('data-tour-highlight', 'true')
      }
    }

    return () => {
      document.querySelectorAll('[data-tour-highlight]').forEach((el) => {
        el.removeAttribute('data-tour-highlight')
      })
    }
  }, [active, step])

  const next = () => {
    if (step < STEPS.length - 1) {
      setStep(step + 1)
    } else {
      setActive(false)
    }
  }

  const prev = () => {
    if (step > 0) setStep(step - 1)
  }

  const close = () => setActive(false)

  if (!active) return null

  const currentStep = STEPS[step]

  return (
    <>
      {/* Overlay */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9998] bg-black/60"
        onClick={close}
      />

      {/* Tour card — fixed above the nav */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-x-4 z-[10000] rounded-2xl border border-white/[0.1] bg-[#0E1219]/95 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
          style={{ bottom: 'calc(max(16px, env(safe-area-inset-bottom)) + 80px)' }}
        >
          {/* Close button */}
          <button
            onClick={close}
            className="absolute right-3 top-3 text-xs text-white/30 active:text-white/50"
          >
            ✕
          </button>

          {/* Content */}
          <div className="mb-4">
            <p className="mb-1 text-lg">
              <span className="mr-2">{currentStep.emoji}</span>
              <span className="font-semibold text-white">
                {t(currentStep.titleKey as any)}
              </span>
            </p>
            <p className="text-sm leading-relaxed text-white/50">
              {t(currentStep.descKey as any)}
            </p>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-white/25">
              {step + 1} / {STEPS.length}
            </span>
            <div className="flex gap-2">
              {step > 0 && (
                <button
                  onClick={prev}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.05] px-4 py-2 text-xs font-medium text-white/60 active:bg-white/[0.1]"
                >
                  ← {t('common.back')}
                </button>
              )}
              <button
                onClick={next}
                className="rounded-lg border border-white/[0.12] bg-white/[0.10] px-4 py-2 text-xs font-semibold text-white active:bg-white/[0.15]"
              >
                {step < STEPS.length - 1 ? 'Next →' : '✓ Done'}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  )
}
