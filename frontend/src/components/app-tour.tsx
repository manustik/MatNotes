import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from '@/lib/i18n'

type ModalPosition = 'top' | 'bottom'

interface TourStep {
  titleKey: string
  descKey: string
  highlight: string | null
  route: string
  modalPosition: ModalPosition
  highlightSelector?: string // custom selector override
}

const STEPS: TourStep[] = [
  // Home feed
  { titleKey: 'tour.homeTitle', descKey: 'tour.home', highlight: 'nav-home', route: '/home', modalPosition: 'top' },
  // FAB — create session
  { titleKey: 'tour.fabTitle', descKey: 'tour.fab', highlight: 'fab', route: '/home', modalPosition: 'top' },
  // Share sessions
  { titleKey: 'tour.shareTitle', descKey: 'tour.share', highlight: null, route: '/home', modalPosition: 'top' },
  // AI Coach card
  { titleKey: 'tour.aiCoachTitle', descKey: 'tour.aiCoach', highlight: 'ai-coach-card', route: '/home', modalPosition: 'bottom' },
  // Weekly stats
  { titleKey: 'tour.weeklyStatsTitle', descKey: 'tour.weeklyStats', highlight: 'weekly-stats', route: '/home', modalPosition: 'bottom' },
  // Discover
  { titleKey: 'tour.discoverTitle', descKey: 'tour.discover', highlight: 'nav-discover', route: '/discover', modalPosition: 'top' },
  // Stats
  { titleKey: 'tour.statsTitle', descKey: 'tour.stats', highlight: 'nav-stats', route: '/stats', modalPosition: 'top' },
  // Profile
  { titleKey: 'tour.profileTitle', descKey: 'tour.profile', highlight: 'nav-profile', route: '/profile', modalPosition: 'top' },
]

export function AppTour() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [active, setActive] = useState(false)
  const [step, setStep] = useState(0)
  const [cutout, setCutout] = useState<{ x: number; y: number; w: number; h: number } | null>(null)

  useEffect(() => {
    const handler = () => {
      setStep(0)
      setActive(true)
    }
    window.addEventListener('matnotes:start-tour', handler)
    return () => window.removeEventListener('matnotes:start-tour', handler)
  }, [])

  const getSelector = useCallback((s: TourStep): string | null => {
    if (!s.highlight) return null
    if (s.highlightSelector) return s.highlightSelector
    if (s.highlight === 'fab') return '.matnotes-fab'
    if (s.highlight === 'ai-coach-card') return '[data-tour="ai-coach-card"]'
    if (s.highlight === 'weekly-stats') return '[data-tour="weekly-stats"]'
    return `[data-tour="${s.highlight}"]`
  }, [])

  const updateCutout = useCallback(() => {
    if (!active) return

    const currentStep = STEPS[step]
    const selector = getSelector(currentStep)
    if (selector) {
      const el = document.querySelector(selector)
      if (el) {
        const rect = el.getBoundingClientRect()
        const isCircle = currentStep.highlight === 'fab'
        const padding = isCircle ? 10 : 8
        setCutout({
          x: rect.left - padding,
          y: rect.top - padding,
          w: rect.width + padding * 2,
          h: rect.height + padding * 2,
        })
        return
      }
    }
    setCutout(null)
  }, [active, step, getSelector])

  useEffect(() => {
    if (active && STEPS[step].route) {
      navigate(STEPS[step].route)
    }
    const timer = setTimeout(updateCutout, 200)
    return () => clearTimeout(timer)
  }, [active, step, navigate, updateCutout])

  useEffect(() => {
    window.addEventListener('resize', updateCutout)
    return () => window.removeEventListener('resize', updateCutout)
  }, [updateCutout])

  const next = () => {
    if (step < STEPS.length - 1) {
      setStep(step + 1)
    } else {
      setActive(false)
      navigate('/home')
    }
  }

  const prev = () => {
    if (step > 0) setStep(step - 1)
  }

  const close = () => {
    setActive(false)
    navigate('/home')
  }

  if (!active) return null

  const currentStep = STEPS[step]
  const isCircle = currentStep.highlight === 'fab'

  // Modal position: if element is at the bottom, show modal at top and vice versa
  const modalStyle: React.CSSProperties = currentStep.modalPosition === 'top'
    ? { top: '80px' }
    : { top: cutout ? `${cutout.y + cutout.h + 16}px` : '80px' }

  return (
    <>
      {/* Overlay with cutout hole */}
      <svg
        className="fixed inset-0 z-[9998]"
        style={{ width: '100vw', height: '100vh' }}
        onClick={close}
      >
        <defs>
          <mask id="tour-mask">
            <rect width="100%" height="100%" fill="white" />
            {cutout && (
              <rect
                x={cutout.x}
                y={cutout.y}
                width={cutout.w}
                height={cutout.h}
                rx={isCircle ? cutout.w / 2 : 16}
                ry={isCircle ? cutout.h / 2 : 16}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(0,0,0,0.7)"
          mask="url(#tour-mask)"
        />
      </svg>

      {/* Tour card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: currentStep.modalPosition === 'top' ? -10 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-x-4 z-[10000] rounded-2xl border border-white/[0.1] bg-[#0E1219]/95 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
          style={modalStyle}
        >
          <button
            onClick={close}
            className="absolute right-3 top-3 text-xs text-white/30 active:text-white/50"
          >
            ✕
          </button>

          <div className="mb-4">
            <p className="mb-1.5 text-base font-semibold text-white">
              {t(currentStep.titleKey as any)}
            </p>
            <p className="text-sm leading-relaxed text-white/50">
              {t(currentStep.descKey as any)}
            </p>
          </div>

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
                {step < STEPS.length - 1 ? `${t('onboarding.next' as any)}` : '✓ Done'}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  )
}
