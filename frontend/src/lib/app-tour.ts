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
    overlayColor: 'rgba(0,0,0,0.7)',
    stagePadding: 8,
    stageRadius: 14,
    popoverClass: 'matnotes-tour-popover',
    steps: [
      {
        popover: {
          title: 'MatNotes',
          description: translations.fab,
          side: 'left',
          align: 'center',
        },
        element: '.matnotes-fab',
      },
      {
        popover: {
          title: 'Home',
          description: translations.home,
          side: 'top',
          align: 'center',
        },
        element: '[data-tour="nav-home"]',
      },
      {
        popover: {
          title: 'Tools',
          description: translations.tools,
          side: 'top',
          align: 'center',
        },
        element: '[data-tour="nav-tools"]',
      },
      {
        popover: {
          title: 'Stats',
          description: translations.stats,
          side: 'top',
          align: 'center',
        },
        element: '[data-tour="nav-stats"]',
      },
      {
        popover: {
          title: 'Profile',
          description: translations.profile,
          side: 'top',
          align: 'center',
        },
        element: '[data-tour="nav-profile"]',
      },
    ],
  })

  tourDriver.drive()
}
