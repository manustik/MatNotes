import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Plus, Trash2, TrendingUp, TrendingDown, Minus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useWeightStore } from '@/stores/weight-store'
import { useTranslation } from '@/lib/i18n'

export default function WeightPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { entries, loading, loadEntries, addEntry, deleteEntry } = useWeightStore()
  const [showForm, setShowForm] = useState(false)
  const [weight, setWeight] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadEntries()
  }, [loadEntries])

  const currentWeight = entries[0]?.weight_kg
  const previousWeight = entries[1]?.weight_kg
  const trend = currentWeight && previousWeight ? currentWeight - previousWeight : null

  const handleSubmit = async () => {
    const kg = parseFloat(weight)
    if (isNaN(kg) || kg <= 0) {
      toast.error(t('weight.enterValid'))
      return
    }
    setSubmitting(true)
    try {
      await addEntry(kg, undefined, notes || undefined)
      setWeight('')
      setNotes('')
      setShowForm(false)
      toast.success(t('weight.logged'))
    } catch {
      toast.error(t('weight.failedLog'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteEntry(id)
      toast.success(t('weight.entryDeleted'))
    } catch {
      toast.error(t('weight.failedDelete'))
    }
  }

  // Chart data (last 30 entries, reversed for chronological order)
  const chartEntries = entries.slice(0, 30).slice().reverse()

  return (
    <div className="pt-2">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/profile')}
          className="flex size-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]"
        >
          <ArrowLeft className="size-4 text-white/70" />
        </button>
        <h1 className="font-heading text-lg font-semibold text-white">{t('weight.title')}</h1>
      </div>

      {/* Current Weight */}
      {currentWeight && (
        <motion.div
          className="mb-6 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-5 backdrop-blur-xl"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('weight.current')}
          </p>
          <div className="flex items-end gap-2">
            <span className="font-heading text-4xl font-bold text-white">
              {currentWeight.toFixed(1)}
            </span>
            <span className="mb-1 text-sm text-white/40">kg</span>
            {trend !== null && trend !== 0 && (
              <div className={`mb-1 ml-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${trend < 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                {trend < 0 ? <TrendingDown className="size-3" /> : <TrendingUp className="size-3" />}
                {Math.abs(trend).toFixed(1)} kg
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Log Weight Button / Form */}
      <AnimatePresence mode="wait">
        {!showForm ? (
          <motion.button
            key="btn"
            type="button"
            onClick={() => setShowForm(true)}
            className="mb-6 flex w-full items-center justify-center gap-2 rounded-[14px] border border-white/[0.08] bg-white/[0.04] py-3 text-sm font-medium text-white/70 backdrop-blur-xl transition-colors hover:bg-white/[0.06]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Plus className="size-4" />
            {t('weight.logWeight')}
          </motion.button>
        ) : (
          <motion.div
            key="form"
            className="mb-6 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <div className="mb-3 flex gap-3">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('weight.weightKg')}
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="75.0"
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
                  autoFocus
                />
              </div>
            </div>
            <div className="mb-3">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-white/30">
                {t('weight.notesOptional')}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('weight.notesPlaceholder')}
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/[0.15] focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.04] py-2.5 text-sm text-white/50"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.08] py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.12] disabled:opacity-50"
              >
                {submitting ? <Loader2 className="size-4 animate-spin" /> : t('common.save')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chart */}
      {chartEntries.length >= 2 && (
        <motion.div
          className="mb-6 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('weight.trend')}
          </p>
          <WeightChart entries={chartEntries} />
        </motion.div>
      )}

      {/* Entries List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-white/30" />
        </div>
      ) : entries.length === 0 ? (
        <div className="py-16 text-center">
          <Minus className="mx-auto mb-3 size-8 text-white/10" />
          <p className="text-sm text-white/30">{t('weight.noEntries')}</p>
          <p className="mt-1 text-xs text-white/15">{t('weight.noEntriesSub')}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('weight.history')}
          </p>
          {entries.map((entry, i) => (
            <motion.div
              key={entry.id}
              className="flex items-center justify-between rounded-[12px] border border-white/[0.06] bg-white/[0.03] px-4 py-3 backdrop-blur-xl"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <div>
                <span className="font-heading text-base font-semibold text-white">
                  {entry.weight_kg.toFixed(1)} kg
                </span>
                <p className="text-xs text-white/30">
                  {new Date(entry.date).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                  {entry.notes && <span className="ml-2 text-white/20">· {entry.notes}</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(entry.id)}
                className="flex size-8 items-center justify-center rounded-full text-white/20 transition-colors hover:bg-white/[0.06] hover:text-red-400"
              >
                <Trash2 className="size-3.5" />
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}

function WeightChart({ entries }: { entries: { weight_kg: number; date: string }[] }) {
  const weights = entries.map((e) => e.weight_kg)
  const minW = Math.min(...weights)
  const maxW = Math.max(...weights)
  const range = maxW - minW || 1
  const padding = range * 0.1

  const chartW = 320
  const chartH = 140
  const marginL = 40
  const marginB = 24
  const plotW = chartW - marginL - 8
  const plotH = chartH - marginB - 8

  const points = entries.map((e, i) => ({
    x: marginL + (i / (entries.length - 1)) * plotW,
    y: 8 + plotH - ((e.weight_kg - minW + padding) / (range + padding * 2)) * plotH,
  }))

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ')

  // Y-axis labels (3 ticks)
  const yTicks = [minW, minW + range / 2, maxW].map((v) => ({
    value: v.toFixed(1),
    y: 8 + plotH - ((v - minW + padding) / (range + padding * 2)) * plotH,
  }))

  // X-axis labels
  const xLabels: { label: string; x: number }[] = []
  const step = Math.max(1, Math.floor(entries.length / 5))
  for (let i = 0; i < entries.length; i += step) {
    const d = new Date(entries[i].date)
    xLabels.push({
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      x: points[i].x,
    })
  }

  return (
    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full" preserveAspectRatio="xMidYMid meet">
      {/* Grid lines */}
      {yTicks.map((tick) => (
        <line
          key={tick.value}
          x1={marginL}
          y1={tick.y}
          x2={chartW - 8}
          y2={tick.y}
          stroke="rgba(255,255,255,0.04)"
          strokeWidth="1"
        />
      ))}

      {/* Y-axis labels */}
      {yTicks.map((tick) => (
        <text
          key={tick.value}
          x={marginL - 6}
          y={tick.y + 3}
          textAnchor="end"
          fill="rgba(255,255,255,0.25)"
          fontSize="8"
          fontFamily="sans-serif"
        >
          {tick.value}
        </text>
      ))}

      {/* X-axis labels */}
      {xLabels.map((l) => (
        <text
          key={l.label + l.x}
          x={l.x}
          y={chartH - 4}
          textAnchor="middle"
          fill="rgba(255,255,255,0.25)"
          fontSize="7"
          fontFamily="sans-serif"
        >
          {l.label}
        </text>
      ))}

      {/* Gradient fill */}
      <defs>
        <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(167,139,250,0.2)" />
          <stop offset="100%" stopColor="rgba(167,139,250,0)" />
        </linearGradient>
      </defs>
      <motion.polygon
        points={`${points[0].x},${8 + plotH} ${polyline} ${points[points.length - 1].x},${8 + plotH}`}
        fill="url(#weightGrad)"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
      />

      {/* Line */}
      <motion.polyline
        points={polyline}
        fill="none"
        stroke="rgba(167,139,250,0.7)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1, ease: 'easeOut' }}
      />

      {/* Dots */}
      {points.map((p, i) => (
        <motion.circle
          key={i}
          cx={p.x}
          cy={p.y}
          r="3"
          fill="#A78BFA"
          stroke="rgba(8,11,18,0.8)"
          strokeWidth="1.5"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.5 + i * 0.03, duration: 0.2 }}
        />
      ))}
    </svg>
  )
}
