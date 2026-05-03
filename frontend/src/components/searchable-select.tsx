import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search, X, Check } from 'lucide-react'

export interface SearchableSelectOption {
  value: string
  label: string
  hint?: string
}

interface SearchableSelectProps {
  value: string | null
  options: SearchableSelectOption[]
  onChange: (value: string | null) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  allowClear?: boolean
  /**
   * If true, when the user selects an option whose value === '__custom__'
   * the parent should render a separate input for free-text. The component
   * itself does NOT manage the custom value — it only signals selection.
   */
  className?: string
}

/**
 * Generic searchable dropdown. Accessible (focuses search on open, closes
 * on outside-click or Escape), keyboard-friendly, dark-themed to match
 * the rest of the admin panel.
 */
export function SearchableSelect({
  value,
  options,
  onChange,
  placeholder = 'Selecciona…',
  searchPlaceholder = 'Buscar…',
  emptyMessage = 'Sin resultados',
  allowClear = true,
  className = '',
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.hint?.toLowerCase().includes(q) ?? false),
    )
  }, [options, query])

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Focus the search input when dropdown opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0)
    } else {
      setQuery('')
    }
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open])

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-left text-sm text-white transition-colors hover:bg-white/[0.04] focus:border-white/[0.16] focus:outline-none"
      >
        <span className={selected ? 'truncate' : 'text-white/40 truncate'}>
          {selected ? selected.label : placeholder}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {selected && allowClear && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation()
                onChange(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation()
                  onChange(null)
                }
              }}
              className="rounded p-0.5 text-white/40 hover:text-white"
              aria-label="Limpiar"
            >
              <X className="size-3.5" />
            </span>
          )}
          <ChevronDown className={`size-4 text-white/40 transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-hidden rounded-lg border border-white/[0.1] bg-[#0E1219] shadow-2xl">
          <div className="relative border-b border-white/[0.06]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-white/30" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent py-2 pl-8 pr-3 text-sm text-white placeholder:text-white/30 focus:outline-none"
            />
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-white/30">{emptyMessage}</p>
            ) : (
              filtered.map((o) => {
                const isSelected = o.value === value
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => {
                      onChange(o.value)
                      setOpen(false)
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm transition-colors hover:bg-white/[0.04] ${
                      isSelected ? 'text-emerald-300' : 'text-white/80'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{o.label}</div>
                      {o.hint && <div className="truncate text-[10px] text-white/30">{o.hint}</div>}
                    </div>
                    {isSelected && <Check className="size-3.5 shrink-0 text-emerald-400" />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
