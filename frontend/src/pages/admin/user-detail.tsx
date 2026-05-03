import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft, Loader2, AlertCircle, Crown, Bot, Ban, Shield,
  Calendar, Activity, Heart, MessageCircle, UserPlus, DollarSign,
  Hash, Mail, MapPin, Globe2,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import type { UserAction } from './_types'

interface UserDetailResponse {
  profile: {
    id: string
    display_name: string | null
    username: string | null
    belt_rank: string | null
    belt_degrees: number | null
    country: string | null
    city: string | null
    bio: string | null
    is_admin: boolean
    is_bot: boolean
    is_public: boolean
    subscription_tier: string
    trial_ends_at: string | null
    subscription_expires_at: string | null
    stripe_customer_id: string | null
    stripe_subscription_id: string | null
    onboarding_completed: boolean
    weekly_goal: number | null
    created_at: string
    updated_at: string
  }
  auth: {
    email: string | null
    email_confirmed_at: string | null
    last_sign_in_at: string | null
    banned_until: string | null
    created_at: string | null
  }
  sessions: { total: number; shared: number; total_duration_min: number; last_at: string | null }
  social: { followers: number; following: number; likes_received: number; likes_given: number; comments_received: number; comments_made: number }
  ai_usage: { total_calls: number; total_tokens: number; total_cost_usd: number; last_at: string | null }
  reports: { against_user: number; made_by_user: number }
}

const BELT_COLORS: Record<string, string> = {
  white: '#F5F5F5', blue: '#1565C0', purple: '#7B1FA2', brown: '#5D4037', black: '#212121',
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function fmtCost(n: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(n)
}

let REGION_NAMES: Intl.DisplayNames | null = null
try { REGION_NAMES = new Intl.DisplayNames(['en'], { type: 'region' }) } catch { /* noop */ }

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [data, setData] = useState<UserDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionPending, setActionPending] = useState<UserAction | null>(null)

  const load = () => {
    if (!id) return
    setLoading(true)
    apiFetch<UserDetailResponse>(`/admin/users/${id}`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() /* eslint-disable-next-line */ }, [id])

  const runAction = async (action: UserAction, confirmMsg?: string) => {
    if (!id) return
    if (confirmMsg && !confirm(confirmMsg)) return
    setActionPending(action)
    try {
      await apiFetch(`/admin/users/${id}/actions`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      })
      toast.success(`Action '${action}' completed`)
      load()
    } catch (e: any) {
      toast.error(e.message || 'Action failed')
    } finally {
      setActionPending(null)
    }
  }

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="size-6 animate-spin text-white/30" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div>
        <Link to="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-white/50 hover:text-white">
          <ArrowLeft className="size-4" /> Back to users
        </Link>
        <div className="rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4">
          <p className="text-sm text-red-300">{error || 'User not found'}</p>
        </div>
      </div>
    )
  }

  const p = data.profile
  const a = data.auth
  const banned = a.banned_until && new Date(a.banned_until).getTime() > Date.now()
  const isPro =
    p.subscription_tier === 'pro' ||
    (p.subscription_expires_at && new Date(p.subscription_expires_at).getTime() > Date.now())
  let countryLabel: string | null = null
  if (p.country) {
    try { countryLabel = REGION_NAMES?.of(p.country) || p.country } catch { countryLabel = p.country }
  }

  return (
    <div>
      <Link to="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-white/50 hover:text-white">
        <ArrowLeft className="size-4" /> Back to users
      </Link>

      {/* Header card */}
      <div className="mb-6 rounded-xl border border-white/[0.06] bg-white/[0.02] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                {p.display_name || '(no name)'}
              </h1>
              {p.is_admin && <Crown className="size-5 text-amber-400" aria-label="admin" />}
              {p.is_bot && <Bot className="size-5 text-white/40" aria-label="bot" />}
              {banned && <Ban className="size-5 text-red-400" aria-label="banned" />}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/50">
              {p.username && <span>@{p.username}</span>}
              {a.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="size-3.5" />{a.email}
                </span>
              )}
              {p.belt_rank && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: BELT_COLORS[p.belt_rank] }} />
                  <span className="capitalize">{p.belt_rank}</span>
                  {p.belt_degrees ? <span className="text-white/30">{p.belt_degrees}°</span> : null}
                </span>
              )}
              {(p.city || countryLabel) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" />{[p.city, countryLabel].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
            {p.bio && <p className="mt-3 max-w-xl text-sm text-white/60">{p.bio}</p>}
          </div>

          {/* Actions */}
          <div className="flex flex-col items-end gap-2">
            <div className="text-right text-xs text-white/40">
              Joined {fmtDate(p.created_at)}<br />
              Last sign in {fmtDate(a.last_sign_in_at)}
            </div>
            {!p.is_admin && (
              <div className="flex flex-wrap justify-end gap-2">
                {isPro ? (
                  <ActionButton onClick={() => runAction('revoke_pro', 'Revoke admin-granted Pro?')} pending={actionPending === 'revoke_pro'} variant="muted">
                    Revoke Pro
                  </ActionButton>
                ) : (
                  <ActionButton onClick={() => runAction('grant_pro', 'Grant Pro to this user?')} pending={actionPending === 'grant_pro'} variant="emerald">
                    Grant Pro
                  </ActionButton>
                )}
                {p.is_bot ? (
                  <ActionButton onClick={() => runAction('unmark_bot')} pending={actionPending === 'unmark_bot'} variant="muted">
                    Unmark bot
                  </ActionButton>
                ) : (
                  <ActionButton onClick={() => runAction('mark_bot', 'Mark this user as a bot? They will be excluded from metrics.')} pending={actionPending === 'mark_bot'} variant="muted">
                    Mark as bot
                  </ActionButton>
                )}
                {banned ? (
                  <ActionButton onClick={() => runAction('unban')} pending={actionPending === 'unban'} variant="amber">
                    Unban
                  </ActionButton>
                ) : (
                  <ActionButton onClick={() => runAction('ban', 'BAN this user? They will be unable to sign in.')} pending={actionPending === 'ban'} variant="red">
                    Ban
                  </ActionButton>
                )}
              </div>
            )}
            {p.is_admin && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/[0.08] px-2.5 py-1 text-xs text-amber-300">
                <Shield className="size-3" />Admin — actions disabled
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stat sections */}
      <div className="grid gap-4 md:grid-cols-3">
        <Section title="Subscription">
          <Stat label="Tier" value={isPro ? 'PRO' : 'FREE'} accent={isPro ? 'emerald' : undefined} />
          {p.trial_ends_at && (
            <Stat label="Trial ends" value={fmtDate(p.trial_ends_at)} />
          )}
          {p.subscription_expires_at && (
            <Stat label="Pro until" value={fmtDate(p.subscription_expires_at)} />
          )}
          {p.stripe_customer_id && (
            <Stat label="Stripe customer" value={<code className="text-[11px]">{p.stripe_customer_id}</code>} />
          )}
          {p.stripe_subscription_id && (
            <Stat label="Stripe sub" value={<code className="text-[11px]">{p.stripe_subscription_id}</code>} />
          )}
        </Section>

        <Section title="Sessions">
          <Stat icon={Calendar} label="Total" value={data.sessions.total.toLocaleString()} />
          <Stat label="Shared in feed" value={data.sessions.shared.toLocaleString()} />
          <Stat label="Total duration" value={`${data.sessions.total_duration_min.toLocaleString()} min`} />
          <Stat label="Last session" value={fmtDate(data.sessions.last_at)} />
        </Section>

        <Section title="Social">
          <Stat icon={UserPlus} label="Followers" value={data.social.followers.toLocaleString()} />
          <Stat label="Following" value={data.social.following.toLocaleString()} />
          <Stat icon={Heart} label="Likes received" value={data.social.likes_received.toLocaleString()} />
          <Stat label="Likes given" value={data.social.likes_given.toLocaleString()} />
          <Stat icon={MessageCircle} label="Comments received" value={data.social.comments_received.toLocaleString()} />
          <Stat label="Comments made" value={data.social.comments_made.toLocaleString()} />
        </Section>

        <Section title="AI usage (all time)">
          <Stat icon={Activity} label="Calls" value={data.ai_usage.total_calls.toLocaleString()} />
          <Stat icon={Hash} label="Tokens" value={data.ai_usage.total_tokens.toLocaleString()} />
          <Stat icon={DollarSign} label="Cost" value={fmtCost(Number(data.ai_usage.total_cost_usd))} accent="emerald" />
          <Stat label="Last call" value={fmtDate(data.ai_usage.last_at)} />
        </Section>

        <Section title="Moderation">
          <Stat label="Reports against this user" value={data.reports.against_user.toLocaleString()} accent={data.reports.against_user > 0 ? 'rose' : undefined} />
          <Stat label="Reports filed by user" value={data.reports.made_by_user.toLocaleString()} />
        </Section>

        <Section title="Account">
          <Stat label="Profile public" value={p.is_public ? 'Yes' : 'No'} />
          <Stat label="Onboarding done" value={p.onboarding_completed ? 'Yes' : 'No'} />
          <Stat label="Email confirmed" value={a.email_confirmed_at ? fmtDate(a.email_confirmed_at) : 'No'} />
          {banned && <Stat label="Banned until" value={fmtDate(a.banned_until)} accent="rose" />}
          <Stat icon={Globe2} label="User ID" value={<code className="text-[11px]">{p.id}</code>} />
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02]">
      <div className="border-b border-white/[0.06] px-4 py-2.5">
        <h2 className="text-[11px] font-bold uppercase tracking-widest text-white/30">{title}</h2>
      </div>
      <div className="space-y-2 p-4">{children}</div>
    </div>
  )
}

function Stat({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon?: React.ComponentType<{ className?: string }>
  label: string
  value: React.ReactNode
  accent?: 'emerald' | 'rose'
}) {
  const valueClass =
    accent === 'emerald' ? 'text-emerald-300'
    : accent === 'rose' ? 'text-rose-300'
    : 'text-white/80'
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="flex items-center gap-1.5 text-white/40">
        {Icon && <Icon className="size-3.5" />}
        {label}
      </span>
      <span className={`text-right tabular-nums ${valueClass}`}>{value}</span>
    </div>
  )
}

function ActionButton({
  children,
  onClick,
  pending,
  variant,
}: {
  children: React.ReactNode
  onClick: () => void
  pending: boolean
  variant: 'emerald' | 'amber' | 'red' | 'muted'
}) {
  const base = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50'
  const cls =
    variant === 'emerald' ? 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-300 hover:bg-emerald-500/[0.14]'
    : variant === 'amber' ? 'border-amber-400/30 bg-amber-500/[0.08] text-amber-300 hover:bg-amber-500/[0.14]'
    : variant === 'red'   ? 'border-red-400/30 bg-red-500/[0.08] text-red-300 hover:bg-red-500/[0.14]'
    : 'border-white/[0.08] bg-white/[0.02] text-white/60 hover:bg-white/[0.06]'
  return (
    <button onClick={onClick} disabled={pending} className={`${base} ${cls}`}>
      {pending && <Loader2 className="size-3 animate-spin" />}
      {children}
    </button>
  )
}
