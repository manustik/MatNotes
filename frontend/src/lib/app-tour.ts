// Tour is now handled by AppTour React component
// This file kept for backwards compatibility
export function startAppTour(_translations?: Record<string, string>) {
  // Dispatches custom event that AppTour component listens to
  window.dispatchEvent(new CustomEvent('matnotes:start-tour'))
}
