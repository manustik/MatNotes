import { useState } from 'react'
import { motion } from 'framer-motion'
import { Shirt, Dumbbell, Clock } from 'lucide-react'
import type { GiType, SessionType } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'

const GI_OPTIONS: GiType[] = ['gi', 'nogi', 'both']
const SESSION_OPTIONS: SessionType[] = ['drilling', 'sparring', 'open_mat', 'competition', 'private']
const DURATION_PRESETS = [30, 60, 90, 120]

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

interface SessionMetaSelectorsProps {
  giType: GiType | null
  onGiTypeChange: (v: GiType | null) => void
  sessionType: SessionType | null
  onSessionTypeChange: (v: SessionType | null) => void
  durationMinutes: number | null
  onDurationChange: (v: number | null) => void
}

export function SessionMetaSelectors({
  giType,
  onGiTypeChange,
  sessionType,
  onSessionTypeChange,
  durationMinutes,
  onDurationChange,
}: SessionMetaSelectorsProps) {
  const [customDuration, setCustomDuration] = useState('')
  const isCustom = durationMinutes != null && !DURATION_PRESETS.includes(durationMinutes)
  const { t } = useTranslation()

  return (
    <div className="space-y-5">
      {/* Gi / No-Gi */}
      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <Shirt className="size-3.5 text-zinc-500" />
          <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            {t('session.giType')}
          </h3>
        </div>
        <div className="flex gap-2">
          {GI_OPTIONS.map((opt) => {
            const active = giType === opt
            return (
              <motion.button
                key={opt}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onGiTypeChange(active ? null : opt)}
                className={`flex-1 rounded-full border py-2 text-xs font-semibold backdrop-blur-xl transition-colors ${
                  active
                    ? 'border-white/[0.2] bg-white/[0.12] text-white'
                    : 'border-white/[0.06] bg-white/[0.03] text-zinc-400 active:bg-white/[0.06]'
                }`}
              >
                {t(`giType.${opt}` as any)}
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* Session Type */}
      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <Dumbbell className="size-3.5 text-zinc-500" />
          <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            {t('session.sessionType')}
          </h3>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {SESSION_OPTIONS.map((opt) => {
            const active = sessionType === opt
            return (
              <motion.button
                key={opt}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onSessionTypeChange(active ? null : opt)}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold backdrop-blur-xl transition-colors ${
                  active
                    ? 'border-white/[0.2] bg-white/[0.12] text-white'
                    : 'border-white/[0.06] bg-white/[0.03] text-zinc-400 active:bg-white/[0.06]'
                }`}
              >
                {t(`sessionType.${opt}` as any)}
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* Duration */}
      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <Clock className="size-3.5 text-zinc-500" />
          <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            {t('session.duration')}
          </h3>
          {durationMinutes != null && (
            <span className="text-xs text-white/40">{formatDuration(durationMinutes)}</span>
          )}
        </div>
        <div className="flex gap-2">
          {DURATION_PRESETS.map((mins) => {
            const active = durationMinutes === mins
            return (
              <motion.button
                key={mins}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onDurationChange(active ? null : mins)}
                className={`flex-1 rounded-full border py-2 text-xs font-semibold backdrop-blur-xl transition-colors ${
                  active
                    ? 'border-white/[0.2] bg-white/[0.12] text-white'
                    : 'border-white/[0.06] bg-white/[0.03] text-zinc-400 active:bg-white/[0.06]'
                }`}
              >
                {formatDuration(mins)}
              </motion.button>
            )
          })}
          {/* Custom input */}
          <div className="relative flex-1">
            <input
              type="number"
              inputMode="numeric"
              placeholder={t('session.custom')}
              value={isCustom ? String(durationMinutes) : customDuration}
              onChange={(e) => {
                const val = e.target.value
                setCustomDuration(val)
                const num = parseInt(val, 10)
                if (!isNaN(num) && num > 0) {
                  onDurationChange(num)
                } else if (val === '') {
                  onDurationChange(null)
                }
              }}
              className={`w-full rounded-full border py-2 text-center text-xs font-semibold backdrop-blur-xl transition-colors focus:outline-none ${
                isCustom
                  ? 'border-white/[0.2] bg-white/[0.12] text-white'
                  : 'border-white/[0.06] bg-white/[0.03] text-zinc-400 placeholder:text-zinc-600'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
