import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  Plus, Loader2, AlertCircle, Trash2, Ticket, X, Copy, Check,
  ChevronLeft, ChevronRight, Power, PowerOff,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'

interface DiscountCode {
  id: string
  code: string
  description: string | null
  granted_pro_days: number
  max_uses: number | null
  used_count: number
  expires_at: string | null
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

interface Redemption {
  id: string
  user_id: string
  pro_days_granted: number
  previous_expires_at: string | null
  new_expires_at: string
  redeemed_at: string
  user: { id: string; display_name: string | null; username: string | null } | null
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function fmtDateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function AdminCodesPage() {
  const [codes, setCodes] = useState<DiscountCode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [selectedCode, setSelectedCode] = useState<DiscountCode | null>(null)

  const load = () => {
    setLoading(true)
    apiFetch<DiscountCode[]>('/admin/discount-codes')
      .then(setCodes)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleToggle = async (code: DiscountCode) => {
    try {
      await apiFetch(`/admin/discount-codes/${code.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !code.is_active }),
      })
      toast.success(code.is_active ? 'Código desactivado' : 'Código activado')
      load()
    } catch (e: any) {
      toast.error(e.message || 'No se pudo actualizar el código')
    }
  }

  const handleDelete = async (code: DiscountCode) => {
    if (!confirm(`¿Eliminar el código ${code.code}? Los canjeos previos se mantienen pero el código deja de existir.`)) return
    try {
      await apiFetch(`/admin/discount-codes/${code.id}`, { method: 'DELETE' })
      toast.success('Código eliminado')
      load()
    } catch (e: any) {
      toast.error(e.message || 'No se pudo eliminar el código')
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Códigos de descuento</h1>
          <p className="mt-1 text-sm text-white/40">
            Cada código otorga N días Pro al usuario que lo canjee.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/[0.08] px-3 py-2 text-sm font-medium text-emerald-300 transition-colors hover:bg-emerald-500/[0.14]"
        >
          <Plus className="size-4" /> Nuevo código
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-white/30" />
        </div>
      ) : codes.length === 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] py-16 text-center">
          <Ticket className="mx-auto mb-3 size-8 text-white/20" />
          <p className="text-sm text-white/40">Aún no hay códigos creados.</p>
          <button
            onClick={() => setShowCreate(true)}
            className="mt-4 text-xs text-emerald-400 hover:underline"
          >
            Crear el primero
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.02]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.04] text-left text-[10px] uppercase tracking-widest text-white/30">
                  <th className="px-4 py-2.5 font-medium">Código</th>
                  <th className="px-2 py-2.5 font-medium">Descripción</th>
                  <th className="px-2 py-2.5 text-right font-medium">Días Pro</th>
                  <th className="px-2 py-2.5 text-right font-medium">Usos</th>
                  <th className="px-2 py-2.5 font-medium">Expira</th>
                  <th className="px-2 py-2.5 font-medium">Creado</th>
                  <th className="px-2 py-2.5 font-medium">Estado</th>
                  <th className="px-4 py-2.5 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((c) => {
                  const expired = c.expires_at && new Date(c.expires_at) <= new Date()
                  const exhausted = c.max_uses != null && c.used_count >= c.max_uses
                  const ineffective = !c.is_active || expired || exhausted
                  return (
                    <tr key={c.id} className="border-b border-white/[0.03] last:border-0 transition-colors hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setSelectedCode(c)}
                          className="font-mono font-semibold text-white hover:text-emerald-300"
                        >
                          {c.code}
                        </button>
                      </td>
                      <td className="px-2 py-3 text-white/60">{c.description || '—'}</td>
                      <td className="px-2 py-3 text-right tabular-nums text-white/80">{c.granted_pro_days}d</td>
                      <td className="px-2 py-3 text-right tabular-nums">
                        <span className={exhausted ? 'text-rose-300' : 'text-white/60'}>
                          {c.used_count}{c.max_uses != null ? ` / ${c.max_uses}` : ' / ∞'}
                        </span>
                      </td>
                      <td className="px-2 py-3">
                        {c.expires_at ? (
                          <span className={expired ? 'text-rose-300' : 'text-white/60'}>{fmtDate(c.expires_at)}</span>
                        ) : <span className="text-white/30">Sin expiración</span>}
                      </td>
                      <td className="px-2 py-3 text-white/50">{fmtDate(c.created_at)}</td>
                      <td className="px-2 py-3">
                        {ineffective ? (
                          <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white/40">
                            {expired ? 'Expirado' : exhausted ? 'Agotado' : 'Inactivo'}
                          </span>
                        ) : (
                          <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                            Activo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <CopyButton text={c.code} />
                          <button
                            onClick={() => handleToggle(c)}
                            title={c.is_active ? 'Desactivar' : 'Activar'}
                            className="rounded-lg border border-white/[0.08] p-1.5 text-white/60 transition-colors hover:bg-white/[0.04]"
                          >
                            {c.is_active ? <PowerOff className="size-3.5" /> : <Power className="size-3.5" />}
                          </button>
                          <button
                            onClick={() => handleDelete(c)}
                            title="Eliminar"
                            className="rounded-lg border border-red-400/20 p-1.5 text-red-400/80 transition-colors hover:bg-red-500/[0.08]"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCreate && (
        <CreateCodeModal
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); load() }}
        />
      )}

      {selectedCode && (
        <CodeDetailModal
          code={selectedCode}
          onClose={() => setSelectedCode(null)}
        />
      )}
    </div>
  )
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
      title="Copiar"
      className="rounded-lg border border-white/[0.08] p-1.5 text-white/60 transition-colors hover:bg-white/[0.04]"
    >
      {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
    </button>
  )
}

function CreateCodeModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [days, setDays] = useState(30)
  const [maxUses, setMaxUses] = useState<string>('')
  const [expiresAt, setExpiresAt] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await apiFetch('/admin/discount-codes', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          description: description.trim() || undefined,
          granted_pro_days: days,
          max_uses: maxUses ? parseInt(maxUses, 10) : null,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        }),
      })
      toast.success('Código creado')
      onCreated()
    } catch (e: any) {
      toast.error(e.message || 'No se pudo crear el código')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-white/[0.08] bg-[#0E1219] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
          <h2 className="text-sm font-semibold text-white">Nuevo código de descuento</h2>
          <button type="button" onClick={onClose} className="text-white/40 hover:text-white">
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <Field label="Código" hint="Letras, números, guion y guion bajo. 3-32 caracteres.">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
              placeholder="EARLYBIRD-2026"
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 font-mono text-sm text-white focus:border-white/[0.16] focus:outline-none"
            />
          </Field>

          <Field label="Descripción (opcional)" hint="Solo visible para el admin.">
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Campaña amigos cercanos"
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
            />
          </Field>

          <Field label="Días Pro otorgados" hint="Por referencia: 7 = una semana, 30 = un mes, 365 = un año.">
            <input
              type="number"
              min={1}
              max={3650}
              value={days}
              onChange={(e) => setDays(parseInt(e.target.value, 10))}
              required
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Máx. usos" hint="Vacío = ilimitado">
              <input
                type="number"
                min={1}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="∞"
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
              />
            </Field>

            <Field label="Expira" hint="Vacío = nunca">
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white focus:border-white/[0.16] focus:outline-none"
              />
            </Field>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-white/[0.06] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm text-white/60 hover:text-white"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/[0.12] px-3 py-1.5 text-sm font-medium text-emerald-300 transition-colors hover:bg-emerald-500/[0.18] disabled:opacity-50"
          >
            {submitting && <Loader2 className="size-3 animate-spin" />}
            Crear código
          </button>
        </div>
      </form>
    </div>
  )
}

function CodeDetailModal({ code, onClose }: { code: DiscountCode; onClose: () => void }) {
  const [redemptions, setRedemptions] = useState<Redemption[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const PAGE_SIZE = 10

  useEffect(() => {
    apiFetch<Redemption[]>(`/admin/discount-codes/${code.id}/redemptions`)
      .then(setRedemptions)
      .catch(() => setRedemptions([]))
      .finally(() => setLoading(false))
  }, [code.id])

  const totalPages = Math.max(1, Math.ceil(redemptions.length / PAGE_SIZE))
  const paged = redemptions.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E1219] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
          <div>
            <h2 className="font-mono text-base font-semibold text-white">{code.code}</h2>
            <p className="text-xs text-white/40">
              {code.granted_pro_days} {code.granted_pro_days === 1 ? 'día' : 'días'} Pro · {redemptions.length} {redemptions.length === 1 ? 'canje' : 'canjes'}
            </p>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="size-5 animate-spin text-white/30" />
            </div>
          ) : redemptions.length === 0 ? (
            <p className="py-12 text-center text-sm text-white/30">Nadie ha canjeado este código aún.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-[#0E1219]">
                <tr className="border-b border-white/[0.04] text-left text-[10px] uppercase tracking-widest text-white/30">
                  <th className="px-4 py-2 font-medium">Usuario</th>
                  <th className="px-2 py-2 font-medium">Canjeado</th>
                  <th className="px-2 py-2 font-medium">Pro hasta</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => (
                  <tr key={r.id} className="border-b border-white/[0.03] last:border-0">
                    <td className="px-4 py-2.5">
                      <div className="text-white/90">{r.user?.display_name || '(sin nombre)'}</div>
                      {r.user?.username && <div className="text-xs text-white/40">@{r.user.username}</div>}
                    </td>
                    <td className="px-2 py-2.5 text-white/60">{fmtDateTime(r.redeemed_at)}</td>
                    <td className="px-2 py-2.5 text-white/60">{fmtDateTime(r.new_expires_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-2">
            <span className="text-xs text-white/40">Página {page + 1} de {totalPages}</span>
            <div className="flex gap-1">
              <button disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded-lg border border-white/[0.08] p-1.5 text-white/60 disabled:opacity-30">
                <ChevronLeft className="size-3.5" />
              </button>
              <button disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)} className="rounded-lg border border-white/[0.08] p-1.5 text-white/60 disabled:opacity-30">
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-white/60">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[10px] text-white/30">{hint}</p>}
    </div>
  )
}
