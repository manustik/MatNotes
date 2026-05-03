import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Plus, Loader2, AlertCircle, Trash2, Megaphone, X, Power, PowerOff,
  Eye, MousePointerClick, Users as UsersIcon, Pencil, Crown, Bot,
} from 'lucide-react'
import { Country } from 'country-state-city'
import countriesLib from 'i18n-iso-countries'
import esCountries from 'i18n-iso-countries/langs/es.json'
import { apiFetch } from '@/lib/api'
import { SearchableSelect, type SearchableSelectOption } from '@/components/searchable-select'

countriesLib.registerLocale(esCountries)

// Predefined CTA destinations the admin can pick instead of typing the path.
// Add a route here when a new in-app destination becomes interesting.
const CTA_PRESETS: SearchableSelectOption[] = [
  { value: '/home',                   label: 'Inicio',                 hint: '/home' },
  { value: '/discover',               label: 'Descubrir',              hint: '/discover' },
  { value: '/profile',                label: 'Mi perfil',              hint: '/profile' },
  { value: '/profile?tab=settings',   label: 'Mis ajustes',            hint: '/profile?tab=settings' },
  { value: '/notifications',          label: 'Notificaciones',         hint: '/notifications' },
  { value: '/upgrade',                label: 'Hacerse Pro',            hint: '/upgrade' },
  { value: '/ai/insights',            label: 'AI Insights',            hint: '/ai/insights' },
  { value: '/profile/competitions',   label: 'Competiciones',          hint: '/profile/competitions' },
  { value: '/profile/weight',         label: 'Peso',                   hint: '/profile/weight' },
  { value: '/profile/game-plan',      label: 'Plan de juego',          hint: '/profile/game-plan' },
  { value: '/session/new',            label: 'Nueva sesión',           hint: '/session/new' },
  { value: '/stats',                  label: 'Estadísticas',           hint: '/stats' },
  { value: '/tools',                  label: 'Herramientas',           hint: '/tools' },
  { value: '/tools/timer',            label: 'Timer',                  hint: '/tools/timer' },
]
const CUSTOM_URL_VALUE = '__custom__'
const CTA_OPTIONS: SearchableSelectOption[] = [
  ...CTA_PRESETS,
  { value: CUSTOM_URL_VALUE, label: 'URL personalizada…', hint: 'Escribir una URL externa o ruta nueva' },
]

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

interface Viewer {
  user_id: string
  dismissed_at: string
  clicked_cta: boolean
  user: {
    id: string
    display_name: string | null
    username: string | null
    avatar_url: string | null
    is_admin: boolean
    is_bot: boolean
  } | null
}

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

function fmtDateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' })
}

// Convert ISO string to datetime-local format (YYYY-MM-DDTHH:mm)
function isoToLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const tzOffset = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16)
}

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState<{ mode: 'create' } | { mode: 'edit'; ann: Announcement } | null>(null)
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
          onClick={() => setShowForm({ mode: 'create' })}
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
            onClick={() => setShowForm({ mode: 'create' })}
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
                      onClick={() => setShowForm({ mode: 'edit', ann: a })}
                      title="Editar"
                      className="rounded-lg border border-white/[0.08] p-1.5 text-white/60 transition-colors hover:bg-white/[0.04]"
                    >
                      <Pencil className="size-3.5" />
                    </button>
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

      {showForm && (
        <AnnouncementFormModal
          mode={showForm.mode}
          initial={showForm.mode === 'edit' ? showForm.ann : undefined}
          onClose={() => setShowForm(null)}
          onSaved={() => { setShowForm(null); load() }}
        />
      )}
      {selected && (
        <DetailModal announcement={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  )
}

interface AnnouncementFormModalProps {
  mode: 'create' | 'edit'
  initial?: Announcement
  onClose: () => void
  onSaved: () => void
}

function AnnouncementFormModal({ mode, initial, onClose, onSaved }: AnnouncementFormModalProps) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [body, setBody] = useState(initial?.body ?? '')
  const [icon, setIcon] = useState(initial?.icon ?? '')
  const [color, setColor] = useState<'info'|'success'|'warning'|'danger'>(initial?.color ?? 'info')
  const [ctaLabel, setCtaLabel] = useState(initial?.cta_label ?? '')
  const [ctaUrl, setCtaUrl] = useState(initial?.cta_url ?? '')
  const [tier, setTier] = useState<'all'|'free'|'pro'|'trial'>(initial?.target_tier ?? 'all')
  const [country, setCountry] = useState(initial?.target_country ?? '')
  const [expiresAt, setExpiresAt] = useState(isoToLocalInput(initial?.expires_at ?? null))
  const [submitting, setSubmitting] = useState(false)

  const isEdit = mode === 'edit'

  // CTA select state — track which option is picked. If the saved URL doesn't
  // match any preset, fall back to "custom" mode and show the input.
  const initialCtaIsPreset = !!initial?.cta_url && CTA_PRESETS.some((p) => p.value === initial.cta_url)
  const [ctaMode, setCtaMode] = useState<string>(
    initial?.cta_url ? (initialCtaIsPreset ? initial.cta_url : CUSTOM_URL_VALUE) : '',
  )

  // Country options — built once with localised names
  const countryOptions = useMemo<SearchableSelectOption[]>(() => {
    const all = Country.getAllCountries()
    return all.map((c) => ({
      value: c.isoCode,
      label: countriesLib.getName(c.isoCode, 'es') ?? c.name,
      hint: c.isoCode,
    }))
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const payload = {
        title: title.trim(),
        body: body.trim(),
        icon: icon.trim() || null,
        color,
        cta_label: ctaLabel.trim() || null,
        cta_url: ctaUrl.trim() || null,
        target_tier: tier,
        target_country: country.trim() || null,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      }
      if (isEdit && initial) {
        await apiFetch(`/admin/announcements/${initial.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        toast.success('Anuncio actualizado')
      } else {
        await apiFetch('/admin/announcements', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        toast.success('Anuncio creado')
      }
      onSaved()
    } catch (e: any) {
      toast.error(e.message || 'No se pudo guardar')
    } finally { setSubmitting(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E1219] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
          <h2 className="text-sm font-semibold text-white">{isEdit ? 'Editar anuncio' : 'Nuevo anuncio'}</h2>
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

          <Field label="Texto del botón (CTA)" hint="opcional">
            <input type="text" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} maxLength={40}
              placeholder="Aplicar ahora"
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none" />
          </Field>

          <Field label="Destino del CTA" hint="elige una pantalla o escribe una URL">
            <SearchableSelect
              value={ctaMode || null}
              options={CTA_OPTIONS}
              onChange={(v) => {
                setCtaMode(v ?? '')
                if (!v) {
                  setCtaUrl('')
                } else if (v === CUSTOM_URL_VALUE) {
                  // keep current ctaUrl so the input shows it
                } else {
                  setCtaUrl(v)
                }
              }}
              placeholder="Selecciona destino"
              searchPlaceholder="Buscar destino…"
              emptyMessage="No se encontraron destinos"
            />
            {ctaMode === CUSTOM_URL_VALUE && (
              <input
                type="text"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://… o /ruta-personalizada"
                className="mt-2 w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
              />
            )}
          </Field>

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
            <Field label="País" hint="vacío = todos">
              <SearchableSelect
                value={country || null}
                options={countryOptions}
                onChange={(v) => setCountry(v ?? '')}
                placeholder="Todos los países"
                searchPlaceholder="Buscar país…"
                emptyMessage="No se encontraron países"
              />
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
            {isEdit ? 'Guardar cambios' : 'Publicar'}
          </button>
        </div>
      </form>
    </div>
  )
}

function DetailModal({ announcement, onClose }: { announcement: Announcement; onClose: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [viewers, setViewers] = useState<Viewer[]>([])
  const [loadingViewers, setLoadingViewers] = useState(true)

  useEffect(() => {
    apiFetch<Stats>(`/admin/announcements/${announcement.id}/stats`)
      .then(setStats)
      .catch(() => setStats(null))
    apiFetch<Viewer[]>(`/admin/announcements/${announcement.id}/viewers`)
      .then(setViewers)
      .catch(() => setViewers([]))
      .finally(() => setLoadingViewers(false))
  }, [announcement.id])

  const color = COLOR_STYLES[announcement.color]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E1219] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
          <h2 className="text-sm font-semibold text-white">Detalle</h2>
          <button onClick={onClose} className="text-white/40 hover:text-white">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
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
            <div className="mb-5 grid grid-cols-3 gap-2">
              <Stat icon={UsersIcon} label="Alcanzados" value={stats.targeted} />
              <Stat icon={Eye} label="Vistos" value={stats.seen} />
              <Stat icon={MousePointerClick} label={`CTR ${stats.ctr}%`} value={stats.clicked} accent="emerald" />
            </div>
          ) : (
            <div className="mb-5 flex items-center justify-center py-4">
              <Loader2 className="size-4 animate-spin text-white/30" />
            </div>
          )}

          {/* Viewers list */}
          <div>
            <p className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-widest text-white/30">
              <span>Quién lo ha visto</span>
              <span className="text-white/40">{viewers.length}</span>
            </p>
            {loadingViewers ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="size-4 animate-spin text-white/30" />
              </div>
            ) : viewers.length === 0 ? (
              <p className="rounded-lg border border-white/[0.06] bg-white/[0.02] py-6 text-center text-xs text-white/30">
                Aún nadie ha visto este anuncio.
              </p>
            ) : (
              <div className="overflow-hidden rounded-lg border border-white/[0.06]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.04] bg-white/[0.02] text-left text-[10px] uppercase tracking-widest text-white/30">
                      <th className="px-3 py-2 font-medium">Usuario</th>
                      <th className="px-2 py-2 font-medium">Visto</th>
                      <th className="px-3 py-2 text-right font-medium">CTA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewers.map((v) => (
                      <tr key={v.user_id} className="border-b border-white/[0.04] last:border-0">
                        <td className="px-3 py-2">
                          {v.user ? (
                            <Link to={`/admin/users/${v.user.id}`} className="flex items-center gap-2 hover:text-emerald-300">
                              <span className="font-medium text-white/90">{v.user.display_name || '(sin nombre)'}</span>
                              {v.user.is_admin && <Crown className="size-3 text-amber-400" />}
                              {v.user.is_bot && <Bot className="size-3 text-white/30" />}
                              {v.user.username && <span className="text-xs text-white/40">@{v.user.username}</span>}
                            </Link>
                          ) : (
                            <span className="text-white/40">{v.user_id.slice(0, 8)}…</span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-xs text-white/60">{fmtDateTime(v.dismissed_at)}</td>
                        <td className="px-3 py-2 text-right">
                          {v.clicked_cta ? (
                            <span className="inline-flex items-center rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                              Clic
                            </span>
                          ) : (
                            <span className="text-[10px] text-white/30">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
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
