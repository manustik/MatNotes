import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, X, Share } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function InstallBanner() {
  const { t } = useTranslation()
  const [show, setShow] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [showIOSGuide, setShowIOSGuide] = useState(false)

  useEffect(() => {
    // Don't show if already installed as PWA
    if (window.matchMedia('(display-mode: standalone)').matches) return
    // Don't show if dismissed before
    if (localStorage.getItem('matnotes_install_dismissed')) return

    // Detect iOS
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    setIsIOS(ios)

    if (ios) {
      // Show banner after 10 seconds on iOS
      const timer = setTimeout(() => setShow(true), 10000)
      return () => clearTimeout(timer)
    }

    // Android/Desktop: capture the install prompt
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setTimeout(() => setShow(true), 5000)
    }

    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        setShow(false)
      }
      setDeferredPrompt(null)
    }
  }

  const dismiss = () => {
    setShow(false)
    localStorage.setItem('matnotes_install_dismissed', 'true')
  }

  if (!show) return null

  return (
    <>
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 50 }}
          className="fixed inset-x-4 z-[200] rounded-2xl border border-white/[0.08] bg-[#0E1219]/95 p-4 shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
          style={{ bottom: 'calc(max(16px, env(safe-area-inset-bottom)) + 80px)' }}
        >
          <button
            onClick={dismiss}
            className="absolute right-3 top-3 text-white/30 active:text-white/50"
          >
            <X className="size-4" />
          </button>

          <div className="flex items-start gap-3">
            <img src="/icon.png" alt="" className="size-12 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{t('install.title')}</p>
              <p className="mt-0.5 text-xs text-white/40">{t('install.description')}</p>

              {isIOS ? (
                <button
                  onClick={() => setShowIOSGuide(true)}
                  className="mt-3 flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white active:bg-white/[0.15]"
                >
                  <Share className="size-3.5" />
                  {t('install.howTo')}
                </button>
              ) : deferredPrompt ? (
                <button
                  onClick={handleInstall}
                  className="mt-3 flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white active:bg-white/[0.15]"
                >
                  <Download className="size-3.5" />
                  {t('install.button')}
                </button>
              ) : null}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* iOS install guide overlay */}
      <AnimatePresence>
        {showIOSGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 p-6"
            onClick={() => setShowIOSGuide(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-2xl border border-white/[0.08] bg-[#0E1219] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <img src="/icon.png" alt="" className="mx-auto mb-4 size-16 rounded-2xl" />
              <h3 className="mb-4 text-center text-lg font-semibold text-white">{t('install.iosTitle')}</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-xs font-bold text-white">1</span>
                  <p className="text-sm text-white/60">{t('install.iosStep1')}</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-xs font-bold text-white">2</span>
                  <p className="text-sm text-white/60">{t('install.iosStep2')}</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-xs font-bold text-white">3</span>
                  <p className="text-sm text-white/60">{t('install.iosStep3')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-xl border border-white/[0.12] bg-white/[0.08] py-3 text-sm font-semibold text-white active:bg-white/[0.15]"
              >
                {t('install.understood')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
