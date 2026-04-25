import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'

export function startAppTour(translations: {
  fab: string
  home: string
  tools: string
  stats: string
  profile: string
}) {
  setTimeout(() => {
    const tourDriver = driver({
      showProgress: true,
      animate: true,
      stagePadding: 8,
      stageRadius: 20,
      allowClose: true,
      popoverClass: 'matnotes-tour-popover',
      nextBtnText: 'Next →',
      prevBtnText: '← Back',
      doneBtnText: '✓ Done',
      onHighlightStarted: (_el, step) => {
        // Force scroll to bottom so nav is visible
        if (step.element) {
          const el = document.querySelector(step.element as string)
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }
        }
      },
      steps: [
        {
          element: '[data-tour="nav-home"]',
          popover: {
            title: '🏠 Home',
            description: translations.home,
            side: 'top' as const,
            align: 'center' as const,
          },
        },
        {
          element: '[data-tour="nav-tools"]',
          popover: {
            title: '🧰 Tools',
            description: translations.tools,
            side: 'top' as const,
            align: 'center' as const,
          },
        },
        {
          element: '[data-tour="nav-stats"]',
          popover: {
            title: '📊 Stats',
            description: translations.stats,
            side: 'top' as const,
            align: 'center' as const,
          },
        },
        {
          element: '[data-tour="nav-profile"]',
          popover: {
            title: '👤 Profile',
            description: translations.profile,
            side: 'top' as const,
            align: 'center' as const,
          },
        },
        {
          popover: {
            title: '➕ New Session',
            description: translations.fab,
          },
        },
      ],
    })

    tourDriver.drive()
  }, 800)
}
