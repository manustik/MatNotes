const PERIODS = [
  { label: '7 días', value: 7 },
  { label: '30 días', value: 30 },
  { label: '90 días', value: 90 },
]

export function PeriodSelector({
  days,
  onChange,
}: {
  days: number
  onChange: (d: number) => void
}) {
  return (
    <div className="flex rounded-lg border border-white/[0.08] bg-white/[0.02] p-1">
      {PERIODS.map((p) => (
        <button
          key={p.value}
          onClick={() => onChange(p.value)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            days === p.value
              ? 'bg-white/[0.08] text-white'
              : 'text-white/40 hover:text-white/70'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}
