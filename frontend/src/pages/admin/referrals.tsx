import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Loader2, AlertCircle, Users, Crown, Clock, Gift,
  Settings as SettingsIcon, Save,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { KpiCard } from './_components/kpi-card'

interface ReferralSettings {
  trigger: 'on_signup' | 'on_pro_upgrade'
  referrer_reward_days: number
  referee_reward_days: number
  updated_at?: string
  updated_by?: string | null
}

interface ReferralStats {
  total_referrals: number
  rewarded_referrals: number
  pending_referrals: number
  total_days_granted: number
  top_referrers: {
    id: string
    display_name: string | null
    username: string | null
    referrals_count: number
    rewarded_count: number
  }[]
}

interface ReferralRow {
  id: string
  referrer_id: string
  referee_id: string
  referral_code_used: string
  status: 'pending' | 'rewarded'
  referrer_reward_days: number | null
  referee_reward_days: number | null
  created_at: string
  rewarded_at: string | null
  referrer: { id: string; display_name: string | null; username: string | null } | null
  referee:  { id: string; display_name: string | null; username: string | null } | null
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: '2-digit' })
}

export default function AdminReferralsPage() {
  const [settings, setSettings] = useState<ReferralSettings | null>(null)
  const [stats, setStats] = useState<ReferralStats | null>(null)
  const [referrals, setReferrals] = useState<ReferralRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    setLoading(true)
    Promise.all([
      apiFetch<ReferralSettings>('/admin/referral-settings'),
      apiFetch<ReferralStats>('/admin/referrals/stats'),
      apiFetch<ReferralRow[]>('/admin/referrals?limit=50'),
    ])
      .then(([s, st, r]) => { setSettings(s); setStats(st); setReferrals(r) })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Referidos</h1>
        <p className="mt-1 text-sm text-white/40">
          Programa de invitaciones. Cada usuario tiene un código personal y gana días Pro cuando otros lo usan.
        </p>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {loading && !settings ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-white/30" />
        </div>
      ) : settings && stats ? (
        <>
          <SettingsCard settings={settings} onSaved={load} />

          {/* KPIs */}
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-white/30">Métricas</h2>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            <KpiCard icon={Users}  label="Total referidos"  value={stats.total_referrals.toLocaleString('es-ES')} />
            <KpiCard icon={Crown}  label="Recompensados"     value={stats.rewarded_referrals.toLocaleString('es-ES')} accent="emerald" />
            <KpiCard icon={Clock}  label="Pendientes"        value={stats.pending_referrals.toLocaleString('es-ES')}  accent="amber" />
            <KpiCard icon={Gift}   label="Días otorgados"    value={stats.total_days_granted.toLocaleString('es-ES')} />
          </div>

          {/* Two columns: top referrers + recent referrals */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Top referrers */}
            <div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02]">
                <div className="border-b border-white/[0.06] px-5 py-3">
                  <h2 className="text-sm font-semibold text-white/80">Top referidores</h2>
                </div>
                {stats.top_referrers.length === 0 ? (
                  <p className="py-12 text-center text-sm text-white/30">Aún no hay referidores.</p>
                ) : (
                  <div className="divide-y divide-white/[0.04]">
                    {stats.top_referrers.map((r, i) => (
                      <Link
                        key={r.id}
                        to={`/admin/users/${r.id}`}
                        className="flex items-center justify-between px-5 py-3 text-sm transition-colors hover:bg-white/[0.02]"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-white/30 tabular-nums w-4 text-right">{i + 1}</span>
                          <div>
                            <div className="text-white/90">{r.display_name || '(sin nombre)'}</div>
                            {r.username && <div className="text-xs text-white/40">@{r.username}</div>}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-sm text-emerald-300/90 tabular-nums">{r.referrals_count}</div>
                          {r.rewarded_count !== r.referrals_count && (
                            <div className="text-[10px] text-amber-300/80">{r.rewarded_count} pagados</div>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent referrals */}
            <div className="lg:col-span-2">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02]">
                <div className="border-b border-white/[0.06] px-5 py-3">
                  <h2 className="text-sm font-semibold text-white/80">Referidos recientes</h2>
                </div>
                {referrals.length === 0 ? (
                  <p className="py-12 text-center text-sm text-white/30">Sin referidos aún.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/[0.04] text-left text-[10px] uppercase tracking-widest text-white/30">
                          <th className="px-5 py-2 font-medium">Referidor</th>
                          <th className="px-2 py-2 font-medium">→</th>
                          <th className="px-2 py-2 font-medium">Invitado</th>
                          <th className="px-2 py-2 font-medium">Estado</th>
                          <th className="px-2 py-2 font-medium">Días</th>
                          <th className="px-5 py-2 font-medium">Fecha</th>
                        </tr>
                      </thead>
                      <tbody>
                        {referrals.map((r) => (
                          <tr key={r.id} className="border-b border-white/[0.03] last:border-0">
                            <td className="px-5 py-2.5">
                              {r.referrer ? (
                                <Link to={`/admin/users/${r.referrer.id}`} className="text-white/90 hover:text-white">
                                  {r.referrer.display_name || '(sin nombre)'}
                                </Link>
                              ) : '—'}
                            </td>
                            <td className="px-2 py-2.5 text-white/30">→</td>
                            <td className="px-2 py-2.5">
                              {r.referee ? (
                                <Link to={`/admin/users/${r.referee.id}`} className="text-white/90 hover:text-white">
                                  {r.referee.display_name || '(sin nombre)'}
                                </Link>
                              ) : '—'}
                            </td>
                            <td className="px-2 py-2.5">
                              {r.status === 'rewarded' ? (
                                <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase text-emerald-300">
                                  Pagado
                                </span>
                              ) : (
                                <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase text-amber-300">
                                  Pendiente
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2.5 tabular-nums text-white/60">
                              {r.referrer_reward_days != null ? `${r.referrer_reward_days}d/${r.referee_reward_days}d` : '—'}
                            </td>
                            <td className="px-5 py-2.5 text-white/50">{fmtDate(r.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

function SettingsCard({ settings, onSaved }: { settings: ReferralSettings; onSaved: () => void }) {
  const [trigger, setTrigger] = useState(settings.trigger)
  const [referrerDays, setReferrerDays] = useState(settings.referrer_reward_days)
  const [refereeDays, setRefereeDays]   = useState(settings.referee_reward_days)
  const [saving, setSaving] = useState(false)

  const dirty =
    trigger !== settings.trigger
    || referrerDays !== settings.referrer_reward_days
    || refereeDays  !== settings.referee_reward_days

  const handleSave = async () => {
    setSaving(true)
    try {
      await apiFetch('/admin/referral-settings', {
        method: 'PATCH',
        body: JSON.stringify({
          trigger,
          referrer_reward_days: referrerDays,
          referee_reward_days:  refereeDays,
        }),
      })
      toast.success('Configuración guardada')
      onSaved()
    } catch (e: any) {
      toast.error(e.message || 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
      <div className="mb-4 flex items-center gap-2">
        <SettingsIcon className="size-4 text-white/40" />
        <h2 className="text-sm font-semibold text-white/80">Configuración</h2>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-white/60">¿Cuándo se otorga la recompensa?</label>
          <select
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as ReferralSettings['trigger'])}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
          >
            <option value="on_signup" className="bg-[#0E1219]">Al registrarse el invitado</option>
            <option value="on_pro_upgrade" className="bg-[#0E1219]">Cuando el invitado se hace Pro</option>
          </select>
          <p className="mt-1 text-[10px] text-white/30">
            {trigger === 'on_signup'
              ? 'Más viral pero menos calidad de referidos.'
              : 'Solo recompensa cuando convierten a Pro.'}
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-white/60">Días Pro para el referidor</label>
          <input
            type="number"
            min={0}
            max={3650}
            value={referrerDays}
            onChange={(e) => setReferrerDays(parseInt(e.target.value, 10))}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
          />
          <p className="mt-1 text-[10px] text-white/30">Recompensa para quien invita.</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-white/60">Días Pro para el invitado</label>
          <input
            type="number"
            min={0}
            max={3650}
            value={refereeDays}
            onChange={(e) => setRefereeDays(parseInt(e.target.value, 10))}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
          />
          <p className="mt-1 text-[10px] text-white/30">Recompensa para quien usa el código.</p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="text-[10px] text-white/30">
          {settings.updated_at && `Última edición: ${new Date(settings.updated_at).toLocaleString('es-ES')}`}
        </span>
        <button
          onClick={handleSave}
          disabled={!dirty || saving}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/[0.08] px-3 py-1.5 text-sm font-medium text-emerald-300 transition-colors hover:bg-emerald-500/[0.14] disabled:opacity-30"
        >
          {saving ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
          Guardar
        </button>
      </div>
    </div>
  )
}
