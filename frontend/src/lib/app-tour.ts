import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'

export function startAppTour(translations: {
  fab: string
  home: string
  tools: string
  stats: string
  profile: string
}) {
  // Wait a bit for elements to render
  setTimeout(() => {
    const tourDriver = driver({
      showProgress: true,
      animate: true,
      overlayOpacity: 0.75,
      stagePadding: 12,
      stageRadius: 16,
      allowClose: true,
      popoverClass: 'matnotes-tour-popover',
      nextBtnText: 'Next →',
      prevBtnText: '← Back',
      doneBtnText: '✓ Done',
      steps: [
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
        {
          popover: {
            title: 'MatNotes',
            description: translations.fab,
            side: 'bottom',
            align: 'center',
          },
        },
      ],
    })

    tourDriver.drive()
  }, 300)
}
