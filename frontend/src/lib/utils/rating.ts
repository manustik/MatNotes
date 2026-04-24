export function ratingColor(rating: number | null | undefined): string {
  if (rating == null) return 'text-zinc-500'
  if (rating <= 3) return 'text-red-400'
  if (rating <= 6) return 'text-amber-400'
  return 'text-emerald-400'
}

export function ratingBgColor(rating: number | null | undefined): string {
  if (rating == null) return 'bg-zinc-500/10'
  if (rating <= 3) return 'bg-red-400/10'
  if (rating <= 6) return 'bg-amber-400/10'
  return 'bg-emerald-400/10'
}
