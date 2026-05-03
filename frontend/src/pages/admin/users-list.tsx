import { useEffect, useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Search, Loader2, AlertCircle, ChevronLeft, ChevronRight, Bot, Ban, Crown } from 'lucide-react'
import { apiFetch } from '@/lib/api'

interface AdminUser {
  id: string
  email: string | null
  display_name: string | null
  username: string | null
  belt_rank: string | null
  belt_degrees: number | null
  country: string | null
  city: string | null
  subscription_tier: string
  trial_ends_at: string | null
  subscription_expires_at: string | null
  is_admin: boolean
  is_bot: boolean
  is_public: boolean
  sessions_count: number
  follows_count: number
  last_sign_in_at: string | null
  banned_until: string | null
  created_at: string
}

interface UsersListResponse {
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  users: AdminUser[]
}

const BELT_COLORS: Record<string, string> = {
  white: '#F5F5F5', blue: '#1565C0', purple: '#7B1FA2', brown: '#5D4037', black: '#212121',
}

const TIER_OPTIONS = [
  { value: '',      label: 'Todos' },
  { value: 'pro',   label: 'Pro' },
  { value: 'trial', label: 'Prueba activa' },
  { value: 'free',  label: 'Free / expirado' },
]

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: '2-digit' })
}

function fmtRelative(iso: string | null): string {
  if (!iso) return 'nunca'
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'ahora'
  if (mins < 60) return `hace ${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `hace ${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `hace ${days}d`
  const months = Math.floor(days / 30)
  return `hace ${months}mes`
}

function tierBadge(tier: string, trialEndsAt: string | null, expiresAt: string | null): { label: string; cls: string } {
  const now = Date.now()
  if (tier === 'pro' || (expiresAt && new Date(expiresAt).getTime() > now)) {
    return { label: 'PRO', cls: 'bg-emerald-500/15 text-emerald-300' }
  }
  if (trialEndsAt && new Date(trialEndsAt).getTime() > now) {
    return { label: 'PRUEBA', cls: 'bg-amber-500/15 text-amber-300' }
  }
  return { label: 'FREE', cls: 'bg-white/[0.06] text-white/40' }
}

export default function AdminUsersListPage() {
  const [data, setData] = useState<UsersListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [tier, setTier] = useState('')
  const [includeBots, setIncludeBots] = useState(false)
  const [page, setPage] = useState(1)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchUsers = (currentPage: number) => {
    setLoading(true)
    setError(null)
    const params = new URLSearchParams()
    if (search.trim()) params.set('search', search.trim())
    if (tier) params.set('tier', tier)
    if (includeBots) params.set('include_bots', 'true')
    params.set('page', String(currentPage))
    params.set('page_size', '50')

    apiFetch<UsersListResponse>(`/admin/users?${params.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }

  // Refetch on filter changes (debounced for search)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setPage(1)
      fetchUsers(1)
    }, search.length > 0 ? 300 : 0)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, tier, includeBots])

  // Pagination
  useEffect(() => {
    fetchUsers(page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Usuarios</h1>
        <p className="mt-1 text-sm text-white/40">
          {data ? `${data.totalCount.toLocaleString('es-ES')} usuarios ${includeBots ? 'totales' : 'reales'}` : '...'}
        </p>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/30" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, usuario o email..."
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] py-2 pl-10 pr-3 text-sm text-white placeholder:text-white/20 focus:border-white/[0.16] focus:outline-none"
          />
        </div>
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
        >
          {TIER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value} className="bg-[#0E1219]">{o.label}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white/70">
          <input
            type="checkbox"
            checked={includeBots}
            onChange={(e) => setIncludeBots(e.target.checked)}
            className="accent-emerald-500"
          />
          Incluir bots
        </label>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.02]">
        {loading && !data && (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="size-6 animate-spin text-white/30" />
          </div>
        )}

        {data && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.04] text-left text-[10px] uppercase tracking-widest text-white/30">
                  <th className="px-4 py-2.5 font-medium">Usuario</th>
                  <th className="px-2 py-2.5 font-medium">Email</th>
                  <th className="px-2 py-2.5 font-medium">Cinturón</th>
                  <th className="px-2 py-2.5 font-medium">Ubicación</th>
                  <th className="px-2 py-2.5 font-medium">Plan</th>
                  <th className="px-2 py-2.5 text-right font-medium">Sesiones</th>
                  <th className="px-2 py-2.5 text-right font-medium">Sigue a</th>
                  <th className="px-2 py-2.5 font-medium">Última act.</th>
                  <th className="px-2 py-2.5 font-medium">Registro</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {data.users.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-sm text-white/30">No hay usuarios que coincidan con los filtros.</td>
                  </tr>
                )}
                {data.users.map((u) => {
                  const badge = tierBadge(u.subscription_tier, u.trial_ends_at, u.subscription_expires_at)
                  const banned = u.banned_until && new Date(u.banned_until).getTime() > Date.now()
                  return (
                    <tr key={u.id} className="border-b border-white/[0.03] transition-colors hover:bg-white/[0.02] last:border-0">
                      <td className="px-4 py-3">
                        <Link to={`/admin/users/${u.id}`} className="block">
                          <div className="font-medium text-white/90 hover:text-white">{u.display_name || '(sin nombre)'}</div>
                          <div className="text-xs text-white/40">{u.username ? `@${u.username}` : '—'}</div>
                        </Link>
                      </td>
                      <td className="px-2 py-3 text-white/60">{u.email || '—'}</td>
                      <td className="px-2 py-3">
                        {u.belt_rank ? (
                          <div className="flex items-center gap-2">
                            <div className="size-2.5 rounded-full" style={{ backgroundColor: BELT_COLORS[u.belt_rank] }} />
                            <span className="capitalize text-white/70">{u.belt_rank}</span>
                            {u.belt_degrees ? <span className="text-xs text-white/30">{u.belt_degrees}°</span> : null}
                          </div>
                        ) : <span className="text-white/30">—</span>}
                      </td>
                      <td className="px-2 py-3 text-white/60">
                        {[u.city, u.country].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="px-2 py-3">
                        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-2 py-3 text-right tabular-nums text-white/70">{u.sessions_count}</td>
                      <td className="px-2 py-3 text-right tabular-nums text-white/70">{u.follows_count}</td>
                      <td className="px-2 py-3 text-white/50">{fmtRelative(u.last_sign_in_at)}</td>
                      <td className="px-2 py-3 text-white/50">{fmtDate(u.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {u.is_admin && <Crown className="size-3.5 text-amber-400" aria-label="Admin" />}
                          {u.is_bot && <Bot className="size-3.5 text-white/30" aria-label="Bot" />}
                          {banned && <Ban className="size-3.5 text-red-400" aria-label="Baneado" />}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-white/40">
            Página {data.page} de {data.totalPages} · {data.totalCount} en total
          </span>
          <div className="flex items-center gap-1">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-white/[0.08] p-2 text-white/60 transition-colors hover:bg-white/[0.04] disabled:opacity-30"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              disabled={page === data.totalPages}
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              className="rounded-lg border border-white/[0.08] p-2 text-white/60 transition-colors hover:bg-white/[0.04] disabled:opacity-30"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
