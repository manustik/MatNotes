import type { LucideIcon } from 'lucide-react'

export type KpiAccent = 'emerald' | 'amber' | 'sky' | 'rose' | undefined

const ACCENT_COLORS: Record<NonNullable<KpiAccent>, { value: string; icon: string }> = {
  emerald: { value: 'text-emerald-300', icon: 'text-emerald-400' },
  amber:   { value: 'text-amber-300',   icon: 'text-amber-400' },
  sky:     { value: 'text-sky-300',     icon: 'text-sky-400' },
  rose:    { value: 'text-rose-300',    icon: 'text-rose-400' },
}

export function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: LucideIcon
  label: string
  value: string | number
  hint?: string
  accent?: KpiAccent
}) {
  const colors = accent ? ACCENT_COLORS[accent] : { value: 'text-white', icon: 'text-white/30' }
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-widest text-white/40">{label}</span>
        <Icon className={`size-4 ${colors.icon}`} />
      </div>
      <p className={`mt-2 text-xl font-bold tabular-nums md:text-2xl ${colors.value}`}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[11px] text-white/30">{hint}</p>}
    </div>
  )
}
