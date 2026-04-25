// Tour is now handled by AppTour React component
// This file kept for backwards compatibility
export function startAppTour(_translations: {
  fab: string
  home: string
  tools: string
  stats: string
  profile: string
}) {
  // Dispatches custom event that AppTour component listens to
  window.dispatchEvent(new CustomEvent('matnotes:start-tour'))
}
