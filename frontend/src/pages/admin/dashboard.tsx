import { useEffect, useState } from 'react'
import { Activity, DollarSign, Users, Hash, Loader2, AlertCircle } from 'lucide-react'
import { apiFetch } from '@/lib/api'

interface ByUserRow {
  user_id: string
  display_name: string | null
  username: string | null
  subscription_tier: string
  total_calls: number
  total_input: number
  total_output: number
  total_tokens: number
  total_cost_usd: number
  last_call_at: string
}

interface ByFeatureRow {
  feature: string
  total_calls: number
  total_tokens: number
  total_cost_usd: number
  avg_tokens: number
  success_rate: number
}

interface DailyRow {
  day: string
  total_calls: number
  total_tokens: number
  total_cost_usd: number
}

interface AiUsageResponse {
  period: { from: string; to: string }
  totals: {
    total_calls: number
    total_tokens: number
    total_cost_usd: number
    unique_users: number
  }
  by_user: ByUserRow[]
  by_feature: ByFeatureRow[]
  daily: DailyRow[]
}

const PERIODS = [
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
]

const FEATURE_LABELS: Record<string, string> = {
  insights: 'Insights',
  weekly_summary: 'Weekly Summary',
  post_session_tip: 'Post-session Tip',
  daily_suggestion: 'Daily Suggestion',
  sparring_analysis: 'Sparring Analysis',
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n)
}

function formatCost(n: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(n)
}

function formatRelative(iso: string | null): string {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export default function AdminDashboardPage() {
  const [days, setDays] = useState<number>(30)
  const [data, setData] = useState<AiUsageResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    apiFetch<AiUsageResponse>(`/admin/ai-usage?days=${days}`)
      .then((res) => setData(res))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [days])

  const maxDaily = data ? Math.max(1, ...data.daily.map((d) => Number(d.total_cost_usd))) : 1

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">AI Usage</h1>
          <p className="mt-1 text-sm text-white/40">
            Token consumption and cost per user across all AI features.
          </p>
        </div>
        <div className="flex rounded-lg border border-white/[0.08] bg-white/[0.02] p-1">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setDays(p.value)}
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
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
          <div>
            <p className="text-sm font-medium text-red-300">Could not load AI usage</p>
            <p className="mt-1 text-xs text-red-400/70">{error}</p>
          </div>
        </div>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-white/30" />
        </div>
      )}

      {data && (
        <>
          {/* KPI cards */}
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            <KpiCard
              icon={DollarSign}
              label="Total cost"
              value={formatCost(Number(data.totals.total_cost_usd))}
              accent="emerald"
            />
            <KpiCard
              icon={Activity}
              label="Total calls"
              value={formatNumber(Number(data.totals.total_calls))}
            />
            <KpiCard
              icon={Hash}
              label="Total tokens"
              value={formatNumber(Number(data.totals.total_tokens))}
            />
            <KpiCard
              icon={Users}
              label="Active users"
              value={formatNumber(Number(data.totals.unique_users))}
            />
          </div>

          {/* Daily chart */}
          <div className="mb-6 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white/80">
                Daily cost (USD)
              </h2>
              <span className="text-xs text-white/30">
                Last {days} days
              </span>
            </div>
            {data.daily.length === 0 ? (
              <p className="py-12 text-center text-sm text-white/30">
                No AI calls recorded in this period yet.
              </p>
            ) : (
              <div className="flex h-40 items-end gap-1">
                {data.daily.map((d) => {
                  const cost = Number(d.total_cost_usd)
                  const height = (cost / maxDaily) * 100
                  return (
                    <div key={d.day} className="group relative flex-1">
                      <div
                        className="rounded-t-sm bg-emerald-500/30 transition-colors group-hover:bg-emerald-400/60"
                        style={{ height: `${Math.max(2, height)}%`, minHeight: '2px' }}
                      />
                      <div className="pointer-events-none absolute -top-12 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-white/[0.08] bg-[#0E1219] px-2 py-1 text-[10px] text-white/80 shadow-lg group-hover:block">
                        <div className="font-medium">{d.day}</div>
                        <div className="text-emerald-400">{formatCost(cost)}</div>
                        <div className="text-white/40">{d.total_calls} calls</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Two-column tables on desktop, stacked on mobile */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Top users — wider column */}
            <div className="lg:col-span-2">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02]">
                <div className="border-b border-white/[0.06] px-5 py-3">
                  <h2 className="text-sm font-semibold text-white/80">
                    Top users by cost
                  </h2>
                </div>
                {data.by_user.length === 0 ? (
                  <p className="py-12 text-center text-sm text-white/30">No user activity yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/[0.04] text-left text-[10px] uppercase tracking-widest text-white/30">
                          <th className="px-5 py-2 font-medium">#</th>
                          <th className="px-2 py-2 font-medium">User</th>
                          <th className="px-2 py-2 font-medium">Tier</th>
                          <th className="px-2 py-2 text-right font-medium">Calls</th>
                          <th className="px-2 py-2 text-right font-medium">Tokens</th>
                          <th className="px-5 py-2 text-right font-medium">Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.by_user.slice(0, 20).map((u, i) => (
                          <tr key={u.user_id} className="border-b border-white/[0.03] last:border-0">
                            <td className="px-5 py-3 text-white/30">{i + 1}</td>
                            <td className="px-2 py-3">
                              <div className="font-medium text-white/90">
                                {u.display_name || '(no name)'}
                              </div>
                              {u.username && (
                                <div className="text-xs text-white/40">@{u.username}</div>
                              )}
                            </td>
                            <td className="px-2 py-3">
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                                  u.subscription_tier === 'pro'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-white/[0.06] text-white/40'
                                }`}
                              >
                                {u.subscription_tier}
                              </span>
                            </td>
                            <td className="px-2 py-3 text-right tabular-nums text-white/70">
                              {formatNumber(Number(u.total_calls))}
                            </td>
                            <td className="px-2 py-3 text-right tabular-nums text-white/70">
                              {formatNumber(Number(u.total_tokens))}
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-emerald-300/90">
                              {formatCost(Number(u.total_cost_usd))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Per feature */}
            <div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02]">
                <div className="border-b border-white/[0.06] px-5 py-3">
                  <h2 className="text-sm font-semibold text-white/80">By feature</h2>
                </div>
                {data.by_feature.length === 0 ? (
                  <p className="py-12 text-center text-sm text-white/30">No data yet.</p>
                ) : (
                  <div className="divide-y divide-white/[0.04]">
                    {data.by_feature.map((f) => (
                      <div key={f.feature} className="px-5 py-3">
                        <div className="flex items-baseline justify-between">
                          <span className="text-sm font-medium text-white/90">
                            {FEATURE_LABELS[f.feature] || f.feature}
                          </span>
                          <span className="font-mono text-sm text-emerald-300/90">
                            {formatCost(Number(f.total_cost_usd))}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs text-white/40">
                          <span>{formatNumber(Number(f.total_calls))} calls</span>
                          <span>{Number(f.success_rate).toFixed(0)}% success</span>
                        </div>
                        <div className="mt-1 text-xs text-white/30">
                          avg {formatNumber(Math.round(Number(f.avg_tokens)))} tokens/call
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Last call timestamps for each top user — small footer info */}
          {data.by_user.length > 0 && (
            <p className="mt-4 text-right text-[10px] text-white/20">
              Last activity:{' '}
              {data.by_user[0].last_call_at
                ? formatRelative(data.by_user[0].last_call_at)
                : '—'}
            </p>
          )}
        </>
      )}
    </div>
  )
}

function KpiCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Activity
  label: string
  value: string
  accent?: 'emerald'
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-widest text-white/40">
          {label}
        </span>
        <Icon
          className={`size-4 ${
            accent === 'emerald' ? 'text-emerald-400' : 'text-white/30'
          }`}
        />
      </div>
      <p
        className={`mt-2 text-xl font-bold tabular-nums md:text-2xl ${
          accent === 'emerald' ? 'text-emerald-300' : 'text-white'
        }`}
      >
        {value}
      </p>
    </div>
  )
}
