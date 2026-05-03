import { useEffect, useState } from 'react'
import {
  Users, Crown, Sparkles, TrendingDown, Activity,
  CalendarPlus, Share2, Heart, MessageCircle, UserPlus,
  Loader2, AlertCircle, Globe2,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { KpiCard } from './_components/kpi-card'
import { PeriodSelector } from './_components/period-selector'

interface OverviewResponse {
  period: { from: string; to: string }
  totals: {
    total_users: number
    pro_users: number
    trial_active: number
    trial_expired_no_convert: number
    mau_30d: number
  }
  period_metrics: {
    signups: number
    sessions_created: number
    sessions_shared: number
    likes: number
    comments: number
    follows: number
  }
  signups_daily: { day: string; count: number }[]
  top_countries: { country: string; count: number }[]
  belts: { belt: string; count: number }[]
}

const BELT_COLORS: Record<string, string> = {
  white: '#F5F5F5',
  blue: '#1565C0',
  purple: '#7B1FA2',
  brown: '#5D4037',
  black: '#212121',
}

const REGION_NAMES = new Intl.DisplayNames(['es'], { type: 'region' })

function fmt(n: number): string {
  return new Intl.NumberFormat('es-ES').format(n)
}

export default function AdminOverviewPage() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState<OverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    apiFetch<OverviewResponse>(`/admin/overview?days=${days}`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [days])

  const conversionRate = data
    ? (() => {
        const denom = data.totals.trial_active + data.totals.trial_expired_no_convert + data.totals.pro_users
        if (denom === 0) return null
        return (data.totals.pro_users / denom) * 100
      })()
    : null

  const churnRate = data
    ? (() => {
        const denom = data.totals.trial_active + data.totals.trial_expired_no_convert + data.totals.pro_users
        if (denom === 0) return null
        return (data.totals.trial_expired_no_convert / denom) * 100
      })()
    : null

  const maxBelts = data ? Math.max(1, ...data.belts.map((b) => b.count)) : 1
  const maxSignup = data ? Math.max(1, ...data.signups_daily.map((d) => d.count)) : 1

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Resumen</h1>
          <p className="mt-1 text-sm text-white/40">
            Métricas generales. Los bots y usuarios de prueba están excluidos.
          </p>
        </div>
        <PeriodSelector days={days} onChange={setDays} />
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-white/30" />
        </div>
      )}

      {data && (
        <>
          {/* User-tier KPIs */}
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-white/30">
            Usuarios
          </h2>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5 md:gap-4">
            <KpiCard icon={Users}        label="Usuarios totales" value={fmt(data.totals.total_users)} />
            <KpiCard icon={Activity}     label="Activos (30d)"    value={fmt(data.totals.mau_30d)}                  accent="sky" />
            <KpiCard icon={Crown}        label="Pro"              value={fmt(data.totals.pro_users)}                accent="emerald" />
            <KpiCard icon={Sparkles}     label="Pruebas activas"  value={fmt(data.totals.trial_active)}             accent="amber" />
            <KpiCard icon={TrendingDown} label="Pruebas perdidas" value={fmt(data.totals.trial_expired_no_convert)} accent="rose" />
          </div>

          {/* Conversion metrics */}
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-2 md:gap-4">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <span className="text-[11px] uppercase tracking-widest text-white/40">Conversión Trial → Pro</span>
              <p className="mt-2 text-xl font-bold tabular-nums text-emerald-300 md:text-2xl">
                {conversionRate !== null ? `${conversionRate.toFixed(1)}%` : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-white/30">Histórico, sobre el total de pruebas iniciadas</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <span className="text-[11px] uppercase tracking-widest text-white/40">Tasa de abandono</span>
              <p className="mt-2 text-xl font-bold tabular-nums text-rose-300 md:text-2xl">
                {churnRate !== null ? `${churnRate.toFixed(1)}%` : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-white/30">Pruebas expiradas sin convertir</p>
            </div>
          </div>

          {/* Period activity */}
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-white/30">
            Actividad del periodo
          </h2>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-6 md:gap-4">
            <KpiCard icon={UserPlus}      label="Registros"   value={fmt(data.period_metrics.signups)}          accent="sky" />
            <KpiCard icon={CalendarPlus}  label="Sesiones"    value={fmt(data.period_metrics.sessions_created)} />
            <KpiCard icon={Share2}        label="Compartidas" value={fmt(data.period_metrics.sessions_shared)} />
            <KpiCard icon={Heart}         label="Likes"       value={fmt(data.period_metrics.likes)} />
            <KpiCard icon={MessageCircle} label="Comentarios" value={fmt(data.period_metrics.comments)} />
            <KpiCard icon={UserPlus}      label="Seguidos"    value={fmt(data.period_metrics.follows)} />
          </div>

          {/* Signups over time */}
          <div className="mb-6 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white/80">Registros en el tiempo</h2>
              <span className="text-xs text-white/30">Últimos {days} días</span>
            </div>
            {data.signups_daily.length === 0 ? (
              <p className="py-12 text-center text-sm text-white/30">Sin registros en este periodo.</p>
            ) : (
              <div className="flex h-32 items-end gap-1">
                {data.signups_daily.map((d) => (
                  <div key={d.day} className="group relative flex-1">
                    <div
                      className="rounded-t-sm bg-sky-500/30 transition-colors group-hover:bg-sky-400/60"
                      style={{ height: `${Math.max(2, (d.count / maxSignup) * 100)}%`, minHeight: '2px' }}
                    />
                    <div className="pointer-events-none absolute -top-12 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-white/[0.08] bg-[#0E1219] px-2 py-1 text-[10px] text-white/80 shadow-lg group-hover:block">
                      <div className="font-medium">{d.day}</div>
                      <div className="text-sky-300">{d.count} {d.count === 1 ? 'registro' : 'registros'}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Two-column distribution */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top countries */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02]">
              <div className="border-b border-white/[0.06] px-5 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white/80">
                  <Globe2 className="size-4 text-white/40" /> Países principales
                </h2>
              </div>
              {data.top_countries.length === 0 ? (
                <p className="py-12 text-center text-sm text-white/30">Sin datos de país aún.</p>
              ) : (
                <div className="divide-y divide-white/[0.04]">
                  {data.top_countries.map((c) => {
                    let label: string
                    try { label = REGION_NAMES.of(c.country) || c.country } catch { label = c.country }
                    return (
                      <div key={c.country} className="flex items-center justify-between px-5 py-2.5 text-sm">
                        <span className="text-white/80">{label}</span>
                        <span className="font-mono text-white/60 tabular-nums">{c.count}</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Belt distribution */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02]">
              <div className="border-b border-white/[0.06] px-5 py-3">
                <h2 className="text-sm font-semibold text-white/80">Distribución de cinturones</h2>
              </div>
              {data.belts.length === 0 ? (
                <p className="py-12 text-center text-sm text-white/30">Sin datos de cinturón aún.</p>
              ) : (
                <div className="space-y-2 p-5">
                  {data.belts.map((b) => {
                    const beltLabels: Record<string, string> = {
                      white: 'Blanco', blue: 'Azul', purple: 'Morado', brown: 'Marrón', black: 'Negro',
                    }
                    return (
                    <div key={b.belt}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-white/80">{beltLabels[b.belt] || b.belt}</span>
                        <span className="font-mono text-white/60 tabular-nums">{b.count}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/[0.04]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(b.count / maxBelts) * 100}%`,
                            backgroundColor: BELT_COLORS[b.belt] || '#666',
                          }}
                        />
                      </div>
                    </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
