import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  Plus, Loader2, AlertCircle, Trash2, Megaphone, X, Power, PowerOff,
  Eye, MousePointerClick, Users as UsersIcon,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'

interface Announcement {
  id: string
  title: string
  body: string
  icon: string | null
  color: 'info' | 'success' | 'warning' | 'danger'
  cta_label: string | null
  cta_url: string | null
  target_tier: 'all' | 'free' | 'pro' | 'trial'
  target_country: string | null
  target_user_id: string | null
  expires_at: string | null
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

interface Stats { ok: boolean; targeted: number; seen: number; clicked: number; ctr: number }

const COLOR_STYLES: Record<string, { dot: string; ring: string }> = {
  info:    { dot: 'bg-sky-400',     ring: 'ring-sky-400/30' },
  success: { dot: 'bg-emerald-400', ring: 'ring-emerald-400/30' },
  warning: { dot: 'bg-amber-400',   ring: 'ring-amber-400/30' },
  danger:  { dot: 'bg-rose-400',    ring: 'ring-rose-400/30' },
}

const TIER_LABELS: Record<string, string> = { all: 'Todos', free: 'Free', pro: 'Pro', trial: 'Trial' }

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: '2-digit' })
}

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [selected, setSelected] = useState<Announcement | null>(null)

  const load = () => {
    setLoading(true)
    apiFetch<Announcement[]>('/admin/announcements')
      .then(setAnnouncements)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  const toggle = async (a: Announcement) => {
    try {
      await apiFetch(`/admin/announcements/${a.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !a.is_active }),
      })
      toast.success(a.is_active ? 'Anuncio desactivado' : 'Anuncio activado')
      load()
    } catch (e: any) { toast.error(e.message || 'Error') }
  }

  const remove = async (a: Announcement) => {
    if (!confirm(`¿Eliminar "${a.title}"? También se borran los registros de quienes lo vieron.`)) return
    try {
      await apiFetch(`/admin/announcements/${a.id}`, { method: 'DELETE' })
      toast.success('Anuncio eliminado')
      load()
    } catch (e: any) { toast.error(e.message || 'Error') }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Anuncios</h1>
          <p className="mt-1 text-sm text-white/40">
            Aparecen como banner al abrir la app y quedan en la campana de notificaciones.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/[0.08] px-3 py-2 text-sm font-medium text-emerald-300 transition-colors hover:bg-emerald-500/[0.14]"
        >
          <Plus className="size-4" /> Nuevo anuncio
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4">
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-white/30" />
        </div>
      ) : announcements.length === 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] py-16 text-center">
          <Megaphone className="mx-auto mb-3 size-8 text-white/20" />
          <p className="text-sm text-white/40">Aún no hay anuncios creados.</p>
          <button
            onClick={() => setShowCreate(true)}
            className="mt-4 text-xs text-emerald-400 hover:underline"
          >
            Crear el primero
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => {
            const expired = a.expires_at && new Date(a.expires_at) <= new Date()
            const ineffective = !a.is_active || expired
            const color = COLOR_STYLES[a.color]
            return (
              <div
                key={a.id}
                className={`rounded-xl border bg-white/[0.02] p-4 transition-opacity ${
                  ineffective ? 'border-white/[0.04] opacity-60' : 'border-white/[0.08]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg ring-2 ${color.ring} bg-white/[0.04]`}>
                    {a.icon ? (
                      <span className="text-lg">{a.icon}</span>
                    ) : (
                      <span className={`size-2 rounded-full ${color.dot}`} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <button onClick={() => setSelected(a)} className="block text-left">
                      <h3 className="text-sm font-semibold text-white hover:text-emerald-300">{a.title}</h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-white/60">{a.body}</p>
                    </button>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-wider">
                      <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-white/60">
                        {TIER_LABELS[a.target_tier]}
                      </span>
                      {a.target_country && (
                        <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-white/60">{a.target_country}</span>
                      )}
                      {a.target_user_id && (
                        <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-white/60">A 1 usuario</span>
                      )}
                      {a.cta_url && (
                        <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                          CTA · {a.cta_label || 'Ver'}
                        </span>
                      )}
                      {expired && (
                        <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-rose-300">Expirado</span>
                      )}
                      {!a.is_active && !expired && (
                        <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-white/40">Inactivo</span>
                      )}
                      <span className="ml-auto text-white/30">{fmtDate(a.created_at)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => toggle(a)}
                      title={a.is_active ? 'Desactivar' : 'Activar'}
                      className="rounded-lg border border-white/[0.08] p-1.5 text-white/60 transition-colors hover:bg-white/[0.04]"
                    >
                      {a.is_active ? <PowerOff className="size-3.5" /> : <Power className="size-3.5" />}
                    </button>
                    <button
                      onClick={() => remove(a)}
                      title="Eliminar"
                      className="rounded-lg border border-red-400/20 p-1.5 text-red-400/80 transition-colors hover:bg-red-500/[0.08]"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showCreate && (
        <CreateAnnouncementModal onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); load() }} />
      )}
      {selected && (
        <DetailModal announcement={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  )
}

function CreateAnnouncementModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [icon, setIcon] = useState('')
  const [color, setColor] = useState<'info'|'success'|'warning'|'danger'>('info')
  const [ctaLabel, setCtaLabel] = useState('')
  const [ctaUrl, setCtaUrl] = useState('')
  const [tier, setTier] = useState<'all'|'free'|'pro'|'trial'>('all')
  const [country, setCountry] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await apiFetch('/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          icon: icon.trim() || null,
          color,
          cta_label: ctaLabel.trim() || null,
          cta_url: ctaUrl.trim() || null,
          target_tier: tier,
          target_country: country.trim() || null,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        }),
      })
      toast.success('Anuncio creado')
      onCreated()
    } catch (e: any) {
      toast.error(e.message || 'No se pudo crear')
    } finally { setSubmitting(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E1219] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
          <h2 className="text-sm font-semibold text-white">Nuevo anuncio</h2>
          <button type="button" onClick={onClose} className="text-white/40 hover:text-white">
            <X className="size-4" />
          </button>
        </div>
        <div className="space-y-3 overflow-y-auto p-5">
          <Field label="Título *" hint="1-120 caracteres">
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120}
              placeholder="¡Nuevo código de descuento!"
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none" />
          </Field>
          <Field label="Mensaje *" hint={`${body.length}/500`}>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={500} rows={3}
              placeholder="Usa BIENVENIDO en tu perfil para conseguir 30 días Pro gratis."
              className="w-full resize-none rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Emoji / icono" hint="opcional">
              <input type="text" value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4}
                placeholder="🎉"
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-center text-lg text-white focus:border-white/[0.16] focus:outline-none" />
            </Field>
            <Field label="Color">
              <div className="flex gap-2">
                {(['info', 'success', 'warning', 'danger'] as const).map((c) => (
                  <button key={c} type="button" onClick={() => setColor(c)}
                    className={`size-8 rounded-lg border transition-all ${
                      color === c ? 'border-white/40 ring-2 ring-white/20' : 'border-white/[0.08]'
                    }`}>
                    <span className={`block size-4 mx-auto rounded-full ${COLOR_STYLES[c].dot}`} />
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Texto del botón (CTA)" hint="opcional">
              <input type="text" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} maxLength={40}
                placeholder="Aplicar ahora"
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none" />
            </Field>
            <Field label="URL del CTA" hint="ruta interna o URL">
              <input type="text" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="/profile"
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none" />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Audiencia">
              <select value={tier} onChange={(e) => setTier(e.target.value as any)}
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none">
                <option value="all" className="bg-[#0E1219]">Todos los usuarios</option>
                <option value="free" className="bg-[#0E1219]">Solo Free (sin trial)</option>
                <option value="trial" className="bg-[#0E1219]">Solo en trial activo</option>
                <option value="pro" className="bg-[#0E1219]">Solo Pro</option>
              </select>
            </Field>
            <Field label="País" hint="código ISO ej. ES (vacío = todos)">
              <input type="text" value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} maxLength={2}
                placeholder="ES"
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none" />
            </Field>
          </div>

          <Field label="Caduca el" hint="vacío = nunca">
            <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none" />
          </Field>
        </div>

        <div className="flex justify-end gap-2 border-t border-white/[0.06] px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-white/60 hover:text-white">Cancelar</button>
          <button type="submit" disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/[0.12] px-3 py-1.5 text-sm font-medium text-emerald-300 transition-colors hover:bg-emerald-500/[0.18] disabled:opacity-50">
            {submitting && <Loader2 className="size-3 animate-spin" />}
            Publicar
          </button>
        </div>
      </form>
    </div>
  )
}

function DetailModal({ announcement, onClose }: { announcement: Announcement; onClose: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    apiFetch<Stats>(`/admin/announcements/${announcement.id}/stats`)
      .then(setStats)
      .catch(() => setStats(null))
  }, [announcement.id])

  const color = COLOR_STYLES[announcement.color]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E1219] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
          <h2 className="text-sm font-semibold text-white">Detalle</h2>
          <button onClick={onClose} className="text-white/40 hover:text-white">
            <X className="size-4" />
          </button>
        </div>
        <div className="p-5">
          {/* Preview */}
          <p className="mb-2 text-[10px] uppercase tracking-widest text-white/30">Vista previa</p>
          <div className={`mb-5 flex items-start gap-3 rounded-lg ring-2 ${color.ring} bg-white/[0.04] p-3`}>
            {announcement.icon && <span className="text-xl">{announcement.icon}</span>}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{announcement.title}</p>
              <p className="mt-0.5 text-xs text-white/70">{announcement.body}</p>
              {announcement.cta_label && (
                <p className="mt-2 inline-flex rounded-md bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300">
                  {announcement.cta_label} →
                </p>
              )}
            </div>
          </div>

          {/* Stats */}
          {stats?.ok ? (
            <div className="grid grid-cols-3 gap-2">
              <Stat icon={UsersIcon} label="Alcanzados" value={stats.targeted} />
              <Stat icon={Eye} label="Vistos" value={stats.seen} />
              <Stat icon={MousePointerClick} label={`CTR ${stats.ctr}%`} value={stats.clicked} accent="emerald" />
            </div>
          ) : (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="size-4 animate-spin text-white/30" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 flex items-center justify-between text-xs font-medium text-white/60">
        <span>{label}</span>
        {hint && <span className="text-[10px] text-white/30">{hint}</span>}
      </label>
      {children}
    </div>
  )
}

function Stat({ icon: Icon, label, value, accent }: { icon: any; label: string; value: number; accent?: 'emerald' }) {
  const cls = accent === 'emerald' ? 'text-emerald-300' : 'text-white'
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5 text-center">
      <Icon className="mx-auto mb-1 size-3.5 text-white/40" />
      <p className={`text-base font-bold tabular-nums ${cls}`}>{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-white/40">{label}</p>
    </div>
  )
}
