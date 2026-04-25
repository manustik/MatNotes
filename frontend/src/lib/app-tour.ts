import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'

export function startAppTour(translations: {
  fab: string
  home: string
  tools: string
  stats: string
  profile: string
}) {
  const tourDriver = driver({
    showProgress: true,
    animate: true,
    overlayColor: 'rgba(0,0,0,0.75)',
    overlayOpacity: 0.75,
    stagePadding: 10,
    stageRadius: 14,
    allowClose: true,
    popoverClass: 'matnotes-tour-popover',
    nextBtnText: 'Next →',
    prevBtnText: '← Back',
    doneBtnText: 'Done',
    onHighlightStarted: (element) => {
      // Ensure highlighted element is visible above overlay
      if (element) {
        const el = element as unknown as { getElement?: () => HTMLElement }
        if (el.getElement) {
          const domEl = el.getElement()
          if (domEl) domEl.style.position = 'relative'
        }
      }
    },
    steps: [
      {
        element: '.matnotes-fab',
        popover: {
          title: 'MatNotes',
          description: translations.fab,
          side: 'left',
          align: 'center',
        },
      },
      {
        element: '[data-tour="nav-home"]',
        popover: {
          title: 'Home',
          description: translations.home,
          side: 'top',
          align: 'center',
        },
      },
      {
        element: '[data-tour="nav-tools"]',
        popover: {
          title: 'Tools',
          description: translations.tools,
          side: 'top',
          align: 'center',
        },
      },
      {
        element: '[data-tour="nav-stats"]',
        popover: {
          title: 'Stats',
          description: translations.stats,
          side: 'top',
          align: 'center',
        },
      },
      {
        element: '[data-tour="nav-profile"]',
        popover: {
          title: 'Profile',
          description: translations.profile,
          side: 'top',
          align: 'center',
        },
      },
    ],
  })

  tourDriver.drive()
}
