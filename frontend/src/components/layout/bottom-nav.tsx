import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Home, BarChart2, User, Compass, Plus } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from '@/lib/i18n'

const tabDefs = [
  { to: '/home', icon: Home, labelKey: 'nav.home', tourId: 'nav-home' },
  { to: '/discover', icon: Compass, labelKey: 'nav.discover', tourId: 'nav-discover' },
  { to: '/stats', icon: BarChart2, labelKey: 'nav.stats', tourId: 'nav-stats' },
  { to: '/profile', icon: User, labelKey: 'nav.profile', tourId: 'nav-profile' },
] as const

export function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useTranslation()

  const tabs = tabDefs.map((tab) => ({
    ...tab,
    label: t(tab.labelKey as any),
  }))

  return (
    <>
      {/* FAB — New Session (only on Home) */}
      <AnimatePresence>
        {location.pathname === '/home' && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            onClick={() => navigate('/session/new')}
            className="matnotes-fab fixed right-5 z-50 flex size-14 items-center justify-center rounded-full bg-white/[0.12] shadow-[0_4px_20px_rgba(255,255,255,0.08),0_0_1px_rgba(255,255,255,0.2)] backdrop-blur-xl"
            style={{ bottom: 'calc(max(16px, env(safe-area-inset-bottom)) + 76px)' }}
            whileTap={{ scale: 0.88 }}
          >
            <Plus className="size-6 text-white" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Bottom Nav */}
      <nav className="fixed z-50 left-1/2 -translate-x-1/2 w-[min(300px,90vw)]" style={{ bottom: 'max(16px, env(safe-area-inset-bottom))' }}>
        <div className="flex items-center rounded-full border border-white/[0.08] bg-black/60 p-2 shadow-[0_8px_32px_rgba(0,0,0,0.4)] backdrop-blur-2xl">
          {tabs.map((tab) => {
            const isActive = location.pathname.startsWith(tab.to)

            return (
              <NavLink key={tab.to} to={tab.to} className="flex-1" data-tour={tab.tourId}>
                <motion.div
                  className="relative flex h-11 items-center justify-center"
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                >
                  {isActive && (
                    <motion.div
                      layoutId="tab-bubble"
                      className="absolute inset-0 rounded-full bg-white/[0.12]"
                      style={{
                        boxShadow: '0 0 16px rgba(255,255,255,0.08), inset 0 1px 0 rgba(255,255,255,0.1)',
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 350,
                        damping: 25,
                        mass: 0.8,
                      }}
                    />
                  )}

                  {isActive && (
                    <motion.div
                      layoutId="tab-glow"
                      className="absolute -bottom-3 h-4 w-12 rounded-full bg-white/[0.06] blur-md"
                      transition={{
                        type: 'spring',
                        stiffness: 350,
                        damping: 25,
                        mass: 0.8,
                      }}
                    />
                  )}

                  <div className="relative z-10 flex flex-col items-center justify-center gap-0.5 px-3">
                    <motion.div
                      animate={{ scale: isActive ? 1 : 0.9 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                    >
                      <tab.icon
                        className={`size-[18px] transition-colors duration-200 ${
                          isActive ? 'text-white' : 'text-white/35'
                        }`}
                      />
                    </motion.div>

                    <motion.span
                      animate={{ opacity: isActive ? 1 : 0.3 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className={`whitespace-nowrap text-[9px] font-semibold ${
                        isActive ? 'text-white' : 'text-white/30'
                      }`}
                    >
                      {tab.label}
                    </motion.span>
                  </div>
                </motion.div>
              </NavLink>
            )
          })}
        </div>
      </nav>
    </>
  )
}
